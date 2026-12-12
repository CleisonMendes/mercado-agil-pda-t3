import 'dotenv/config';
import { Sequelize } from 'sequelize';
import config from '../../config/database.cjs';

const { use_env_variable, ...opcoes } = config.development;
export const sequelize = new Sequelize(process.env[use_env_variable], opcoes);
