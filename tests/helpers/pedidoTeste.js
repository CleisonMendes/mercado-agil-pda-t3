// Preparação comum dos testes de pedido (não é um teste: o nome não termina em .test.js).
// Precisa do banco ligado, migrado e com seed (npm run db:start, db:migrate, db:seed:all).
import assert from 'node:assert/strict';
import { after, afterEach, beforeEach } from 'node:test';

process.env.DATABASE_URL ??= 'postgres://postgres:postgres@127.0.0.1:5544/postgres';
process.env.DB_LOCAL ??= 'pglite';
process.env.JWT_SECRET ??= 'segredo-de-teste';

export const { sequelize, Cupom, ItemPedido, Pedido, PedidoCupom, Produto } = await import('../../src/models/index.js');
export const { calcularFechamento, cancelarPedido, confirmarPedido } = await import('../../src/services/pedidoService.js');

// Usuários do seed.
export const ANA = { id: 2, email: 'ana.souza@email.com', papel: 'cliente' }; // cliente 1, Nordeste
export const CARLOS = { id: 3, email: 'carlos.lima@email.com', papel: 'cliente' }; // cliente 2
export const ADMIN = { id: 1, email: 'admin@mercadoagil.com', papel: 'admin' };

export const bancoOk = await sequelize.authenticate().then(() => true, () => false);
export const semBanco = bancoOk ? false : 'banco indisponível: rode npm run db:start, db:migrate e db:seed:all';

// Chame DENTRO de um describe: registra os ganchos (estoque 25/30 antes, limpeza depois)
// e devolve as funções de apoio dos testes.
export function prepararAmbiente() {
  let estoqueOriginal;
  let pedidosCriados;
  let cuponsCriados;

  beforeEach(async () => {
    estoqueOriginal = Object.fromEntries((await Produto.findAll({ where: { id: [1, 2] } })).map((p) => [p.id, p.estoque]));
    // estoque conhecido para os testes: Mouse 25, Livro 30
    await Produto.update({ estoque: 25 }, { where: { id: 1 } });
    await Produto.update({ estoque: 30 }, { where: { id: 2 } });
    pedidosCriados = [];
    cuponsCriados = [];
  });

  afterEach(async () => {
    await PedidoCupom.destroy({ where: { pedido_id: pedidosCriados } });
    await ItemPedido.destroy({ where: { pedido_id: pedidosCriados } });
    await Pedido.destroy({ where: { id: pedidosCriados } });
    await Cupom.destroy({ where: { id: cuponsCriados } });
    for (const [id, estoque] of Object.entries(estoqueOriginal)) await Produto.update({ estoque }, { where: { id } });
  });

  after(() => sequelize.close());

  // Cria o pedido de exemplo da Ana (cliente 1): 1 Mouse + 1 Livro + BEMVINDO10 + PDA15.
  async function criarPedido({ clienteId = 1, itens = [[1, 1, 120], [2, 1, 80]], codigos = ['BEMVINDO10', 'PDA15'], status = 'aberto' } = {}) {
    const pedido = await Pedido.create({ cliente_id: clienteId, status });
    pedidosCriados.push(pedido.id);
    for (const [produto_id, quantidade, preco_unitario] of itens) {
      await ItemPedido.create({ pedido_id: pedido.id, produto_id, quantidade, preco_unitario });
    }
    for (const codigo of codigos) {
      const c = await Cupom.findOne({ where: { codigo } });
      await PedidoCupom.create({ pedido_id: pedido.id, cupom_id: c.id });
    }
    return pedido;
  }

  // Cria um cupom só para o teste (apagado no afterEach).
  async function criarCupom(dados) {
    const cupom = await Cupom.create(dados);
    cuponsCriados.push(cupom.id);
    return cupom;
  }

  const estoque = async () => (await Produto.findAll({ where: { id: [1, 2] }, order: [['id', 'ASC']] })).map((p) => p.estoque);
  const statusDe = async (id) => (await Pedido.findByPk(id)).status;

  const falhaCom = async (fn) => {
    try {
      await fn();
    } catch (erro) {
      return erro;
    }
    assert.fail('era esperado um erro');
  };

  return { criarPedido, criarCupom, estoque, statusDe, falhaCom };
}