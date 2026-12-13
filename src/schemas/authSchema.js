import { z } from 'zod';
import { REGIOES } from '../config/regras.js';
import { apenasDigitos, validarCNPJ, validarCPF } from '../utils/validadores.js';

// Schema para POST /auth/registro.
// Aceita apenas 'cliente' ou 'vendedor' (nunca 'admin').
export const registroSchema = z
  .object({
    email: z
      .string({ message: 'O e-mail é obrigatório.' })
      .trim()
      .toLowerCase()
      .email('E-mail em formato inválido.'),
    senha: z
      .string({ message: 'A senha é obrigatória.' })
      .min(6, 'A senha precisa ter pelo menos 6 caracteres.'),
    papel: z.enum(['cliente', 'vendedor'], {
      message: 'Papel inválido. Use "cliente" ou "vendedor" (admin não pode ser criado no registro).',
    }),
    // Campos de cliente
    nome: z.string().trim().optional(),
    cpf: z.string().optional(),
    regiao: z.string().optional(),
    // Campos de vendedor (aceita nome_loja ou nomeLoja)
    nome_loja: z.string().trim().optional(),
    nomeLoja: z.string().trim().optional(),
    cnpj: z.string().optional(),
  })
  .superRefine((dados, ctx) => {
    if (dados.papel === 'cliente') {
      if (!dados.nome || dados.nome.length < 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['nome'],
          message: 'O nome é obrigatório e precisa ter pelo menos 2 letras.',
        });
      }

      const cpfLimpo = apenasDigitos(dados.cpf);
      if (!dados.cpf || !validarCPF(cpfLimpo)) {
        ctx.addIssue({
          code: 'custom',
          path: ['cpf'],
          message: 'CPF inválido: informe 11 números com dígitos verificadores corretos.',
        });
      }

      if (!dados.regiao || !REGIOES.includes(dados.regiao)) {
        ctx.addIssue({
          code: 'custom',
          path: ['regiao'],
          message: `Região inválida. Use: ${REGIOES.join(', ')}.`,
        });
      }
    }

    if (dados.papel === 'vendedor') {
      const nomeDaLoja = dados.nome_loja || dados.nomeLoja;
      if (!nomeDaLoja || nomeDaLoja.length < 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['nome_loja'],
          message: 'O nome da loja é obrigatório e precisa ter pelo menos 2 letras.',
        });
      }

      const cnpjLimpo = apenasDigitos(dados.cnpj);
      if (!dados.cnpj || !validarCNPJ(cnpjLimpo)) {
        ctx.addIssue({
          code: 'custom',
          path: ['cnpj'],
          message: 'CNPJ inválido: informe 14 números com dígitos verificadores corretos.',
        });
      }
    }
  })
  .transform((dados) => {
    if (dados.papel === 'cliente') {
      return {
        email: dados.email,
        senha: dados.senha,
        papel: dados.papel,
        nome: dados.nome,
        cpf: apenasDigitos(dados.cpf),
        regiao: dados.regiao,
      };
    }

    return {
      email: dados.email,
      senha: dados.senha,
      papel: dados.papel,
      nome_loja: dados.nome_loja || dados.nomeLoja,
      cnpj: apenasDigitos(dados.cnpj),
    };
  });

// Schema para POST /auth/login.
export const loginSchema = z.object({
  email: z
    .string({ message: 'O e-mail é obrigatório.' })
    .trim()
    .toLowerCase()
    .email('E-mail em formato inválido.'),
  senha: z
    .string({ message: 'A senha é obrigatória.' })
    .min(1, 'A senha é obrigatória.'),
});
