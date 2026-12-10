// src/services/pedidoService.js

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