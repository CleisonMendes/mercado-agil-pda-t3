// Criação e consulta de pedidos. `usuario` é o que o middleware de autenticação entrega: { id, papel }.
import { Cliente, Cupom, ItemPedido, Pedido, Produto, sequelize } from '../models/index.js'
import { STATUS } from '../config/regras.js'
import { reaisParaCentavos } from '../utils/dinheiro.js'
import { ErroNegocio } from '../utils/respostas.js'

const INCLUDES = [
  { model: ItemPedido, as: 'itens', include: [{ model: Produto, as: 'produto', attributes: ['nome'] }] },
  { model: Cupom, as: 'cupons', attributes: ['codigo', 'tipo'], through: { attributes: [] } },
]

// Só campos do pedido: dados do cliente (CPF) e do usuário (senha) nunca entram na resposta.
// DECIMAL chega do Postgres como texto, por isso o Number.
const formatar = (pedido) => {
  const { id, status, subtotal, descontos, frete, tributos, total, itens = [], cupons = [] } = pedido.get({ plain: true })
  return {
    id,
    status,
    itens: itens.map((item) => ({
      produtoId: item.produto_id,
      nome: item.produto?.nome,
      quantidade: item.quantidade,
      precoUnitario: Number(item.preco_unitario),
    })),
    cupons: cupons.map(({ codigo, tipo }) => ({ codigo, tipo })),
    subtotal: Number(subtotal),
    descontos: Number(descontos),
    frete: Number(frete),
    tributos: Number(tributos),
    total: Number(total),
  }
}

const localizarCliente = async (usuario) => {
  const cliente = await Cliente.findOne({ where: { usuario_id: usuario.id } })
  if (!cliente) throw new ErroNegocio('Cliente não encontrado para este usuário.', 404)
  return cliente
}

// null = admin (sem filtro). Cliente recebe o próprio id. Os demais não acessam pedidos.
const filtroDeDono = async (usuario) => {
  if (usuario?.papel === 'admin') return null
  if (usuario?.papel !== 'cliente') throw new ErroNegocio('Você não tem permissão para ver pedidos.', 403)
  return (await localizarCliente(usuario)).id
}

export const buscarPedido = async (id, usuario) => {
  const clienteId = await filtroDeDono(usuario)
  const pedido = await Pedido.findByPk(id, { include: INCLUDES })
  if (!pedido) throw new ErroNegocio(`Pedido ${id} não encontrado.`, 404)
  if (clienteId !== null && pedido.cliente_id !== clienteId) {
    throw new ErroNegocio('Este pedido é de outro cliente.', 403)
  }
  return formatar(pedido)
}

export const listarPedidos = async (usuario) => {
  const clienteId = await filtroDeDono(usuario)
  const pedidos = await Pedido.findAll({
    where: clienteId === null ? {} : { cliente_id: clienteId },
    include: INCLUDES,
    order: [['id', 'ASC']],
  })
  return pedidos.map(formatar)
}

// Cria o pedido aberto guardando o preço atual de cada produto.
// Estoque é conferido só na confirmação. Frete, tributos e total dependem das regras financeiras (#5).
export const criarPedido = async ({ itens }, usuario) => {
  if (usuario?.papel !== 'cliente') throw new ErroNegocio('Apenas clientes podem criar pedidos.', 403)
  const cliente = await localizarCliente(usuario)

  // O mesmo produto repetido na lista vira um item só, com as quantidades somadas.
  const quantidades = itens.reduce(
    (acc, { produtoId, quantidade }) => acc.set(produtoId, (acc.get(produtoId) ?? 0) + quantidade),
    new Map(),
  )
  const produtos = await Produto.findAll({ where: { id: [...quantidades.keys()] } })
  const encontrados = new Set(produtos.map((p) => p.id))
  const faltando = [...quantidades.keys()].filter((id) => !encontrados.has(id))
  if (faltando.length > 0) {
    throw new ErroNegocio(faltando.map((id) => `Produto ${id} não encontrado.`), 404)
  }

  const subtotalCentavos = produtos.reduce((soma, p) => soma + reaisParaCentavos(p.preco) * quantidades.get(p.id), 0)

  const pedidoId = await sequelize.transaction(async (transaction) => {
    const pedido = await Pedido.create(
      { cliente_id: cliente.id, status: STATUS.ABERTO, subtotal: subtotalCentavos / 100 },
      { transaction },
    )
    await ItemPedido.bulkCreate(
      produtos.map((p) => ({
        pedido_id: pedido.id,
        produto_id: p.id,
        quantidade: quantidades.get(p.id),
        preco_unitario: p.preco,
      })),
      { transaction },
    )
    return pedido.id
  })

  return buscarPedido(pedidoId, usuario)
}

// ---------- Cupons no pedido (#14) ----------

/**
 * Helper para criação de erros padronizados com status HTTP
 */
function criarErro(mensagem, status) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

/**
 * Aplica um cupom de desconto a um pedido.
 * 
 * @param {number} pedidoId - ID do pedido (inteiro positivo)
 * @param {string} codigoCupom - Código do cupom (processado com .trim().toUpperCase())
 * @param {object} usuario - Objeto do usuário autenticado (req.usuario)
 * @returns {Promise<object>} Objeto do pedido atualizado com o cupom aplicado
 */
export async function aplicarCupomAoPedido(pedidoId, codigoCupom, usuario) {
  // 1. Busca o pedido (Retorna 404 se não for encontrado)
  const pedido = await buscarPedidoPorId(pedidoId);
  if (!pedido) {
    throw criarErro("Pedido não encontrado", 404);
  }

  // 2. Valida autorização: 403 se o usuário não for o dono do pedido e nem ADMIN
  const donoId = pedido.clienteId || pedido.usuarioId;
  const ehDono = usuario && usuario.id === donoId;
  const ehAdmin = usuario && (usuario.tipo === 'ADMIN' || usuario.role === 'ADMIN');

  if (!ehDono && !ehAdmin) {
    throw criarErro("Acesso negado: você não possui permissão para alterar este pedido", 403);
  }

  // 3. Busca o cupom pelo código (Retorna 404 se não existir)
  const cupom = await buscarCupomPorCodigo(codigoCupom);
  if (!cupom) {
    throw criarErro("Cupom não encontrado ou inválido", 404);
  }

  // 4. Regras de negócio do cupom (Retorna 409 em caso de conflitos)
  if (pedido.cupomAplicado || pedido.cupomId) {
    throw criarErro("O pedido já possui um cupom aplicado", 409);
  }

  if (cupom.ativo === false || (cupom.validade && new Date(cupom.validade) < new Date())) {
    throw criarErro("O cupom informado está expirado ou inativo", 409);
  }

  if (cupom.valorMinimo && pedido.valorSubtotal < cupom.valorMinimo) {
    throw criarErro("O valor do pedido não atinge o requisito mínimo para este cupom", 409);
  }

  // 5. Aplica o cupom e atualiza o pedido
  pedido.cupomAplicado = cupom.codigo;
  const pedidoAtualizado = await salvarPedido(pedido);

  return pedidoAtualizado;
}


// Funções auxiliares de integração com o banco de dados (Ajuste com seus Models/Sequelize)
async function buscarPedidoPorId(id) {
 
  return null; 
}

async function buscarCupomPorCodigo(codigo) {
 
  return null;
}

async function salvarPedido(pedido) {
 
  return pedido;
}
