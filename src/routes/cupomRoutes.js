import { Router } from 'express';
import { criar, excluir, listar } from '../controllers/cupomController.js';
import { autenticar, exigirPapel } from '../middlewares/authMiddleware.js';
import { idParamSchema, validarSchema } from '../middlewares/validarMiddleware.js';
import { cupomSchema } from '../schemas/cupomSchema.js';

const router = Router();

// Todas as rotas de gestão de cupons exigem login e papel admin.
router.use(autenticar, exigirPapel('admin'));

router.get('/', listar);
router.post('/', validarSchema(cupomSchema), criar);
router.delete('/:id', validarSchema(idParamSchema, 'params'), excluir);

export default router;
