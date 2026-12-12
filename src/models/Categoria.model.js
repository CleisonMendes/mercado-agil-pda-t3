import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

export const Categoria = sequelize.define(
  'Categoria',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nome: { type: DataTypes.STRING, allowNull: false, unique: true },
    aliquota: { type: DataTypes.DECIMAL(5, 2), allowNull: false }, // % de tributos
    comissao: { type: DataTypes.DECIMAL(5, 2), allowNull: false }, // % de comissão do marketplace
  },
  { tableName: 'categorias', underscored: true },
);
