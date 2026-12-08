import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

export const ItemPedido = sequelize.define(
  'ItemPedido',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    pedido_id: { type: DataTypes.INTEGER, allowNull: false },
    produto_id: { type: DataTypes.INTEGER, allowNull: false },
    quantidade: { type: DataTypes.INTEGER, allowNull: false },
    // Preço congelado no momento da compra (não muda se o produto mudar de preço depois).
    preco_unitario: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  },
  { tableName: 'itens_pedido', underscored: true },
);
