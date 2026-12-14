import { cancelarPedido, confirmarPedido } from '../services/pedidoService.js';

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