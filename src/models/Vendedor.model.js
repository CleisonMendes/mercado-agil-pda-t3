import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

export const Vendedor = sequelize.define(
  'Vendedor',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    usuario_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    nome_loja: { type: DataTypes.STRING, allowNull: false },
    cnpj: { type: DataTypes.STRING(14), allowNull: false, unique: true },
  },
  { tableName: 'vendedores', underscored: true },
);
