import { Router } from 'express';

const router = Router();

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Verifica se a API está no ar
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API funcionando
 */
router.get('/health', (req, res) => res.json({ status: 'ok' }));

export default router;
