import { z } from 'zod'

const inteiroPositivo = (campo) =>
  z.coerce
    .number({ message: `${campo} precisa ser um número.` })
    .int(`${campo} precisa ser um número inteiro.`)
    .positive(`${campo} precisa ser maior que zero.`)

// Corpo do POST /pedidos
export const pedidoSchema = z.object({
  itens: z
    .array(
      z.object(
        { produtoId: inteiroPositivo('produtoId'), quantidade: inteiroPositivo('quantidade') },
        { message: 'Cada item precisa ter produtoId e quantidade.' },
      ),
      { message: 'Informe a lista de itens do pedido.' },
    )
    .min(1, 'O pedido precisa ter pelo menos um item.'),
})

