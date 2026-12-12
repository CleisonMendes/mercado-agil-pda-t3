'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const agora = new Date();
    await queryInterface.bulkInsert('categorias', [
      { id: 1, nome: 'eletronicos', aliquota: 12.00, comissao: 8.00, created_at: agora, updated_at: agora },
      { id: 2, nome: 'livros', aliquota: 0.00, comissao: 15.00, created_at: agora, updated_at: agora },
      { id: 3, nome: 'alimentos', aliquota: 5.00, comissao: 10.00, created_at: agora, updated_at: agora },
      { id: 4, nome: 'vestuario', aliquota: 8.00, comissao: 12.00, created_at: agora, updated_at: agora },
      { id: 5, nome: 'casa', aliquota: 10.00, comissao: 10.00, created_at: agora, updated_at: agora },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('categorias', null, {});
  },
};