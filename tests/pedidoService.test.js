import assert from 'node:assert/strict'
import { describe, it, mock, afterEach } from 'node:test'
import { pedidoSchema } from '../src/schemas/pedidoSchema.js'

// Não precisa de banco ligado: as consultas dos models são trocadas por respostas falsas.
process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x'
const { Cliente, Pedido, Produto } = await import('../src/models/index.js')
const { buscarPedido, criarPedido, listarPedidos } = await import('../src/services/pedidoService.js')

const cliente = { id: 1, papel: 'cliente' }
const pedidoDe = (clienteId) => ({
  cliente_id: clienteId,
  get: () => ({ id: 5, status: 'aberto', subtotal: '200.00', descontos: '0.00', frete: '0.00', tributos: '0.00', total: '0.00', cliente_id: clienteId }),
})
const comErro = (status, trecho) => (erro) => erro.status === status && trecho.test(erro.message)

afterEach(() => mock.restoreAll())

describe('pedidoSchema', () => {
  it('aceita itens válidos e recusa lista vazia ou quantidade inválida', () => {
    assert.equal(pedidoSchema.safeParse({ itens: [{ produtoId: 1, quantidade: 2 }] }).success, true)
    assert.equal(pedidoSchema.safeParse({ itens: [] }).success, false)
    assert.equal(pedidoSchema.safeParse({ itens: [{ produtoId: 1, quantidade: 0 }] }).success, false)
    assert.equal(pedidoSchema.safeParse({}).success, false)
  })
})

describe('pedidoService: permissões', () => {
  it('cliente vê o próprio pedido, com valores em número', async () => {
    mock.method(Cliente, 'findOne', async () => ({ id: 10 }))
    mock.method(Pedido, 'findByPk', async () => pedidoDe(10))
    const pedido = await buscarPedido(5, cliente)
    assert.equal(pedido.subtotal, 200)
    assert.equal('cliente_id' in pedido, false)
  })

  it('403 para pedido de outro cliente e 404 quando não existe', async () => {
    mock.method(Cliente, 'findOne', async () => ({ id: 10 }))
    mock.method(Pedido, 'findByPk', async () => pedidoDe(99))
    await assert.rejects(buscarPedido(5, cliente), comErro(403, /outro cliente/))
    mock.method(Pedido, 'findByPk', async () => null)
    await assert.rejects(buscarPedido(5, cliente), comErro(404, /não encontrado/))
  })

  it('vendedor não vê pedidos e admin não cria', async () => {
    await assert.rejects(listarPedidos({ id: 2, papel: 'vendedor' }), comErro(403, /permissão/))
    await assert.rejects(criarPedido({ itens: [] }, { id: 3, papel: 'admin' }), comErro(403, /Apenas clientes/))
  })

  it('404 quando um produto do pedido não existe', async () => {
    mock.method(Cliente, 'findOne', async () => ({ id: 10 }))
    mock.method(Produto, 'findAll', async () => [])
    await assert.rejects(criarPedido({ itens: [{ produtoId: 7, quantidade: 1 }] }, cliente), comErro(404, /Produto 7/))
  })
})
