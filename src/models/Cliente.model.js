import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

export const Cliente = sequelize.define(
  'Cliente',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    usuario_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    nome: { type: DataTypes.STRING, allowNull: false },
    cpf: { type: DataTypes.STRING(11), allowNull: false, unique: true },
    regiao: { type: DataTypes.ENUM('Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul'), allowNull: false },
  },
  {
    tableName: 'clientes',
    underscored: true,
    // LGPD: o CPF não sai nas respostas; use Cliente.scope('comCpf') quando for realmente preciso.
    defaultScope: { attributes: { exclude: ['cpf'] } },
    scopes: { comCpf: { attributes: { exclude: [] } } },
  },
);
