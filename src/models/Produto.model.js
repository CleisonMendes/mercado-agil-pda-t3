import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

export const Produto = sequelize.define(
  'Produto',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    vendedor_id: { type: DataTypes.INTEGER, allowNull: false },
    categoria_id: { type: DataTypes.INTEGER, allowNull: false },
    nome: { type: DataTypes.STRING, allowNull: false },
    preco: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    estoque: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: 'produtos', underscored: true },
);
