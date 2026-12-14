import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const dinheiro = () => ({ type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 });

export const Pedido = sequelize.define(
  'Pedido',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    cliente_id: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.ENUM('aberto', 'confirmado', 'cancelado'), allowNull: false, defaultValue: 'aberto' },
    subtotal: dinheiro(),
    descontos: dinheiro(),
    frete: dinheiro(),
    tributos: dinheiro(),
    total: dinheiro(),
  },
  { tableName: 'pedidos', underscored: true },
);
