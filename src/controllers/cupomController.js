import { criarCupom, excluirCupom, listarCupons } from '../services/cupomGestaoService.js';

export async function listar(req, res, next) {
  try {
    const cupons = await listarCupons();
    return res.status(200).json(cupons);
  } catch (err) {
    return next(err);
  }
}

export async function criar(req, res, next) {
  try {
    const cupom = await criarCupom(req.body);
    return res.status(201).json(cupom);
  } catch (err) {
    return next(err);
  }
}

export async function excluir(req, res, next) {
  try {
    const resultado = await excluirCupom(req.params.id);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}
