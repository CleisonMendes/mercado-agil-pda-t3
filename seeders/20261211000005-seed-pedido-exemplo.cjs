'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const agora = new Date();

    await queryInterface.bulkInsert('pedidos', [
      {
        id: 1,
        cliente_id: 1,
        status: 'confirmado',
        subtotal: 200.00,
        descontos: 35.00,
        frete: 28.00,
        tributos: 0.00,
        total: 193.00,
        created_at: agora,
        updated_at: agora,
      },
    ]);

    await queryInterface.bulkInsert('itens_pedido', [
      {
        id: 1,
        pedido_id: 1,
        produto_id: 1,
        quantidade: 1,
        preco_unitario: 120.00,
        created_at: agora,
        updated_at: agora,
      },
      {
        id: 2,
        pedido_id: 1,
        produto_id: 2,
        quantidade: 1,
        preco_unitario: 80.00,
        created_at: agora,
        updated_at: agora,
      },
    ]);

    await queryInterface.bulkInsert('pedidos_cupons', [
      {
        id: 1,
        pedido_id: 1,
        cupom_id: 1,
        created_at: agora,
        updated_at: agora,
      },
      {
        id: 2,
        pedido_id: 1,
        cupom_id: 2,
        created_at: agora,
        updated_at: agora,
      },
    ]);

    const tabelas = [
      'usuarios',
      'clientes',
      'vendedores',
      'categorias',
      'produtos',
      'cupons',
      'pedidos',
      'itens_pedido',
      'pedidos_cupons',
    ];
    for (const tabela of tabelas) {
      await queryInterface.sequelize.query(
        `SELECT setval(pg_get_serial_sequence('${tabela}', 'id'), COALESCE((SELECT MAX(id) FROM ${tabela}), 1), true);`
      );
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('pedidos_cupons', null, {});
    await queryInterface.bulkDelete('itens_pedido', null, {});
    await queryInterface.bulkDelete('pedidos', null, {});
  },
};