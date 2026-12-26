// Starts the web server: the API routes from app.ts plus the pages.
import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp, handleError } from './app.ts';
import { connectToSupabase, withItemCache } from './db.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = Number(process.env.PORT) || 3000;
const distPath = path.resolve(__dirname, 'dist');
const hasDistBuild = fs.existsSync(path.join(distPath, 'index.html'));
const isProduction =
  process.env.NODE_ENV === 'production' ||
  (process.env.npm_lifecycle_event === 'start' && hasDistBuild);

async function startServer() {
  const db = withItemCache(connectToSupabase());
  const app = createApp(db);
  // Read the items now, so the first visitor does not wait. If this fails, the first search tries again.
  db.getItems().catch((error) => console.error(`Could not read the items yet: ${error.message}`));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (fs.existsSync(distPath)) {
      // The build puts a code in these file names that changes with the content,
      // so browsers can keep them for a year without ever showing an old version.
      app.use('/assets', express.static(path.join(distPath, 'assets'), { maxAge: '1y', immutable: true }));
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
