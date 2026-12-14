'use strict';
const bcrypt = require('bcryptjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const agora = new Date();
    const hashAdmin = bcrypt.hashSync('Admin@123', 10);
    const hashCliente = bcrypt.hashSync('Cliente@123', 10);
    const hashVendedor = bcrypt.hashSync('Vendedor@123', 10);

    await queryInterface.bulkInsert('usuarios', [
      { id: 1, email: 'admin@mercadoagil.com', senha_hash: hashAdmin, papel: 'admin', created_at: agora, updated_at: agora },
      { id: 2, email: 'ana.souza@email.com', senha_hash: hashCliente, papel: 'cliente', created_at: agora, updated_at: agora },
      { id: 3, email: 'carlos.lima@email.com', senha_hash: hashCliente, papel: 'cliente', created_at: agora, updated_at: agora },
      { id: 4, email: 'beatriz.santos@email.com', senha_hash: hashCliente, papel: 'cliente', created_at: agora, updated_at: agora },
      { id: 5, email: 'contato@techbahia.com', senha_hash: hashVendedor, papel: 'vendedor', created_at: agora, updated_at: agora },
      { id: 6, email: 'contato@livrariasol.com', senha_hash: hashVendedor, papel: 'vendedor', created_at: agora, updated_at: agora },
      { id: 7, email: 'contato@modanorte.com', senha_hash: hashVendedor, papel: 'vendedor', created_at: agora, updated_at: agora },
    ]);

    await queryInterface.bulkInsert('clientes', [
      { id: 1, usuario_id: 2, nome: 'Ana Souza', cpf: '12345678901', regiao: 'Nordeste', created_at: agora, updated_at: agora },
      { id: 2, usuario_id: 3, nome: 'Carlos Lima', cpf: '23456789012', regiao: 'Sudeste', created_at: agora, updated_at: agora },
      { id: 3, usuario_id: 4, nome: 'Beatriz Santos', cpf: '34567890123', regiao: 'Sul', created_at: agora, updated_at: agora },
    ]);

    await queryInterface.bulkInsert('vendedores', [
      { id: 1, usuario_id: 5, nome_loja: 'TechBahia', cnpj: '11222333000181', created_at: agora, updated_at: agora },
      { id: 2, usuario_id: 6, nome_loja: 'Livraria Sol', cnpj: '22333444000192', created_at: agora, updated_at: agora },
      { id: 3, usuario_id: 7, nome_loja: 'Moda Norte', cnpj: '33444555000103', created_at: agora, updated_at: agora },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('vendedores', null, {});
    await queryInterface.bulkDelete('clientes', null, {});
    await queryInterface.bulkDelete('usuarios', null, {});
  },
};