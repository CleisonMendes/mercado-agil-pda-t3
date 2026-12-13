import {
  ErroPermissao,
  obterFaturamento,
  obterFaturamentoPorCategoria,
  obterRelatorioRepasse,
  obterTopProdutos,
} from '../services/relatorioService.js';

// Traduz HTTP <-> serviço. Compatível com Express (req.query, res.status().json()).
// req.usuario ({ id, papel }) deve ser preenchido pelo middleware de autenticação (ainda não existe no projeto).
function responderErro(res, erro) {
  if (erro instanceof ErroPermissao) return res.status(403).json({ ok: false, erros: [erro.message] });
  return res.status(500).json({ ok: false, erros: ['Erro ao gerar o relatório.'] });
}

export async function repasse(req, res) {
  try {
    const { id, papel } = req.usuario ?? {};
    if (!papel) return res.status(401).json({ ok: false, erros: ['Autenticação necessária.'] });

    let vendedorId;
    if (req.query?.vendedorId !== undefined) {
      vendedorId = Number(req.query.vendedorId);
      if (!Number.isInteger(vendedorId) || vendedorId <= 0) {
        return res.status(400).json({ ok: false, erros: ['vendedorId deve ser um inteiro positivo.'] });
      }
    }

    // vendedorId da query só vale para admin; para vendedor o serviço ignora e usa o usuário logado.
    const dados = await obterRelatorioRepasse({ papel, usuarioId: id, vendedorId });
    return res.status(200).json({ ok: true, dados });
  } catch (erro) {
    return responderErro(res, erro);
  }
}

export async function topProdutos(req, res) {
  try {
    const dados = await obterTopProdutos();
    return res.status(200).json({ ok: true, dados });
  } catch (erro) {
    return responderErro(res, erro);
  }
}

export async function faturamento(req, res) {
  try {
    const { papel } = req.usuario ?? {};
    if (!papel) return res.status(401).json({ ok: false, erros: ['Autenticação necessária.'] });

    const dados = await obterFaturamento({ papel });
    return res.status(200).json({ ok: true, dados });
  } catch (erro) {
    return responderErro(res, erro);
  }
}

export async function porCategoria(req, res) {
  try {
    const { papel } = req.usuario ?? {};
    if (!papel) return res.status(401).json({ ok: false, erros: ['Autenticação necessária.'] });

    const dados = await obterFaturamentoPorCategoria({ papel });
    return res.status(200).json({ ok: true, dados });
  } catch (erro) {
    return responderErro(res, erro);
  }
}