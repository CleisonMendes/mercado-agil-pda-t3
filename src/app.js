import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './swagger/index.js';
import routes from './routes/index.js';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/', routes);

app.use((req, res) => res.status(404).json({ erros: ['Rota não encontrada'] }));

export default app;
