// Middleware simples de rate limiting em memória (sem dependências externas).
export function criarRateLimit(opcoes = {}) {
  const janelaMs = opcoes.janelaMs ?? 15 * 60 * 1000; // 15 minutos
  const maxRequisicoes = opcoes.maxRequisicoes ?? 20;
  const mensagem = opcoes.mensagem ?? 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';

  // Guarda { contador, expiraEm } por IP.
  const registros = new Map();

  return (req, res, next) => {
    const agora = Date.now();
    const chave = req.ip || req.socket?.remoteAddress || 'desconhecido';
    const atual = registros.get(chave);

    if (!atual || agora > atual.expiraEm) {
      registros.set(chave, { contador: 1, expiraEm: agora + janelaMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequisicoes));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequisicoes - 1)));
      return next();
    }

    atual.contador += 1;
    const restante = Math.max(0, maxRequisicoes - atual.contador);
    res.setHeader('X-RateLimit-Limit', String(maxRequisicoes));
    res.setHeader('X-RateLimit-Remaining', String(restante));

    if (atual.contador > maxRequisicoes) {
      return res.status(429).json({ erros: [mensagem] });
    }

    return next();
  };
}

// Rate limit padrão para rotas de autenticação (/auth/login e /auth/registro).
export const rateLimitAuth = criarRateLimit({
  janelaMs: 15 * 60 * 1000,
  maxRequisicoes: 20,
  mensagem: 'Muitas tentativas de autenticação. Tente novamente em alguns minutos.',
});
