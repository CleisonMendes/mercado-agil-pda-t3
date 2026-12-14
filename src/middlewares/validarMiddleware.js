import { z } from 'zod';

// Schema reutilizável para validar parâmetro :id como inteiro positivo.
export const idParamSchema = z.object({
  id: z.coerce
    .number({ message: 'O ID precisa ser um número.' })
    .int('O ID precisa ser um número inteiro.')
    .positive('O ID precisa ser um número positivo.'),
});

// Middleware reutilizável de validação com Zod.
// `origem` pode ser 'body', 'params' ou 'query'.
export function validarSchema(schema, origem = 'body') {
  return (req, res, next) => {
    const dados = req[origem] ?? {};
    const resultado = schema.safeParse(dados);

    if (!resultado.success) {
      const erros = resultado.error.issues.map((issue) =>
        issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
      );
      return res.status(400).json({ erros });
    }

    // No Express 5, req.query é somente leitura; para body e params podemos substituir direto.
    if (origem === 'query') {
      req.queryValidada = resultado.data;
    } else {
      req[origem] = resultado.data;
    }

    return next();
  };
}
