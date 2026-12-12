'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('pedidos_cupons', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      pedido_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'pedidos',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      cupom_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'cupons',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW'),
      },
    });

    await queryInterface.addIndex('pedidos_cupons', ['pedido_id', 'cupom_id'], {
      unique: true,
      name: 'pedidos_cupons_pedido_id_cupom_id_unique',
    })
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('pedidos_cupons', 'pedidos_cupons_pedido_id_cupom_id_unique');
    await queryInterface.dropTable('pedidos_cupons');
  },
};