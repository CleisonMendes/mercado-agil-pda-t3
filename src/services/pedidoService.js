// src/services/pedidoService.js
import { sequelize } from '../config/db.js';
import {
  FRETE_GRATIS_A_PARTIR_CENTAVOS,
  FRETE_POR_UNIDADE_CENTAVOS,
  FRETE_TAXA_REGIAO_CENTAVOS,
  STATUS,
} from '../config/regras.js';
import { Categoria, Cliente, ItemPedido, Pedido, Produto } from '../models/index.js';
import { percentualDe, reaisParaCentavos } from '../utils/dinheiro.js';
import { ErroNegocio } from '../utils/respostas.js';
import { calcularDescontos, revalidarCupons } from './cupomService.js';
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



//confirmar e cancelar

// ============================================================================
// Confirmar e cancelar pedido (issues #15 e #23)
// ============================================================================

// Valores em dinheiro: o banco guarda DECIMAL(10,2) em reais; as contas são feitas em centavos.
const paraReais = (centavos) => Number((centavos / 100).toFixed(2));

// Junta linhas repetidas do mesmo produto: { [produto_id]: quantidadeTotal }.
const quantidadesPorProduto = (itens) =>
  itens.reduce((acc, { produto_id, quantidade }) => ({ ...acc, [produto_id]: (acc[produto_id] ?? 0) + quantidade }), {});

// 404 se o pedido não existe; 403 se ele não é do cliente logado.
// `opcoes` pode trazer { transaction, lock } para travar a linha do pedido.
async function carregarPedidoDoDono(pedidoId, usuario, opcoes = {}) {
  const pedido = await Pedido.findByPk(pedidoId, opcoes);
  if (!pedido) throw new ErroNegocio('Pedido não encontrado.', 404);

  // req.usuario.id é o id do USUÁRIO; o pedido pertence a um CLIENTE (1:1 com o usuário).
  const cliente = await Cliente.findOne({ where: { usuario_id: usuario.id }, transaction: opcoes.transaction });
  if (!cliente || pedido.cliente_id !== cliente.id) {
    throw new ErroNegocio('Acesso negado: este pedido não pertence a você.', 403);
  }
  return { pedido, cliente };
}

// Lê os produtos dos itens, sempre em ordem de id (evita deadlock quando há lock).
const carregarProdutos = (quantidades, opcoes = {}) =>
  Produto.findAll({ where: { id: Object.keys(quantidades).map(Number) }, order: [['id', 'ASC']], ...opcoes });

// "Tudo ou nada": confere TODOS os itens e lista todos os que faltam, de uma vez.
function verificarEstoque(quantidades, produtos) {
  const faltas = produtos
    .filter((p) => p.estoque < quantidades[p.id])
    .map((p) => `Estoque insuficiente: ${p.nome} (pedido ${quantidades[p.id]}, disponível ${p.estoque})`);
  if (faltas.length > 0) throw new ErroNegocio(faltas, 409);
}

// Regra financeira pura (sem banco): facilita testar com o pedido de exemplo de R$ 193,00.
// linhas: [{ precoCentavos, quantidade, aliquota, comissao }]  (aliquota/comissao em %)
export function calcularFechamento({ linhas, cupons, regiao }) {
  const subtotalCentavos = linhas.reduce((soma, l) => soma + l.precoCentavos * l.quantidade, 0);
  const unidades = linhas.reduce((soma, l) => soma + l.quantidade, 0);
  // Tributos e comissão incidem sobre os itens ANTES dos descontos.
  const tributosCentavos = linhas.reduce((s, l) => s + percentualDe(l.precoCentavos * l.quantidade, l.aliquota), 0);
  const comissaoCentavos = linhas.reduce((s, l) => s + percentualDe(l.precoCentavos * l.quantidade, l.comissao), 0);

  const { descontoTotalCentavos, temCupomFrete } = calcularDescontos(cupons, subtotalCentavos);
  const valorComDescontos = subtotalCentavos - descontoTotalCentavos;

  // Frete único: taxa da região + R$ 1,50 por unidade; grátis com cupom de frete ou >= R$ 300 já com descontos.
  const freteBaseCentavos = FRETE_TAXA_REGIAO_CENTAVOS[regiao] + unidades * FRETE_POR_UNIDADE_CENTAVOS;
  const freteCentavos = temCupomFrete || valorComDescontos >= FRETE_GRATIS_A_PARTIR_CENTAVOS ? 0 : freteBaseCentavos;

  return {
    subtotalCentavos,
    descontoTotalCentavos,
    freteCentavos,
    tributosCentavos,
    comissaoCentavos,
    totalCentavos: valorComDescontos + freteCentavos,
  };
}

