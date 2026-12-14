import crypto from 'node:crypto';

// Converte texto ou JSON para base64url (formato exigido pelo padrão JWT).
function paraBase64Url(valor) {
  const texto = typeof valor === 'string' ? valor : JSON.stringify(valor);
  return Buffer.from(texto, 'utf8').toString('base64url');
}

// Lê um trecho base64url de volta para objeto JavaScript.
function deBase64Url(texto) {
  const json = Buffer.from(texto, 'base64url').toString('utf8');
  return JSON.parse(json);
}

// Gera a assinatura HMAC-SHA256 usando o segredo do .env.
function assinar(conteudo, segredo) {
  return crypto.createHmac('sha256', segredo).update(conteudo).digest('base64url');
}

function obterSegredo() {
  const segredo = process.env.JWT_SECRET;
  if (!segredo) {
    throw new Error('JWT_SECRET não configurado nas variáveis de ambiente.');
  }
  return segredo;
}

// Cria um token JWT assinado (HS256) com prazo de validade.
export function gerarToken(dados, opcoes = {}) {
  const segredo = obterSegredo();
  const agora = Math.floor(Date.now() / 1000);
  const validadeSegundos = opcoes.expiresInSegundos ?? 60 * 60 * 24; // 24 horas por padrão

  const cabecalho = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    ...dados,
    iat: agora,
    exp: agora + validadeSegundos,
  };

  const parte1 = paraBase64Url(cabecalho);
  const parte2 = paraBase64Url(payload);
  const assinatura = assinar(`${parte1}.${parte2}`, segredo);

  return `${parte1}.${parte2}.${assinatura}`;
}

// Verifica assinatura e validade do token JWT. Devolve o payload ou lança erro.
export function verificarToken(token) {
  const segredo = obterSegredo();

  if (typeof token !== 'string') {
    throw new Error('Token inválido.');
  }

  const partes = token.split('.');
  if (partes.length !== 3) {
    throw new Error('Formato de token inválido.');
  }

  const [parte1, parte2, assinaturaRecebida] = partes;
  const assinaturaEsperada = assinar(`${parte1}.${parte2}`, segredo);

  const bufRecebida = Buffer.from(assinaturaRecebida, 'utf8');
  const bufEsperada = Buffer.from(assinaturaEsperada, 'utf8');

  // Comparação em tempo constante para evitar vazamento de informação.
  if (bufRecebida.length !== bufEsperada.length || !crypto.timingSafeEqual(bufRecebida, bufEsperada)) {
    throw new Error('Assinatura do token inválida.');
  }

  const cabecalho = deBase64Url(parte1);
  if (cabecalho.alg !== 'HS256') {
    throw new Error('Algoritmo de token não suportado.');
  }

  const payload = deBase64Url(parte2);
  const agora = Math.floor(Date.now() / 1000);

  if (!payload.exp || payload.exp <= agora) {
    throw new Error('Token expirado.');
  }

  return payload;
}
