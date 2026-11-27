import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { load } from './db/store.js';
import { groupsRouter } from './routes/groups.js';
import { AppError } from './util/errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

load();

const app = express();
app.use(express.json({ limit: '1mb' }));

// API
app.use('/api/groups', groupsRouter);
app.get('/api/health', (_req, res) => res.json({ ok: true, iaapy: config.iaapy.url }));

// Front statique
app.use(express.static(path.join(__dirname, '..', 'public')));

// 404 API
app.use('/api', (_req, res) => res.status(404).json({ error: 'Route inconnue' }));

// Gestion centralisee des erreurs
app.use((err, _req, res, _next) => {
  const status = err instanceof AppError ? err.status : 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.message, details: err.details });
});

app.listen(config.port, () => {
  console.log(`Tricount -> http://localhost:${config.port}`);
  console.log(`IAAPY    -> ${config.iaapy.url}`);
});