// Toda a confirmação. `opcoes` = {} (sem transação, issue #15) ou { transaction, lock } (issue #23).
async function executarConfirmacao(pedidoId, usuario, opcoes = {}) {
  const { transaction } = opcoes;

  const { pedido, cliente } = await carregarPedidoDoDono(pedidoId, usuario, opcoes);
  if (pedido.status !== STATUS.ABERTO) {
    throw new ErroNegocio(`Pedido ${pedido.id} já está ${pedido.status}: só pedidos abertos podem ser confirmados.`, 409);
  }

  const itens = await ItemPedido.findAll({ where: { pedido_id: pedido.id }, order: [['id', 'ASC']], transaction });
  if (itens.length === 0) throw new ErroNegocio('Pedido vazio: adicione itens antes de confirmar.', 409);

  const quantidades = quantidadesPorProduto(itens);
  const produtos = await carregarProdutos(quantidades, opcoes); // com lock, trava o estoque até o commit
  const categorias = await Categoria.findAll({
    where: { id: [...new Set(produtos.map((p) => p.categoria_id))] },
    transaction,
  });
  const cupons = await pedido.getCupons({ transaction });

  // Preço do item = preço congelado na hora da compra (itens_pedido.preco_unitario).
  const linhas = itens.map((item) => {
    const categoria = categorias.find((c) => c.id === produtos.find((p) => p.id === item.produto_id).categoria_id);
    return {
      precoCentavos: reaisParaCentavos(item.preco_unitario),
      quantidade: item.quantidade,
      aliquota: Number(categoria.aliquota),
      comissao: Number(categoria.comissao),
    };
  });
  const fechamento = calcularFechamento({ linhas, cupons, regiao: cliente.regiao });

  // 1) cupons ainda valem? (vencimento e valor mínimo)  2) estoque de todos os itens
  revalidarCupons({ cupons, subtotalCentavos: fechamento.subtotalCentavos });
  verificarEstoque(quantidades, produtos);

  // Só chega aqui se TUDO deu certo: baixa o estoque e confirma.
  for (const produto of produtos) {
    await produto.decrement('estoque', { by: quantidades[produto.id], transaction });
  }
  await pedido.update(
    {
      status: STATUS.CONFIRMADO,
      subtotal: paraReais(fechamento.subtotalCentavos),
      descontos: paraReais(fechamento.descontoTotalCentavos),
      frete: paraReais(fechamento.freteCentavos),
      tributos: paraReais(fechamento.tributosCentavos),
      total: paraReais(fechamento.totalCentavos),
    },
    { transaction },
  );

  return {
    id: pedido.id,
    status: pedido.status,
    cliente_id: pedido.cliente_id,
    subtotal: paraReais(fechamento.subtotalCentavos),
    descontos: paraReais(fechamento.descontoTotalCentavos),
    frete: paraReais(fechamento.freteCentavos),
    tributos: paraReais(fechamento.tributosCentavos),
    total: paraReais(fechamento.totalCentavos),
    comissao_marketplace: paraReais(fechamento.comissaoCentavos),
    cupons: cupons.map((c) => c.codigo),
    itens: itens.map((i) => ({
      produto_id: i.produto_id,
      nome: produtos.find((p) => p.id === i.produto_id).nome,
      quantidade: i.quantidade,
      preco_unitario: Number(i.preco_unitario),
    })),
  };
}

// POST /pedidos/:id/confirmar  (versão da issue #15, SEM transação)
export function confirmarPedido(pedidoId, usuario) {
  return executarConfirmacao(pedidoId, usuario);
}

// POST /pedidos/:id/cancelar
// Pedido aberto: só muda o status. Pedido confirmado: devolve os itens ao estoque.
export async function cancelarPedido(pedidoId, usuario) {
  const t = await sequelize.transaction(); // devolver vários produtos tem que ser tudo ou nada também
  try {
    const { pedido } = await carregarPedidoDoDono(pedidoId, usuario, { transaction: t, lock: t.LOCK.UPDATE });
    if (pedido.status === STATUS.CANCELADO) throw new ErroNegocio('Pedido já está cancelado.', 409);

    const devolverEstoque = pedido.status === STATUS.CONFIRMADO;
    if (devolverEstoque) {
      const itens = await ItemPedido.findAll({ where: { pedido_id: pedido.id }, transaction: t });
      const quantidades = quantidadesPorProduto(itens);
      const produtos = await carregarProdutos(quantidades, { transaction: t, lock: t.LOCK.UPDATE });
      for (const produto of produtos) {
        await produto.increment('estoque', { by: quantidades[produto.id], transaction: t });
      }
    }

    await pedido.update({ status: STATUS.CANCELADO }, { transaction: t });
    await t.commit();
    return { id: pedido.id, status: STATUS.CANCELADO, estoque_devolvido: devolverEstoque };
  } catch (erro) {
    if (!t.finished) await t.rollback();
    throw erro;
  }
}