import { ErroNegocio } from '../utils/respostas.js';

// Middleware para rotas não encontradas (404).
export function rotaNaoEncontrada(req, res) {
  return res.status(404).json({
    erros: [`Rota ${req.method} ${req.originalUrl || req.url} não encontrada.`],
  });
}

// Middleware único de tratamento de erros do Express (4 parâmetros).
// Garante que nenhuma rota derrube o servidor e que todo erro responda em { erros: [...] }.
export function tratarErros(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // JSON malformado enviado no corpo da requisição.
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({
      erros: ['JSON inválido no corpo da requisição.'],
    });
  }

  // Erros de regra de negócio lançados pela camada de serviço.
  if (err instanceof ErroNegocio) {
    return res.status(err.status || 409).json({
      erros: err.erros,
    });
  }

  // Erros de validação do Zod (caso cheguem aqui).
  if (err?.name === 'ZodError' && Array.isArray(err.issues)) {
    const mensagens = err.issues.map((issue) =>
      issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
    );
    return res.status(400).json({ erros: mensagens });
  }

  // Erros de registro duplicado no banco (Sequelize).
  if (err?.name === 'SequelizeUniqueConstraintError') {
    const campos = (err.errors || []).map((item) => item.path).filter(Boolean);
    const detalhe = campos.length > 0 ? ` (${campos.join(', ')})` : '';
    return res.status(409).json({
      erros: [`Registro já cadastrado com os dados informados${detalhe}.`],
    });
  }

  // Erros de chave estrangeira no banco (ex.: tentar excluir cupom usado em pedido).
  if (err?.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(409).json({
      erros: ['Operação não permitida: este registro está vinculado a outros dados.'],
    });
  }

  // Erros de validação do Sequelize.
  if (err?.name === 'SequelizeValidationError') {
    const mensagens = (err.errors || []).map((item) => item.message);
    return res.status(400).json({
      erros: mensagens.length > 0 ? mensagens : ['Dados inválidos.'],
    });
  }

  // Qualquer outro erro com lista `erros` e `status`.
  if (Array.isArray(err?.erros) && err.status) {
    return res.status(err.status).json({ erros: err.erros });
  }

  // Erro inesperado: não expõe detalhes internos nem derruba o servidor.
  const status = err?.status && err.status >= 400 && err.status < 600 ? err.status : 500;
  const mensagem = status < 500 && err?.message ? err.message : 'Erro interno do servidor.';
  return res.status(status).json({ erros: [mensagem] });
}
