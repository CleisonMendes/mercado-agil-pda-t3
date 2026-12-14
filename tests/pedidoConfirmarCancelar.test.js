// Testes da issue #15: confirmar e cancelar pedido (estoque tudo ou nada).
//  - Regra financeira: roda sempre (sem banco).
//  - Serviço e rotas HTTP: precisam do banco ligado, migrado e com seed. Sem banco, são pulados.
// A atomicidade (rollback e concorrência) da issue #23 fica em pedidoTransacao.test.js.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  ADMIN,
  ANA,
  CARLOS,
  Produto,
  calcularFechamento,
  cancelarPedido,
  confirmarPedido,
  prepararAmbiente,
  semBanco,
} from './helpers/pedidoTeste.js';

const { default: express } = await import('express');
const { default: pedidoRoutes } = await import('../src/routes/pedidoRoutes.js');
const { tratarErros } = await import('../src/middlewares/errorMiddleware.js');
const { gerarToken } = await import('../src/utils/jwt.js');
const { Pedido } = await import('../src/models/index.js');

// ---------- regra financeira (sem banco) ----------
const futuro = new Date('2099-12-31');
const cupom = (dados) => ({ valor: '0.00', validade: futuro, valor_minimo: '0.00', cumulativo: true, ...dados });
const BEMVINDO10 = cupom({ codigo: 'BEMVINDO10', tipo: 'percentual', valor: '10.00' });
const PDA15 = cupom({ codigo: 'PDA15', tipo: 'fixo', valor: '15.00' });
const FRETEZERO = cupom({ codigo: 'FRETEZERO', tipo: 'frete' });
const mouse = { precoCentavos: 12000, quantidade: 1, aliquota: 12, comissao: 8 };
const livro = { precoCentavos: 8000, quantidade: 1, aliquota: 0, comissao: 15 };

describe('calcularFechamento (#15) - regras financeiras', () => {
  it('pedido de exemplo: total R$ 193,00, tributos R$ 14,40 e comissão R$ 21,60', () => {
    const f = calcularFechamento({ linhas: [mouse, livro], cupons: [BEMVINDO10, PDA15], regiao: 'Nordeste' });
    assert.equal(f.subtotalCentavos, 20000);
    assert.equal(f.descontoTotalCentavos, 3500);
    assert.equal(f.freteCentavos, 2800); // 25,00 + 2 x 1,50
    assert.equal(f.totalCentavos, 19300);
    assert.equal(f.tributosCentavos, 1440);
    assert.equal(f.comissaoCentavos, 2160);
  });

  it('cupom de frete zera o frete', () => {
    const f = calcularFechamento({ linhas: [mouse, livro], cupons: [FRETEZERO], regiao: 'Nordeste' });
    assert.equal(f.freteCentavos, 0);
    assert.equal(f.totalCentavos, 20000);
  });

  it('frete grátis quando o valor já com descontos chega a R$ 300,00', () => {
    const f = calcularFechamento({ linhas: [{ ...mouse, quantidade: 3 }], cupons: [], regiao: 'Sul' }); // 360,00
    assert.equal(f.freteCentavos, 0);
    assert.equal(f.totalCentavos, 36000);
  });

  it('frete NÃO é grátis se os descontos deixam o valor abaixo de R$ 300,00', () => {
    // 320,00 com 10% = 288,00 -> paga frete Sul: 22,00 + 4 x 1,50
    const f = calcularFechamento({ linhas: [{ precoCentavos: 8000, quantidade: 4, aliquota: 0, comissao: 15 }], cupons: [BEMVINDO10], regiao: 'Sul' });
    assert.equal(f.freteCentavos, 2800);
    assert.equal(f.totalCentavos, 28800 + 2800);
  });

  it('teto: descontos nunca passam de 30% do subtotal', () => {
    const grande = cupom({ codigo: 'GRANDE', tipo: 'percentual', valor: '50.00' });
    const f = calcularFechamento({ linhas: [mouse, livro], cupons: [grande], regiao: 'Sudeste' });
    assert.equal(f.descontoTotalCentavos, 6000); // 30% de 200,00
  });
});

