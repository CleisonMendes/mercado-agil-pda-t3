import { Cupom } from '../models/index.js';
import { ErroNegocio } from '../utils/respostas.js';

export async function listarCupons() {
  const cupons = await Cupom.findAll({ order: [['id', 'ASC']] });
  return cupons;
}

export async function criarCupom(dados) {
  const existente = await Cupom.findOne({ where: { codigo: dados.codigo } });
  if (existente) {
    throw new ErroNegocio(`Já existe um cupom cadastrado com o código ${dados.codigo}.`, 409);
  }

  const validadeFormatada =
    dados.validade instanceof Date ? dados.validade.toISOString().slice(0, 10) : dados.validade;

  const cupom = await Cupom.create({
    codigo: dados.codigo,
    tipo: dados.tipo,
    valor: dados.tipo === 'frete' ? 0 : dados.valor,
    validade: validadeFormatada,
    valor_minimo: dados.valorMinimo ?? 0,
    cumulativo: dados.cumulativo,
  });

  return cupom;
}

export async function excluirCupom(id) {
  const cupom = await Cupom.findByPk(id);
  if (!cupom) {
    throw new ErroNegocio('Cupom não encontrado.', 404);
  }

  await cupom.destroy();
  return { mensagem: 'Cupom excluído com sucesso.', id: cupom.id };
}
