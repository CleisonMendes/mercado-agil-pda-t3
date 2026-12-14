import { verificarToken } from '../utils/jwt.js';

// Verifica o token JWT enviado no header Authorization: Bearer <token>.
// Se não houver token ou ele for inválido/expirado, responde 401.
export function autenticar(req, res, next) {
  const cabecalho = req.headers.authorization;

  if (!cabecalho || !cabecalho.startsWith('Bearer ')) {
    return res.status(401).json({ erros: ['Token de autenticação não fornecido.'] });
  }

  const token = cabecalho.slice(7).trim();
  if (!token) {
    return res.status(401).json({ erros: ['Token de autenticação não fornecido.'] });
  }

  try {
    const payload = verificarToken(token);
    req.usuario = {
      id: payload.id,
      email: payload.email,
      papel: payload.papel,
    };
    return next();
  } catch {
    return res.status(401).json({ erros: ['Token inválido ou expirado.'] });
  }
}

// Confere se o papel do usuário autenticado está entre os papéis permitidos.
// Sem permissão, responde 403.
export function exigirPapel(...papeisPermitidos) {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({ erros: ['Usuário não autenticado.'] });
    }

    if (!papeisPermitidos.includes(req.usuario.papel)) {
      return res.status(403).json({
        erros: ['Acesso negado: você não tem permissão para acessar este recurso.'],
      });
    }

    return next();
  };
}
