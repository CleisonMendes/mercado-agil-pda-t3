-- =====================================================================
-- MercadoÁgil 2.0 — consultas dos relatórios (PostgreSQL)
-- O banco faz todos os cálculos; a aplicação só passa parâmetros.
-- Regra geral: só entram pedidos com status = 'confirmado'.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) GET /relatorios/repasse — repasse por vendedor
--    :vendedorId e :usuarioId são opcionais (NULL = sem filtro):
--      * admin:    :usuarioId NULL; :vendedorId NULL (todos) ou um id
--      * vendedor: :usuarioId = usuário logado (nunca vem da requisição)
-- ---------------------------------------------------------------------
SELECT
  v.id AS vendedor_id,
  v.nome_loja,
  -- bruto: valor dos itens ANTES de descontos (preço congelado na compra)
  ROUND(SUM(i.quantidade * i.preco_unitario), 2) AS valor_bruto,
  -- comissão: percentual da categoria (ex.: 8.00 = 8%) sobre o bruto de cada item
  ROUND(SUM(i.quantidade * i.preco_unitario * c.comissao / 100), 2) AS valor_comissao,
  -- repasse: bruto - comissão (calculado antes de arredondar, para não acumular erro)
  ROUND(SUM(i.quantidade * i.preco_unitario) - SUM(i.quantidade * i.preco_unitario * c.comissao / 100), 2) AS valor_repasse
FROM vendedores v
JOIN produtos p ON p.vendedor_id = v.id          -- produtos de cada vendedor
JOIN categorias c ON c.id = p.categoria_id       -- traz a comissão da categoria do produto
JOIN itens_pedido i ON i.produto_id = p.id       -- itens vendidos desses produtos
JOIN pedidos pe ON pe.id = i.pedido_id           -- pedido de cada item (para filtrar o status)
WHERE pe.status = 'confirmado'                   -- ignora pedidos abertos e cancelados
  AND (:vendedorId::integer IS NULL OR v.id = :vendedorId::integer)
  AND (:usuarioId::integer IS NULL OR v.usuario_id = :usuarioId::integer)
GROUP BY v.id, v.nome_loja                       -- uma linha por vendedor
ORDER BY v.nome_loja;

-- ---------------------------------------------------------------------
-- 2) GET /relatorios/top-produtos — 3 produtos mais vendidos
-- ---------------------------------------------------------------------
SELECT
  p.id AS produto_id,
  p.nome,
  c.nome AS categoria,
  v.nome_loja,
  SUM(i.quantidade) AS total_vendido             -- unidades vendidas
FROM produtos p
JOIN categorias c ON c.id = p.categoria_id       -- nome da categoria
JOIN vendedores v ON v.id = p.vendedor_id        -- loja que vende o produto
JOIN itens_pedido i ON i.produto_id = p.id       -- itens vendidos do produto
JOIN pedidos pe ON pe.id = i.pedido_id           -- para filtrar o status
WHERE pe.status = 'confirmado'                   -- só vendas confirmadas
GROUP BY p.id, p.nome, c.nome, v.nome_loja       -- uma linha por produto
ORDER BY total_vendido DESC, p.id                -- mais vendidos primeiro (p.id desempata)
LIMIT 3;                                         -- apenas o top 3
