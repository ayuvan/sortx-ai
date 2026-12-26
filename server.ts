// Starts the web server: the API routes from app.ts plus the pages.
import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp, handleError } from './app.ts';
import { connectDatabase } from './db.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT) || 3000;
const distPath = path.resolve(__dirname, 'dist');
const hasDistBuild = fs.existsSync(path.join(distPath, 'index.html'));
const isProduction =
  process.env.NODE_ENV === 'production' ||
  (process.env.npm_lifecycle_event === 'start' && hasDistBuild);

async function startServer() {
  const app = createApp(connectDatabase());

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.use(handleError);

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Data Dynamos server listening on http://localhost:${PORT}`);
  });
  // For example, another program is already using this port.
  server.on('error', (error) => {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  });
}

startServer().catch((error) => {
  console.error(`Could not start the server: ${error.message}`);
  process.exit(1);
});
