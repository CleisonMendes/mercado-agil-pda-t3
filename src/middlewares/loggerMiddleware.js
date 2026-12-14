// Middleware simples que registra método, rota e status HTTP de cada requisição.
export function registrarRequisicao(req, res, next) {
  const inicio = Date.now();

  res.on('finish', () => {
    const duracao = Date.now() - inicio;
    const rota = req.originalUrl || req.url;
    console.log(`[LOG] ${req.method} ${rota} -> ${res.statusCode} (${duracao}ms)`);
  });

  next();
}
