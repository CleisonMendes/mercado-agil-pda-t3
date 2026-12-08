# Diagnóstico do código herdado — MercadoÁgil

**Autora:** Maria Júlia · **Escopo:** leitura do código e execução dos testes; nenhuma lógica foi alterada.

## O que o projeto faz e como está organizado
Microsserviço de marketplace em Node.js (ESM, só `zod` como dependência) com cadastro de clientes, vendedores, produtos e cupons, pedidos (itens, cupons, frete, tributos, comissão, repasses), estoque e relatórios. Tudo fica em memória. Há CLI (`index.js`), interface web simples e um assistente de IA (Gemini).
Estrutura: `config/regras.js` (regras em constantes), `models/` (Pedido, Estoque, Cupom…), `schemas/` (Zod), `services/Marketplace.js` (fachada), `utils/`, `cli/`, `web/`, `data/seed.js`, `tests/`.

## O que funciona bem
- **Pedido de exemplo correto.** Reproduzi o cenário (Ana, Nordeste; Mouse + Livro; BEMVINDO10 + PDA15): subtotal R$ 200,00, desconto R$ 35,00, frete R$ 28,00, **total R$ 193,00**; repasses **TechBahia R$ 110,40** e **Livraria Sol R$ 68,00**. Nada diferiu do esperado, inclusive trocando a ordem dos cupons.
- `node --test`: 40 de 40 testes passam.
- Dinheiro em centavos inteiros; regras centralizadas e fáceis de achar em `regras.js`.
- Respostas padronizadas `{ ok, dados | erros }`, validação com Zod, CPF removido dos pedidos (LGPD), estado do `Pedido` encapsulado (campos privados), confirmação "tudo ou nada" no estoque.

## Problemas encontrados
1. **Arquivos duplicados em `tests/`:** `tests/marketplace.js` e `tests/relatorios.js` são cópias de `src/services/`, com imports (`../models/...`) que não resolvem a partir dessa pasta. Não rodam e confundem; `marketplace.js` vs. `Marketplace.js` ainda pode colidir em sistemas que ignoram maiúsculas (Windows/macOS).
2. **`Marketplace.js` (360 linhas) concentra responsabilidades:** CRUD de quatro entidades, pedidos e relatórios na mesma classe, com muita repetição entre os cadastros.
3. **Dados só em memória:** nada persiste ao reiniciar; IDs sequenciais reiniciam junto.
4. **Acoplamento do cálculo:** `Pedido.calcularValores` mistura desconto, frete, tributos e repasse em um método longo, o que dificulta testar e alterar cada regra isolada.
5. **Cobertura desigual:** o fluxo principal é bem testado; web, CLI e `GeminiClient` quase não têm testes (a IA depende de chave externa).
6. **Arredondamento por item:** comissão e tributo são arredondados item a item, então a soma pode divergir um centavo de um cálculo sobre o total. Hoje não aparece no exemplo, mas a regra não está documentada.

## Manter, corrigir ou reescrever
- **Manter:** `regras.js`, `utils/dinheiro.js`, `respostas.js`, schemas Zod, modelo `Pedido` (regras e status) e a suíte de testes — são o que garante os R$ 193,00 e os repasses corretos.
- **Corrigir (baixo risco):** remover ou mover os duplicados de `tests/`; documentar a regra de arredondamento; adicionar testes de borda (teto de 30%, frete grátis no limite de R$ 300).
- **Refatorar com calma:** dividir `Marketplace.js` por domínio (cadastros, pedidos, relatórios) e extrair o cálculo do pedido em funções pequenas, sempre com os testes atuais como rede de segurança.
- **Reescrever só se necessário:** a persistência (trocar a memória por arquivo/banco) — é a única mudança que justifica novo desenho, e pode ser feita atrás da fachada existente.

**Conclusão:** a base é sólida e correta no caso de referência; o trabalho prioritário é organização e limpeza, não reescrita.