// ---------- banco ----------
describe('confirmar e cancelar pedido (#15)', { skip: semBanco }, () => {
  const { criarPedido, criarCupom, estoque, statusDe, falhaCom } = prepararAmbiente();

  describe('POST /pedidos/:id/confirmar', () => {
    it('confirma o pedido de exemplo: total R$ 193,00 e baixa o estoque', async () => {
      const pedido = await criarPedido();
      const r = await confirmarPedido(pedido.id, ANA);

      assert.equal(r.status, 'confirmado');
      assert.equal(r.subtotal, 200);
      assert.equal(r.descontos, 35);
      assert.equal(r.frete, 28);
      assert.equal(r.total, 193);
      assert.equal(r.tributos, 14.4);
      assert.deepEqual(await estoque(), [24, 29]);
      assert.equal(await statusDe(pedido.id), 'confirmado');
      assert.equal(Number((await Pedido.findByPk(pedido.id)).total), 193); // gravou no banco
    });

    it('falta parcial bloqueia o pedido inteiro e lista TODOS os itens em falta (409)', async () => {
      await Produto.update({ estoque: 0 }, { where: { id: [1, 2] } });
      const pedido = await criarPedido();
      const erro = await falhaCom(() => confirmarPedido(pedido.id, ANA));

      assert.equal(erro.status, 409);
      assert.deepEqual(erro.erros, [
        'Estoque insuficiente: Mouse (pedido 1, disponível 0)',
        'Estoque insuficiente: Livro de JavaScript (pedido 1, disponível 0)',
      ]);
      assert.deepEqual(await estoque(), [0, 0]);
      assert.equal(await statusDe(pedido.id), 'aberto');
    });

    it('falta de UM item não baixa o estoque dos outros', async () => {
      await Produto.update({ estoque: 0 }, { where: { id: 2 } });
      const pedido = await criarPedido();
      const erro = await falhaCom(() => confirmarPedido(pedido.id, ANA));

      assert.equal(erro.status, 409);
      assert.equal(erro.erros.length, 1);
      assert.deepEqual(await estoque(), [25, 0]); // Mouse intacto
    });

    it('404 quando o pedido não existe', async () => {
      const erro = await falhaCom(() => confirmarPedido(999999, ANA));
      assert.equal(erro.status, 404);
    });

    it('403 quando o pedido é de outro cliente (e nada muda)', async () => {
      const pedido = await criarPedido();
      const erro = await falhaCom(() => confirmarPedido(pedido.id, CARLOS));
      assert.equal(erro.status, 403);
      assert.equal(await statusDe(pedido.id), 'aberto');
      assert.deepEqual(await estoque(), [25, 30]);
    });

    it('403 para quem não é cliente (admin)', async () => {
      const pedido = await criarPedido();
      const erro = await falhaCom(() => confirmarPedido(pedido.id, ADMIN));
      assert.equal(erro.status, 403);
    });

    it('409 para pedido vazio', async () => {
      const pedido = await criarPedido({ itens: [], codigos: [] });
      const erro = await falhaCom(() => confirmarPedido(pedido.id, ANA));
      assert.equal(erro.status, 409);
      assert.match(erro.erros[0], /vazio/i);
    });

    it('409 para pedido já confirmado ou cancelado', async () => {
      const pedido = await criarPedido();
      await confirmarPedido(pedido.id, ANA);
      assert.equal((await falhaCom(() => confirmarPedido(pedido.id, ANA))).status, 409);
      assert.deepEqual(await estoque(), [24, 29]); // não baixou duas vezes

      const cancelado = await criarPedido({ status: 'cancelado' });
      assert.equal((await falhaCom(() => confirmarPedido(cancelado.id, ANA))).status, 409);
    });

    it('revalida os cupons: cupom vencido derruba a confirmação (409) sem baixar estoque', async () => {
      await criarCupom({ codigo: 'VENCIDOTESTE', tipo: 'fixo', valor: 5, validade: '2020-01-01', valor_minimo: 0, cumulativo: true });
      const pedido = await criarPedido({ codigos: ['BEMVINDO10', 'VENCIDOTESTE'] });
      const erro = await falhaCom(() => confirmarPedido(pedido.id, ANA));

      assert.equal(erro.status, 409);
      assert.match(erro.erros[0], /VENCIDOTESTE.*vencido/);
      assert.deepEqual(await estoque(), [25, 30]);
      assert.equal(await statusDe(pedido.id), 'aberto');
    });

    it('usa o preço congelado em itens_pedido, não o preço atual do produto', async () => {
      const pedido = await criarPedido({ itens: [[1, 1, 100]], codigos: [] }); // Mouse custava 100,00 na compra
      const r = await confirmarPedido(pedido.id, ANA);
      assert.equal(r.subtotal, 100);
      assert.equal(r.total, 126.5); // 100,00 + frete Nordeste (25,00 + 1 x 1,50)
    });
  });

  describe('POST /pedidos/:id/cancelar', () => {
    it('cancelar pedido confirmado devolve o estoque', async () => {
      const pedido = await criarPedido();
      await confirmarPedido(pedido.id, ANA);
      assert.deepEqual(await estoque(), [24, 29]);

      const r = await cancelarPedido(pedido.id, ANA);
      assert.equal(r.status, 'cancelado');
      assert.equal(r.estoque_devolvido, true);
      assert.deepEqual(await estoque(), [25, 30]);
      assert.equal(await statusDe(pedido.id), 'cancelado');
    });

    it('cancelar pedido ABERTO só muda o status (não mexe no estoque)', async () => {
      const pedido = await criarPedido();
      const r = await cancelarPedido(pedido.id, ANA);
      assert.equal(r.estoque_devolvido, false);
      assert.deepEqual(await estoque(), [25, 30]);
      assert.equal(await statusDe(pedido.id), 'cancelado');
    });

    it('409 ao cancelar pedido já cancelado (e não devolve estoque de novo)', async () => {
      const pedido = await criarPedido();
      await confirmarPedido(pedido.id, ANA);
      await cancelarPedido(pedido.id, ANA);
      const erro = await falhaCom(() => cancelarPedido(pedido.id, ANA));
      assert.equal(erro.status, 409);
      assert.deepEqual(await estoque(), [25, 30]);
    });

    it('404 e 403', async () => {
      assert.equal((await falhaCom(() => cancelarPedido(999999, ANA))).status, 404);
      const pedido = await criarPedido();
      assert.equal((await falhaCom(() => cancelarPedido(pedido.id, CARLOS))).status, 403);
      assert.equal(await statusDe(pedido.id), 'aberto');
    });
  });

  describe('rotas HTTP (autenticação, papéis, validação e formato de erro)', () => {
    let servidor;
    let base;

    beforeEach(async () => {
      const app = express();
      app.use(express.json());
      app.use('/pedidos', pedidoRoutes);
      app.use(tratarErros);
      await new Promise((ok) => {
        servidor = app.listen(0, ok);
      });
      base = `http://127.0.0.1:${servidor.address().port}`;
    });

    afterEach(() => new Promise((ok) => servidor.close(ok)));

    const chamar = async (caminho, usuario) => {
      const headers = usuario ? { Authorization: `Bearer ${gerarToken(usuario)}` } : {};
      const resposta = await fetch(`${base}${caminho}`, { method: 'POST', headers });
      return { status: resposta.status, corpo: await resposta.json() };
    };

    it('401 sem token', async () => {
      const pedido = await criarPedido();
      const r = await chamar(`/pedidos/${pedido.id}/confirmar`);
      assert.equal(r.status, 401);
      assert.ok(Array.isArray(r.corpo.erros));
    });

    it('403 para admin e para outro cliente', async () => {
      const pedido = await criarPedido();
      assert.equal((await chamar(`/pedidos/${pedido.id}/confirmar`, ADMIN)).status, 403);
      assert.equal((await chamar(`/pedidos/${pedido.id}/confirmar`, CARLOS)).status, 403);
      assert.equal((await chamar(`/pedidos/${pedido.id}/cancelar`, CARLOS)).status, 403);
    });

    it('400 para id inválido', async () => {
      const r = await chamar('/pedidos/abc/confirmar', ANA);
      assert.equal(r.status, 400);
      assert.ok(Array.isArray(r.corpo.erros));
    });

    it('404 para pedido inexistente', async () => {
      assert.equal((await chamar('/pedidos/999999/confirmar', ANA)).status, 404);
    });

    it('200 ao confirmar e ao cancelar; 409 com { erros: [...] } ao repetir', async () => {
      const pedido = await criarPedido();
      const confirmado = await chamar(`/pedidos/${pedido.id}/confirmar`, ANA);
      assert.equal(confirmado.status, 200);
      assert.equal(confirmado.corpo.total, 193);

      const repetido = await chamar(`/pedidos/${pedido.id}/confirmar`, ANA);
      assert.equal(repetido.status, 409);
      assert.ok(Array.isArray(repetido.corpo.erros));

      const cancelado = await chamar(`/pedidos/${pedido.id}/cancelar`, ANA);
      assert.equal(cancelado.status, 200);
      assert.equal(cancelado.corpo.estoque_devolvido, true);
      assert.equal((await chamar(`/pedidos/${pedido.id}/cancelar`, ANA)).status, 409);
    });

    it('estoque insuficiente responde 409 listando os itens e nunca expõe CPF/senha', async () => {
      await Produto.update({ estoque: 0 }, { where: { id: [1, 2] } });
      const pedido = await criarPedido();
      const r = await chamar(`/pedidos/${pedido.id}/confirmar`, ANA);
      assert.equal(r.status, 409);
      assert.equal(r.corpo.erros.length, 2);
      assert.doesNotMatch(JSON.stringify(r.corpo), /cpf|senha/i);
    });
  });
});