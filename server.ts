import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleAdminLogin,
  handleAdminStatus,
  handleStaffRegister,
} from './server/authHandlers';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/admin-status', async (_req, res) => {
    try {
      const result = await handleAdminStatus();
      res.status(result.status).json(result.body);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Kesalahan server.',
      });
    }
  });

  app.post('/api/admin-login', async (req, res) => {
    try {
      const result = await handleAdminLogin(req.body || {});
      res.status(result.status).json(result.body);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Kesalahan server.',
      });
    }
  });

  app.post('/api/staff-register', async (req, res) => {
    try {
      const result = await handleStaffRegister(req.body || {});
      res.status(result.status).json(result.body);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Kesalahan server.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build belum tersedia.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan pada port ${PORT}`);
  });
}

void startServer();
