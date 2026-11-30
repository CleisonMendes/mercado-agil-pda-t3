# Decisões de banco de dados — MercadoÁgil 2.0

Comparação das três abordagens para o MercadoÁgil 2.0 e o papel de cada uma.

| Critério | Relacional (PostgreSQL) | NoSQL de documentos | Busca semântica (vetores) |
|---|---|---|---|
| Modelo | Tabelas, chaves e relações | Documentos JSON flexíveis | Embeddings + similaridade |
| Consistência | Transações ACID | Em geral por documento | Aproximada, por ranking |
| Melhor para | Dados estruturados e dinheiro | Dados variáveis, muito leitura | Encontrar por significado |

## Por que o relacional é ideal para o núcleo
O núcleo do sistema — clientes, vendedores, produtos, estoque, pedidos, cupons e repasses — tem relações claras (pedido → itens → produto → vendedor) e regras que **não podem falhar pela metade**: confirmar um pedido baixa o estoque e congela valores de total, comissão e repasse. Transações ACID, chaves estrangeiras e restrições (`UNIQUE` para CPF/CNPJ/código de cupom, `CHECK` para valores) garantem isso no próprio banco. Relatórios financeiros (faturamento, repasse por vendedor) são consultas com `JOIN` e `SUM`, o ponto forte do SQL. O PostgreSQL também é suportado pelo Sequelize e pelo Render.

## Onde os outros dois fariam sentido
- **NoSQL de documentos:** para dados de formato variável e pouco relacionados ao dinheiro, como avaliações de produto, atributos específicos por categoria e logs de conversas do assistente de IA.
- **Busca semântica:** para o assistente e a busca de produtos por intenção ("presente para quem estuda programação"), comparando embeddings da descrição. No PostgreSQL isso pode começar com a extensão `pgvector`, sem criar um novo banco.

## Exemplo de documento NoSQL (avaliação de produto)
```json
{
  "_id": "aval_001",
  "produtoId": 4,
  "clienteId": 1,
  "nota": 5,
  "comentario": "Ótimo para quem está começando em JavaScript.",
  "tags": ["didático", "bom custo-benefício"],
  "respostaVendedor": { "vendedorId": 2, "texto": "Obrigado!", "em": "2026-12-02" },
  "criadaEm": "2026-12-01T14:30:00Z"
}
```
Os campos podem variar de uma avaliação para outra (fotos, tags, resposta) sem migração de esquema, e `produtoId`/`clienteId` apontam para o banco relacional.

## Decisão
PostgreSQL como fonte da verdade; NoSQL e busca semântica entram depois, como complementos, apenas quando houver necessidade real.
