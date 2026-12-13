import { Router } from 'express';
import { login, registrar } from '../controllers/authController.js';
import { rateLimitAuth } from '../middlewares/rateLimitMiddleware.js';
import { validarSchema } from '../middlewares/validarMiddleware.js';
import { loginSchema, registroSchema } from '../schemas/authSchema.js';

// Fábrica de router para facilitar testes com rate limit customizado.
export function criarAuthRoutes(rateLimitMiddleware = rateLimitAuth) {
  const router = Router();

  router.post('/registro', rateLimitMiddleware, validarSchema(registroSchema), registrar);
  router.post('/login', rateLimitMiddleware, validarSchema(loginSchema), login);

  return router;
}

export default criarAuthRoutes();
