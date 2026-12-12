import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { env, isProduction } from './config/env.js';
import apiRoutes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

// Builds the Express app without starting it.
// Keeping this separate from server.js lets tests import the app
// and send requests to it without opening a real port.
const app = express();

app.use(
  cors({
    origin: env.clientOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
if (!isProduction) app.use(morgan('dev')); // log each request in development

app.use('/api', apiRoutes);

// These two must come last: unmatched routes, then the error handler.
app.use(notFound);
app.use(errorHandler);

export default app;
