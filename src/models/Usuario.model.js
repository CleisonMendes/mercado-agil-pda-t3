import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

export const Usuario = sequelize.define(
  'Usuario',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    senha_hash: { type: DataTypes.STRING, allowNull: false },
    papel: { type: DataTypes.ENUM('cliente', 'vendedor', 'admin'), allowNull: false },
  },
  {
    tableName: 'usuarios',
    underscored: true,
    // Nunca devolve o hash nas respostas; use Usuario.scope('comSenha') só para autenticar.
    defaultScope: { attributes: { exclude: ['senha_hash'] } },
    scopes: { comSenha: { attributes: { exclude: [] } } },
  },
);
