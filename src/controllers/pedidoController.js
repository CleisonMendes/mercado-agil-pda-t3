import {
  buscarPedido,
  cancelarPedido,
  confirmarPedido,
  criarPedido,
  listarPedidos,
} from '../services/pedidoService.js';

export const criar = async (req, res, next) => {
  try {
    return res.status(201).json(await criarPedido(req.body, req.usuario));
  } catch (err) {
    return next(err);
  }
};

export const listar = async (req, res, next) => {
  try {
    return res.status(200).json(await listarPedidos(req.usuario));
  } catch (err) {
    return next(err);
  }
};

export const buscar = async (req, res, next) => {
  try {
    return res.status(200).json(await buscarPedido(req.params.id, req.usuario));
  } catch (err) {
    return next(err);
  }
};

// Controladores enxutos: recebem a requisição, chamam o serviço e respondem.
// Qualquer erro vai para o middleware único de erros (tratarErros).
export async function confirmar(req, res, next) {
  try {
    const pedido = await confirmarPedido(req.params.id, req.usuario);
    return res.status(200).json(pedido);
  } catch (err) {
    return next(err);
  }
}

export async function cancelar(req, res, next) {
  try {
    const resultado = await cancelarPedido(req.params.id, req.usuario);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}