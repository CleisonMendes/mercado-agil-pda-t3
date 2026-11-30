import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

export const Cupom = sequelize.define(
  'Cupom',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    codigo: { type: DataTypes.STRING, allowNull: false, unique: true },
    tipo: { type: DataTypes.ENUM('percentual', 'fixo', 'frete'), allowNull: false },
    valor: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    validade: { type: DataTypes.DATE, allowNull: false },
    valor_minimo: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    cumulativo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: 'cupons', underscored: true },
);
