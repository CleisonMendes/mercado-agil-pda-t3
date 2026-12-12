import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { calcularDescontos, revalidarCupons, validarNovoCupom } from '../src/services/cupomService.js'
import { ErroNegocio } from '../src/utils/respostas.js'

const futuro = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
const passado = new Date('2020-01-01')

// Mesmo formato das linhas da tabela cupons (DECIMAL chega como string do Postgres).
const cupom = (dados) => ({ valor: '0.00', validade: futuro, valor_minimo: '0.00', cumulativo: true, ...dados })
const BEMVINDO10 = cupom({ codigo: 'BEMVINDO10', tipo: 'percentual', valor: '10.00' })
const PDA15 = cupom({ codigo: 'PDA15', tipo: 'fixo', valor: '15.00', valor_minimo: '50.00' })
const FRETEZERO = cupom({ codigo: 'FRETEZERO', tipo: 'frete' })
const SUPER20 = cupom({ codigo: 'SUPER20', tipo: 'percentual', valor: '20.00', valor_minimo: '100.00', cumulativo: false })

const mensagens = (fn) => {
  try {
    fn()
  } catch (erro) {
    assert.ok(erro instanceof ErroNegocio)
    assert.equal(erro.status, 409)
    return erro.erros
  }
  assert.fail('deveria ter lançado ErroNegocio')
}

describe('cupomService: pedido de exemplo', () => {
  it('BEMVINDO10 + PDA15 em R$ 200,00 dão R$ 35,00 de desconto', () => {
    validarNovoCupom({ cupom: BEMVINDO10, subtotalCentavos: 20000 })
    validarNovoCupom({ cupom: PDA15, cuponsAplicados: [BEMVINDO10], subtotalCentavos: 20000 })

    const r = calcularDescontos([PDA15, BEMVINDO10], 20000)
    assert.deepEqual(
      r.aplicados.map(({ codigo, descontoCentavos }) => [codigo, descontoCentavos]),
      [['BEMVINDO10', 2000], ['PDA15', 1500]],
    )
    assert.equal(r.descontoTotalCentavos, 3500)
    assert.equal(r.temCupomFrete, false)
  })
})

describe('cupomService: validação ao aplicar', () => {
  it('recusa cupom vencido', () => {
    const erros = mensagens(() => validarNovoCupom({ cupom: cupom({ codigo: 'VELHO', tipo: 'fixo', valor: '5', validade: passado }), subtotalCentavos: 20000 }))
    assert.match(erros[0], /vencido/)
  })

  it('validade só com a data vale até o fim desse dia no horário de Brasília', () => {
    const natal = cupom({ codigo: 'NATAL', tipo: 'fixo', valor: '5', validade: '2026-12-31' })
    const aplicarEm = (agora) => () => validarNovoCupom({ cupom: natal, subtotalCentavos: 20000, agora: new Date(agora) })
    assert.doesNotThrow(aplicarEm('2026-12-30T22:00:00-03:00'))
    assert.doesNotThrow(aplicarEm('2026-12-31T23:59:59-03:00'))
    assert.match(mensagens(aplicarEm('2027-01-01T00:00:00-03:00'))[0], /vencido em 31\/12\/2026/)
  })

  it('recusa subtotal abaixo do mínimo', () => {
    const erros = mensagens(() => validarNovoCupom({ cupom: PDA15, subtotalCentavos: 4999 }))
    assert.match(erros[0], /subtotal mínimo/)
  })

  it('recusa cupom repetido', () => {
    const erros = mensagens(() => validarNovoCupom({ cupom: BEMVINDO10, cuponsAplicados: [BEMVINDO10], subtotalCentavos: 20000 }))
    assert.match(erros[0], /já foi aplicado/)
  })

  it('recusa o terceiro cupom', () => {
    const erros = mensagens(() =>
      validarNovoCupom({ cupom: FRETEZERO, cuponsAplicados: [BEMVINDO10, PDA15], subtotalCentavos: 20000 }),
    )
    assert.match(erros[0], /Limite de 2/)
  })

  it('não cumulativo não entra com outro, nos dois sentidos', () => {
    assert.match(mensagens(() => validarNovoCupom({ cupom: SUPER20, cuponsAplicados: [BEMVINDO10], subtotalCentavos: 20000 }))[0], /SUPER20 não é cumulativo/)
    assert.match(mensagens(() => validarNovoCupom({ cupom: BEMVINDO10, cuponsAplicados: [SUPER20], subtotalCentavos: 20000 }))[0], /SUPER20 já aplicado/)
  })

  it('não cumulativo sozinho é aceito', () => {
    assert.doesNotThrow(() => validarNovoCupom({ cupom: SUPER20, subtotalCentavos: 20000 }))
  })

  it('pedido sem itens não aceita cupom', () => {
    assert.match(mensagens(() => validarNovoCupom({ cupom: BEMVINDO10, subtotalCentavos: 0 }))[0], /Adicione itens/)
  })

  it('aceita instância do Sequelize (usa get({ plain: true }))', () => {
    const instancia = { get: () => PDA15 }
    assert.equal(calcularDescontos([instancia], 20000).descontoTotalCentavos, 1500)
  })
})

describe('cupomService: cálculo', () => {
  it('aplica percentual antes do fixo, mesmo fora de ordem', () => {
    // fixo primeiro daria 10% de 185 = 18,50; percentual primeiro dá 20,00
    assert.equal(calcularDescontos([PDA15, BEMVINDO10], 20000).aplicados[0].codigo, 'BEMVINDO10')
  })

  it('limita a soma dos descontos a 30% do subtotal', () => {
    const grande = cupom({ codigo: 'GRANDE', tipo: 'fixo', valor: '50.00' })
    const r = calcularDescontos([cupom({ codigo: 'P25', tipo: 'percentual', valor: '25' }), grande], 10000)
    assert.equal(r.tetoDescontoCentavos, 3000)
    assert.equal(r.descontoTotalCentavos, 3000)
    assert.equal(r.aplicados[1].limitadoPeloTeto, true)
  })

  it('cupom de frete não dá desconto nos itens e sinaliza frete grátis', () => {
    const r = calcularDescontos([FRETEZERO, BEMVINDO10], 20000)
    assert.equal(r.descontoTotalCentavos, 2000)
    assert.equal(r.temCupomFrete, true)
    assert.equal(r.aplicados.at(-1).codigo, 'FRETEZERO')
  })

  it('sem cupons, desconto zero', () => {
    assert.equal(calcularDescontos([], 20000).descontoTotalCentavos, 0)
  })
})

describe('cupomService: revalidação na confirmação', () => {
  it('acusa cupom que venceu depois de aplicado', () => {
    const erros = mensagens(() => revalidarCupons({ cupons: [BEMVINDO10], subtotalCentavos: 20000, agora: new Date(futuro.getTime() + 2 * 24 * 60 * 60 * 1000) }))
    assert.match(erros[0], /vencido.*Remova o cupom/)
  })

  it('passa quando tudo continua válido', () => {
    assert.doesNotThrow(() => revalidarCupons({ cupons: [BEMVINDO10, PDA15], subtotalCentavos: 20000 }))
  })
})
