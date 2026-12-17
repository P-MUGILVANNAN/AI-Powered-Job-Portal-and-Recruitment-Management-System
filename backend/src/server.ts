import http from 'http';
import { env } from './config/env';
import { connectDatabase } from './config/database';
import { logger } from './config/logger';
import { createApp } from './app';
import { initializeSocket } from './services/socketService';

async function startServer() {
  await connectDatabase();
  const app = createApp();
  const server = http.createServer(app);
  initializeSocket(server);

  server.listen(env.PORT, () => {
    logger.info(`Backend server running on http://localhost:${env.PORT}`);
    logger.info(`Swagger API Docs available at http://localhost:${env.PORT}/api-docs`);
  });
}

startServer().catch((err) => {
  logger.error('Failed to start backend server', err);
  process.exit(1);
});
