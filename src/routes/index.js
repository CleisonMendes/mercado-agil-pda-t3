import { Router } from 'express';
import health from './health.routes.js';
import pedidoRoutes from './pedidoRoutes.js';
import { montarRotasRelatorio } from './relatorioRoutes.js';

const router = Router();
router.use(health);
router.use('/pedidos', pedidoRoutes);
router.use('/relatorios', montarRotasRelatorio(Router()));

export default router;
