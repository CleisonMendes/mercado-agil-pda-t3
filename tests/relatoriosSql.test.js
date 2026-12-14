import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { faturamento, porCategoria } from '../src/controllers/relatorioController.js';

function criarResMock() {
  return {
    statusCode: null,
    body: null,
    status(codigo) {
      this.statusCode = codigo;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe('relatorioController (#18) - acesso e formato', () => {
  it('retorna 401 sem usuário autenticado em faturamento e por-categoria', async () => {
    const res1 = criarResMock();
    await faturamento({}, res1);
    assert.equal(res1.statusCode, 401);
    assert.equal(res1.body.ok, false);

    const res2 = criarResMock();
    await porCategoria({}, res2);
    assert.equal(res2.statusCode, 401);
    assert.equal(res2.body.ok, false);
  });

  it('retorna 403 para papel diferente de admin', async () => {
    for (const papel of ['cliente', 'vendedor']) {
      const req = { usuario: { id: 2, papel } };

      const resFat = criarResMock();
      await faturamento(req, resFat);
      assert.equal(resFat.statusCode, 403);
      assert.equal(resFat.body.ok, false);

      const resCat = criarResMock();
      await porCategoria(req, resCat);
      assert.equal(resCat.statusCode, 403);
      assert.equal(resCat.body.ok, false);
    }
  });
});