// Centraliza os models do Sequelize e define as associações entre eles.
// Não usamos sequelize.sync(): o esquema é criado só por migrations.
import { sequelize } from '../config/db.js';
import { Categoria } from './Categoria.model.js';
import { Cliente } from './Cliente.model.js';
import { Cupom } from './Cupom.model.js';
import { ItemPedido } from './ItemPedido.model.js';
import { Pedido } from './Pedido.model.js';
import { PedidoCupom } from './PedidoCupom.model.js';
import { Produto } from './Produto.model.js';
import { Usuario } from './Usuario.model.js';
import { Vendedor } from './Vendedor.model.js';

// 1:1
Usuario.hasOne(Cliente, { foreignKey: 'usuario_id', as: 'cliente' });
Cliente.belongsTo(Usuario, { foreignKey: 'usuario_id', as: 'usuario' });
Usuario.hasOne(Vendedor, { foreignKey: 'usuario_id', as: 'vendedor' });
Vendedor.belongsTo(Usuario, { foreignKey: 'usuario_id', as: 'usuario' });

// 1:N
Cliente.hasMany(Pedido, { foreignKey: 'cliente_id', as: 'pedidos' });
Pedido.belongsTo(Cliente, { foreignKey: 'cliente_id', as: 'cliente' });
Vendedor.hasMany(Produto, { foreignKey: 'vendedor_id', as: 'produtos' });
Produto.belongsTo(Vendedor, { foreignKey: 'vendedor_id', as: 'vendedor' });
Categoria.hasMany(Produto, { foreignKey: 'categoria_id', as: 'produtos' });
Produto.belongsTo(Categoria, { foreignKey: 'categoria_id', as: 'categoria' });

// N:N Pedido <-> Produto via ItemPedido (+ associações diretas para includes)
Pedido.belongsToMany(Produto, { through: ItemPedido, foreignKey: 'pedido_id', otherKey: 'produto_id', as: 'produtos' });
Produto.belongsToMany(Pedido, { through: ItemPedido, foreignKey: 'produto_id', otherKey: 'pedido_id', as: 'pedidos' });
Pedido.hasMany(ItemPedido, { foreignKey: 'pedido_id', as: 'itens' });
ItemPedido.belongsTo(Pedido, { foreignKey: 'pedido_id', as: 'pedido' });
Produto.hasMany(ItemPedido, { foreignKey: 'produto_id', as: 'itens' });
ItemPedido.belongsTo(Produto, { foreignKey: 'produto_id', as: 'produto' });

// N:N Pedido <-> Cupom via PedidoCupom
Pedido.belongsToMany(Cupom, { through: PedidoCupom, foreignKey: 'pedido_id', otherKey: 'cupom_id', as: 'cupons' });
Cupom.belongsToMany(Pedido, { through: PedidoCupom, foreignKey: 'cupom_id', otherKey: 'pedido_id', as: 'pedidos' });
Pedido.hasMany(PedidoCupom, { foreignKey: 'pedido_id', as: 'pedidoCupons' });
PedidoCupom.belongsTo(Pedido, { foreignKey: 'pedido_id', as: 'pedido' });
PedidoCupom.belongsTo(Cupom, { foreignKey: 'cupom_id', as: 'cupom' });

export { sequelize, Usuario, Cliente, Vendedor, Categoria, Produto, Pedido, ItemPedido, Cupom, PedidoCupom };
