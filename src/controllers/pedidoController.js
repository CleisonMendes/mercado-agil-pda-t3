import { buscarPedido, criarPedido, listarPedidos } from '../services/pedidoService.js'

export const criar = async (req, res, next) => {
  try {
    return res.status(201).json(await criarPedido(req.body, req.usuario))
  } catch (err) {
    return next(err)
  }
}

export const listar = async (req, res, next) => {
  try {
    return res.status(200).json(await listarPedidos(req.usuario))
  } catch (err) {
    return next(err)
  }
}

export const buscar = async (req, res, next) => {
  try {
    return res.status(200).json(await buscarPedido(req.params.id, req.usuario))
  } catch (err) {
    return next(err)
  }
}
