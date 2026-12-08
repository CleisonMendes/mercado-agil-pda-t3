import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

export const PedidoCupom = sequelize.define(
  'PedidoCupom',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    pedido_id: { type: DataTypes.INTEGER, allowNull: false },
    cupom_id: { type: DataTypes.INTEGER, allowNull: false },
  },
  { tableName: 'pedidos_cupons', underscored: true },
);
