import bcrypt from 'bcryptjs';
import { Cliente, Usuario, Vendedor, sequelize } from '../models/index.js';
import { gerarToken } from '../utils/jwt.js';
import { ErroNegocio } from '../utils/respostas.js';

const SALT_ROUNDS = 10;

// Remove senha_hash usando rest para nunca devolver a senha nas respostas.
function limparUsuario(usuario) {
  const dados = typeof usuario.toJSON === 'function' ? usuario.toJSON() : { ...usuario };
  const { senha_hash, ...usuarioSeguro } = dados;
  return usuarioSeguro;
}

// Remove cpf usando rest para nunca devolver o CPF nas respostas (LGPD).
function limparCliente(cliente) {
  const dados = typeof cliente.toJSON === 'function' ? cliente.toJSON() : { ...cliente };
  const { cpf, ...clienteSeguro } = dados;
  return clienteSeguro;
}

export async function registrarUsuario(dados) {
  // Garantia extra na camada de serviço: registro público nunca cria admin.
  if (dados.papel !== 'cliente' && dados.papel !== 'vendedor') {
    throw new ErroNegocio('Não é permitido criar usuário admin pelo registro público.', 403);
  }

  const emailExistente = await Usuario.findOne({ where: { email: dados.email } });
  if (emailExistente) {
    throw new ErroNegocio('Já existe um usuário cadastrado com este e-mail.', 409);
  }

  if (dados.papel === 'cliente') {
    const cpfExistente = await Cliente.scope('comCpf').findOne({ where: { cpf: dados.cpf } });
    if (cpfExistente) {
      throw new ErroNegocio('Já existe um cliente cadastrado com este CPF.', 409);
    }
  }

  if (dados.papel === 'vendedor') {
    const cnpjExistente = await Vendedor.findOne({ where: { cnpj: dados.cnpj } });
    if (cnpjExistente) {
      throw new ErroNegocio('Já existe um vendedor cadastrado com este CNPJ.', 409);
    }
  }

  const senhaHash = await bcrypt.hash(dados.senha, SALT_ROUNDS);

  // Cria usuário e perfil (cliente ou vendedor) dentro de uma transação.
  const resultado = await sequelize.transaction(async (transaction) => {
    const usuario = await Usuario.create(
      {
        email: dados.email,
        senha_hash: senhaHash,
        papel: dados.papel,
      },
      { transaction },
    );

    if (dados.papel === 'cliente') {
      const cliente = await Cliente.create(
        {
          usuario_id: usuario.id,
          nome: dados.nome,
          cpf: dados.cpf,
          regiao: dados.regiao,
        },
        { transaction },
      );

      return {
        usuario: limparUsuario(usuario),
        perfil: limparCliente(cliente),
      };
    }

    const vendedor = await Vendedor.create(
      {
        usuario_id: usuario.id,
        nome_loja: dados.nome_loja,
        cnpj: dados.cnpj,
      },
      { transaction },
    );

    return {
      usuario: limparUsuario(usuario),
      perfil: vendedor.toJSON(),
    };
  });

  return resultado;
}

export async function autenticarUsuario({ email, senha }) {
  const usuario = await Usuario.scope('comSenha').findOne({ where: { email } });

  if (!usuario) {
    throw new ErroNegocio('E-mail ou senha inválidos.', 401);
  }

  const senhaConfere = await bcrypt.compare(senha, usuario.senha_hash);
  if (!senhaConfere) {
    throw new ErroNegocio('E-mail ou senha inválidos.', 401);
  }

  const token = gerarToken({
    id: usuario.id,
    email: usuario.email,
    papel: usuario.papel,
  });

  return {
    token,
    usuario: limparUsuario(usuario),
  };
}
