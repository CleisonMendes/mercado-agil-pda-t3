'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const agora = new Date();
    await queryInterface.bulkInsert('produtos', [
      { id: 1, vendedor_id: 1, categoria_id: 1, nome: 'Mouse', preco: 120.00, estoque: 25, created_at: agora, updated_at: agora },
      { id: 2, vendedor_id: 2, categoria_id: 2, nome: 'Livro de JavaScript', preco: 80.00, estoque: 30, created_at: agora, updated_at: agora },
      { id: 3, vendedor_id: 1, categoria_id: 1, nome: 'Teclado Mecânico Compacto', preco: 250.00, estoque: 15, created_at: agora, updated_at: agora },
      { id: 4, vendedor_id: 1, categoria_id: 1, nome: 'Headset USB com Microfone', preco: 180.00, estoque: 20, created_at: agora, updated_at: agora },
      { id: 5, vendedor_id: 2, categoria_id: 2, nome: 'Livro Arquitetura Limpa', preco: 95.00, estoque: 18, created_at: agora, updated_at: agora },
      { id: 6, vendedor_id: 3, categoria_id: 3, nome: 'Camiseta Algodão Dev', preco: 65.00, estoque: 40, created_at: agora, updated_at: agora },
      { id: 7, vendedor_id: 1, categoria_id: 4, nome: 'Luminária de Mesa LED', preco: 110.00, estoque: 12, created_at: agora, updated_at: agora },
      { id: 8, vendedor_id: 2, categoria_id: 5, nome: 'Caderno Pontilhado A5', preco: 35.00, estoque: 50, created_at: agora, updated_at: agora },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('produtos', null, {});
  },
};