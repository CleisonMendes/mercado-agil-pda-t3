// Remove recursivamente campos sensíveis (cpf, senha, senha_hash) de qualquer resposta JSON.
// Garante que CPF e senha nunca vazem, mesmo que um model seja serializado sem defaultScope.
const CAMPOS_SENSIVEIS = new Set(['cpf', 'senha', 'senha_hash']);

export function removerCamposSensiveis(valor) {
  if (valor === null || valor === undefined || typeof valor !== 'object') {
    return valor;
  }

  if (valor instanceof Date) {
    return valor;
  }

  if (Array.isArray(valor)) {
    return valor.map(removerCamposSensiveis);
  }

  // Converte instâncias do Sequelize (ou objetos com toJSON) em objeto simples antes de filtrar.
  const objetoBase = typeof valor.toJSON === 'function' ? valor.toJSON() : valor;
  const limpo = {};

  for (const [chave, conteudo] of Object.entries(objetoBase)) {
    if (CAMPOS_SENSIVEIS.has(chave)) continue;
    limpo[chave] = removerCamposSensiveis(conteudo);
  }

  return limpo;
}

export function ocultarDadosSensiveis(req, res, next) {
  const jsonOriginal = res.json.bind(res);

  res.json = (corpo) => jsonOriginal(removerCamposSensiveis(corpo));

  next();
}
