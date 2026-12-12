// Rotas de relatórios. Recebe qualquer router com .get (ex.: express.Router()), então não depende de framework.
// Uso futuro:  app.use('/relatorios', montarRotasRelatorio(express.Router()));
import { repasse, topProdutos } from '../controllers/relatorioController.js';

export function montarRotasRelatorio(router) {
  // TODO(auth): conectar aqui o middleware de autenticação (preenche req.usuario = { id, papel })
  // e o de papéis, ex.: router.get('/repasse', autenticar, exigirPapel('vendedor', 'admin'), repasse).
  router.get('/repasse', repasse); // GET /relatorios/repasse
  router.get('/top-produtos', topProdutos); // GET /relatorios/top-produtos
  return router;
}
