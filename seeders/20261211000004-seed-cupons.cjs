'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const agora = new Date();
    await queryInterface.bulkInsert('cupons', [
      {
        id: 1,
        codigo: 'BEMVINDO10',
        tipo: 'percentual',
        valor: 10.00,
        validade: '2027-12-31',
        valor_minimo: 0.00,
        cumulativo: true,
        created_at: agora,
        updated_at: agora,
      },
      {
        id: 2,
        codigo: 'PDA15',
        tipo: 'fixo',
        valor: 15.00,
        validade: '2027-12-31',
        valor_minimo: 0.00,
        cumulativo: true,
        created_at: agora,
        updated_at: agora,
      },
      {
        id: 3,
        codigo: 'FRETEZERO',
        tipo: 'frete',
        valor: 0.00,
        validade: '2027-12-31',
        valor_minimo: 0.00,
        cumulativo: false,
        created_at: agora,
        updated_at: agora,
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('cupons', null, {});
  },
};