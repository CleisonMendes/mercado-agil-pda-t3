import { Router } from 'express';
import { z } from 'zod';
import { aplicarCupomAoPedido } from '../services/pedidoService.js';
import { buscar, cancelar, confirmar, criar, listar } from '../controllers/pedidoController.js';
import { autenticar, exigirPapel } from '../middlewares/authMiddleware.js';
import { idParamSchema, validarSchema } from '../middlewares/validarMiddleware.js';
import { pedidoSchema } from '../schemas/pedidoSchema.js';

const router = Router();

// Todas as rotas de pedido exigem login.
router.use(autenticar);

router.post('/', exigirPapel('cliente'), validarSchema(pedidoSchema), criar);
router.get('/', listar);
router.get('/:id', validarSchema(idParamSchema, 'params'), buscar);

// Schema de validação Zod para o cupom
const cupomSchema = z.object({
  codigo: z.string({ required_error: "O código do cupom é obrigatório" }).min(1, "O código do cupom não pode estar vazio")
});

// POST /pedidos/:id/cupons
router.post('/:id/cupons', async (req, res) => {
  try {
    // 1. Retorna 401 caso não haja usuário autenticado (req.usuario)
    const usuario = req.usuario;
    if (!usuario) {
      return res.status(401).json({ erros: ["Usuário não autenticado"] });
    }

    // 2. Validação do parâmetro ID (inteiro positivo)
    const { id } = req.params;
    const pedidoId = Number(id);
    if (!Number.isInteger(pedidoId) || pedidoId <= 0) {
      return res.status(400).json({ erros: ["ID do pedido deve ser um número inteiro positivo"] });
    }

    // 3. Validação Zod do corpo da requisição (usando validacao.error.issues)
    const validacao = cupomSchema.safeParse(req.body);
    if (!validacao.success) {
      return res.status(400).json({
        erros: validacao.error.issues.map((issue) => issue.message)
      });
    }

    // 4. Sanitização do código do cupom (.trim().toUpperCase())
    const { codigo } = validacao.data;
    const codigoTratado = codigo.trim().toUpperCase();

    // 5. Chama o serviço passando o pedidoId, codigoTratado e o objeto usuario
    const resultado = await aplicarCupomAoPedido(pedidoId, codigoTratado, usuario);

    return res.status(200).json(resultado);
  } catch (error) {
    // Retorna o status HTTP lançado pelo serviço (403, 404, 409 ou 500)
    const status = error.status || 500;
    return res.status(status).json({ erros: [error.message] });
  }
});

/**
 * @openapi
 * /pedidos/{id}/confirmar:
 *   post:
 *     tags: [Pedidos]
 *     summary: Confirma o pedido (estoque tudo ou nada)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Pedido confirmado, estoque baixado }
 *       401: { description: Sem login }
 *       403: { description: Pedido de outro cliente }
 *       404: { description: Pedido não encontrado }
 *       409: { description: Pedido vazio, já confirmado/cancelado, cupom vencido ou estoque insuficiente }
 */
router.post('/:id/confirmar', exigirPapel('cliente'), validarSchema(idParamSchema, 'params'), confirmar);

/**
 * @openapi
 * /pedidos/{id}/cancelar:
 *   post:
 *     tags: [Pedidos]
 *     summary: Cancela o pedido (devolve o estoque se estava confirmado)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Pedido cancelado }
 *       401: { description: Sem login }
 *       403: { description: Pedido de outro cliente }
 *       404: { description: Pedido não encontrado }
 *       409: { description: Pedido já cancelado }
 */
router.post('/:id/cancelar', exigirPapel('cliente'), validarSchema(idParamSchema, 'params'), cancelar);

export default router;