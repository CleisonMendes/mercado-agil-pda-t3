// Configuração do Sequelize (CommonJS, lida pelo sequelize-cli e por src/config/db.js).
const usandoPGlite = process.env.DB_LOCAL === 'pglite';

const config = {
  use_env_variable: 'DATABASE_URL',
  dialect: 'postgres',
  logging: false,
  pool: { max: usandoPGlite ? 1 : 5 },
  dialectOptions: usandoPGlite ? { ssl: false } : {},
};

module.exports = { development: config, production: config };
