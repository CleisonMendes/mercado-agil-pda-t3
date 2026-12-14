import { autenticarUsuario, registrarUsuario } from '../services/authService.js';

export async function registrar(req, res, next) {
  try {
    const resultado = await registrarUsuario(req.body);
    return res.status(201).json(resultado);
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const resultado = await autenticarUsuario(req.body);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}
