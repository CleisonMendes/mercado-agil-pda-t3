// Regras de cupom na camada de serviço (adaptadas de CupomDesconto.js e Pedido.js do M1).
// Não depende de arrays em memória nem do banco: recebe os cupons como objetos simples
// ou instâncias do Sequelize (model Cupom) e trabalha sempre em centavos.
import {
  MAX_CUPONS_POR_PEDIDO,
  ORDEM_APLICACAO_CUPONS,
  TETO_DESCONTO_PERCENTUAL,
} from '../config/regras.js'
import { formatarBRL, percentualDe, reaisParaCentavos } from '../utils/dinheiro.js'
import { ErroNegocio } from '../utils/respostas.js'

// Aceita instância do Sequelize (valor_minimo, DECIMAL como string) ou objeto do M1 (valorMinimo).
const normalizarCupom = (cupom) => {
  const dados = typeof cupom?.get === 'function' ? cupom.get({ plain: true }) : cupom
  const { codigo, tipo, valor, validade, cumulativo } = dados
  return {
    codigo,
    tipo,
    valorCentavos: tipo === 'frete' ? 0 : reaisParaCentavos(valor),
    percentual: tipo === 'percentual' ? Number(valor) : 0,
    validade: new Date(validade),
    valorMinimoCentavos: reaisParaCentavos(dados.valor_minimo ?? dados.valorMinimo ?? 0),
    cumulativo: Boolean(cumulativo),
  }
}

// O cupom vale até o fim do dia da validade, no horário de Brasília.
// A validade cadastrada só com a data ("2026-12-31") chega como meia-noite UTC, por isso o dia dela
// é lido em UTC; o dia de hoje é lido em America/Sao_Paulo. Datas no formato AAAA-MM-DD comparam como texto.
const diaEm = (data, timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(data)
const estaVencido = (validade, agora) => diaEm(agora, 'America/Sao_Paulo') > diaEm(validade, 'UTC')

// Vencido ou abaixo do mínimo: devolve a mensagem, ou null se o cupom vale para esse subtotal.
const motivoRecusa = (cupom, subtotalCentavos, agora) => {
  if (estaVencido(cupom.validade, agora)) {
    return `Cupom ${cupom.codigo} vencido em ${cupom.validade.toLocaleDateString('pt-BR', { timeZone: 'UTC' })}.`
  }
  if (subtotalCentavos < cupom.valorMinimoCentavos) {
    return (
      `Cupom ${cupom.codigo} exige subtotal mínimo de ${formatarBRL(cupom.valorMinimoCentavos / 100)} ` +
      `(subtotal atual: ${formatarBRL(subtotalCentavos / 100)}).`
    )
  }
  return null
}

// Confere se `cupom` pode entrar num pedido que já tem `cuponsAplicados`.
// Lança ErroNegocio (409) com TODOS os motivos de recusa de uma vez.
export const validarNovoCupom = ({ cupom, cuponsAplicados = [], subtotalCentavos, agora = new Date() }) => {
  if (!(subtotalCentavos > 0)) {
    throw new ErroNegocio('Adicione itens ao pedido antes de aplicar cupons.')
  }
  const novo = normalizarCupom(cupom)
  const aplicados = cuponsAplicados.map(normalizarCupom)

  if (aplicados.some((c) => c.codigo === novo.codigo)) {
    throw new ErroNegocio(`O cupom ${novo.codigo} já foi aplicado neste pedido.`)
  }

  const naoCumulativoAplicado = aplicados.find((c) => !c.cumulativo)
  const erros = [
    aplicados.length >= MAX_CUPONS_POR_PEDIDO && `Limite de ${MAX_CUPONS_POR_PEDIDO} cupons por pedido atingido.`,
    !novo.cumulativo && aplicados.length > 0 && `O cupom ${novo.codigo} não é cumulativo: só pode ser usado sozinho.`,
    naoCumulativoAplicado &&
      `O cupom ${naoCumulativoAplicado.codigo} já aplicado não é cumulativo e deve ser usado sozinho.`,
    motivoRecusa(novo, subtotalCentavos, agora),
  ].filter(Boolean)

  if (erros.length > 0) throw new ErroNegocio(erros)
}

// Na confirmação o cupom pode ter vencido ou o subtotal pode ter caído abaixo do mínimo.
export const revalidarCupons = ({ cupons = [], subtotalCentavos, agora = new Date() }) => {
  const erros = cupons
    .map(normalizarCupom)
    .map((c) => motivoRecusa(c, subtotalCentavos, agora))
    .filter(Boolean)
    .map((motivo) => `${motivo} Remova o cupom e confirme novamente.`)
  if (erros.length > 0) throw new ErroNegocio(erros)
}

// Ordem: percentuais -> fixos -> frete. Cada percentual incide sobre o que sobrou dos anteriores.
// Teto: a soma dos descontos nunca passa de 30% do subtotal e nunca passa do próprio subtotal.
// O cupom de frete não entra no teto: ele só zera o frete (quem calcula o frete usa `temCupomFrete`).
export const calcularDescontos = (cupons = [], subtotalCentavos) => {
  const tetoDescontoCentavos = Math.floor((subtotalCentavos * TETO_DESCONTO_PERCENTUAL) / 100)
  const ordenados = cupons
    .map(normalizarCupom)
    .sort((a, b) => ORDEM_APLICACAO_CUPONS.indexOf(a.tipo) - ORDEM_APLICACAO_CUPONS.indexOf(b.tipo))

  const { aplicados, descontoTotalCentavos } = ordenados.reduce(
    (acc, cupom) => {
      const base = subtotalCentavos - acc.descontoTotalCentavos
      const calculado =
        cupom.tipo === 'percentual' ? percentualDe(base, cupom.percentual) : cupom.tipo === 'fixo' ? cupom.valorCentavos : 0
      const desconto = Math.max(0, Math.min(calculado, base, tetoDescontoCentavos - acc.descontoTotalCentavos))
      return {
        descontoTotalCentavos: acc.descontoTotalCentavos + desconto,
        aplicados: [
          ...acc.aplicados,
          {
            codigo: cupom.codigo,
            tipo: cupom.tipo,
            descontoCentavos: desconto,
            limitadoPeloTeto: desconto < Math.min(calculado, base),
          },
        ],
      }
    },
    { descontoTotalCentavos: 0, aplicados: [] },
  )

  return {
    aplicados,
    tetoDescontoCentavos,
    descontoTotalCentavos,
    temCupomFrete: ordenados.some((c) => c.tipo === 'frete'),
  }
}
