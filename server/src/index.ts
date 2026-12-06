import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { disconnectDatabase } from './lib/prisma.js';
import { closeSocketServer, initSocketServer } from './lib/socket.js';

const app = createApp();
const server = createServer(app);
initSocketServer(server);

server.listen(env.PORT, () => {
  console.log(`[server] DevConnect API & Socket.io listening on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[server] Received ${signal}, shutting down gracefully...`);
  await closeSocketServer();
  if (server.listening) {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
