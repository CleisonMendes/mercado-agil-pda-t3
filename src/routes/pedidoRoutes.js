import { Router } from 'express';
import { z } from 'zod';
import { aplicarCupomAoPedido } from '../services/pedidoService.js';

const router = Router();

// Schema de validação Zod para o cupom
const cupomSchema = z.object({
  codigo: z.string({ required_error: "O código do cupom é obrigatório" }).min(1)
});

// POST /pedidos/:id/cupons
router.post('/:id/cupons', async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Validação Zod (Erro 400 se inválido)
    const validacao = cupomSchema.safeParse(req.body);
    if (!validacao.success) {
      return res.status(400).json({ erro: validacao.error.errors[0].message });
    }

    const { codigo } = validacao.data;
    const clienteId = req.user?.id;

    // 2. Chamar o serviço que faz as checagens e aplica o cupom
    const resultado = await aplicarCupomAoPedido(id, codigo, clienteId);

    return res.status(200).json(resultado);
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({ erro: error.message });
  }
});

export default router;