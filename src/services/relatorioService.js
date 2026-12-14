// Relatórios financeiros calculados pelo próprio banco (JOIN + SUM + GROUP BY).
// Nenhum valor é somado em JavaScript e todos os parâmetros entram por replacements (sem concatenar SQL).
import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

// Mesmo SQL documentado em docs/queries.sql. `:filtroVendedor` só vem preenchido quando o acesso é restrito.
export const SQL_REPASSE = `
  SELECT
    v.id AS vendedor_id,
    v.nome_loja,
    ROUND(SUM(i.quantidade * i.preco_unitario), 2) AS valor_bruto,
    ROUND(SUM(i.quantidade * i.preco_unitario * c.comissao / 100), 2) AS valor_comissao,
    ROUND(SUM(i.quantidade * i.preco_unitario) - SUM(i.quantidade * i.preco_unitario * c.comissao / 100), 2) AS valor_repasse
  FROM vendedores v
  JOIN produtos p ON p.vendedor_id = v.id
  JOIN categorias c ON c.id = p.categoria_id
  JOIN itens_pedido i ON i.produto_id = p.id
  JOIN pedidos pe ON pe.id = i.pedido_id
  WHERE pe.status = 'confirmado'
    AND (:vendedorId::integer IS NULL OR v.id = :vendedorId::integer)
    AND (:usuarioId::integer IS NULL OR v.usuario_id = :usuarioId::integer)
  GROUP BY v.id, v.nome_loja
  ORDER BY v.nome_loja
`;

export const SQL_TOP_PRODUTOS = `
  SELECT
    p.id AS produto_id,
    p.nome,
    c.nome AS categoria,
    v.nome_loja,
    SUM(i.quantidade) AS total_vendido
  FROM produtos p
  JOIN categorias c ON c.id = p.categoria_id
  JOIN vendedores v ON v.id = p.vendedor_id
  JOIN itens_pedido i ON i.produto_id = p.id
  JOIN pedidos pe ON pe.id = i.pedido_id
  WHERE pe.status = 'confirmado'
  GROUP BY p.id, p.nome, c.nome, v.nome_loja
  ORDER BY total_vendido DESC, p.id
  LIMIT 3
`;

export class ErroPermissao extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ErroPermissao';
  }
}

// Vendedor enxerga SOMENTE o próprio repasse (filtro pelo usuário logado, nunca por parâmetro da requisição).
// Admin vê todos, ou apenas o vendedor informado em vendedorId.
export async function obterRelatorioRepasse({ papel, usuarioId, vendedorId } = {}) {
  let replacements;
  if (papel === 'vendedor') {
    if (!Number.isInteger(usuarioId)) throw new ErroPermissao('Vendedor sem usuário identificado.');
    replacements = { usuarioId, vendedorId: null };
  } else if (papel === 'admin') {
    replacements = { usuarioId: null, vendedorId: vendedorId ?? null };
  } else {
    throw new ErroPermissao('Apenas vendedor ou admin podem ver o relatório de repasse.');
  }
  return sequelize.query(SQL_REPASSE, { type: QueryTypes.SELECT, replacements });
}

export async function obterTopProdutos() {
  return sequelize.query(SQL_TOP_PRODUTOS, { type: QueryTypes.SELECT });
}


export const SQL_FATURAMENTO = `
  SELECT
    COALESCE(SUM(pe.total), 0)::numeric(10,2) AS faturamento_total,
    COUNT(pe.id)::int AS quantidade_pedidos,
    COALESCE(ROUND(AVG(pe.total), 2), 0)::numeric(10,2) AS ticket_medio
  FROM pedidos pe
  WHERE pe.status = 'confirmado'
`;

export const SQL_FATURAMENTO_POR_CATEGORIA = `
  SELECT
    c.id AS categoria_id,
    c.nome AS categoria,
    COALESCE(SUM(i.quantidade * i.preco_unitario), 0)::numeric(10,2) AS valor_itens
  FROM categorias c
  LEFT JOIN produtos p ON p.categoria_id = c.id
  LEFT JOIN itens_pedido i ON i.produto_id = p.id
  LEFT JOIN pedidos pe ON pe.id = i.pedido_id AND pe.status = 'confirmado'
  GROUP BY c.id, c.nome
  ORDER BY c.id ASC
`;

// Apenas admin pode ver o faturamento geral da plataforma
export async function obterFaturamento({ papel } = {}) {
  if (papel !== 'admin') {
    throw new ErroPermissao('Apenas administradores podem ver o relatório de faturamento.');
  }

  const [linha] = await sequelize.query(SQL_FATURAMENTO, { type: QueryTypes.SELECT });
  return {
    faturamento_total: Number(linha.faturamento_total),
    quantidade_pedidos: linha.quantidade_pedidos,
    ticket_medio: Number(linha.ticket_medio),
  };
}

// Apenas admin pode ver o faturamento agregado por categoria (antes de descontos)
export async function obterFaturamentoPorCategoria({ papel } = {}) {
  if (papel !== 'admin') {
    throw new ErroPermissao('Apenas administradores podem ver o relatório por categoria.');
  }

  const linhas = await sequelize.query(SQL_FATURAMENTO_POR_CATEGORIA, { type: QueryTypes.SELECT });
  return linhas.map((row) => ({
    categoria_id: row.categoria_id,
    categoria: row.categoria,
    valor_itens: Number(row.valor_itens),
  }));
}