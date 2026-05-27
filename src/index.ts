import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import { config } from './config.js';
import { FileDatabase } from './db/database.js';
import { registerErrorHandler } from './middleware/error_handler.js';
import { healthRoutes } from './routes/health.js';
import { filesRoutes } from './routes/files.js';
import { FileService } from './services/file_service.js';
import { LocalStorageProvider } from './services/storage/local_storage_provider.js';
import { S3StorageProvider } from './services/storage/s3_storage_provider.js';
import type { StorageProvider } from './services/storage/storage_provider.js';

async function main() {
  const app = Fastify({
    logger: true,
    bodyLimit: config.maxFileSizeBytes,
  });

  registerErrorHandler(app);

  await app.register(multipart, {
    limits: {
      files: 1,
      fileSize: config.maxFileSizeBytes,
    },
  });

  const db = new FileDatabase(config.databasePath);
  const storage = createStorageProvider();
  const fileService = new FileService(db, storage, config.retentionDays);

  app.addHook('onClose', async () => {
    db.close();
  });

  await app.register(healthRoutes, { prefix: '/api' });
  await app.register(filesRoutes, {
    prefix: '/api',
    fileService,
    appToken: config.appToken,
  });

  await app.listen({
    host: '0.0.0.0',
    port: config.port,
  });
}

function createStorageProvider(): StorageProvider {
  if (config.storageType === 's3') {
    return new S3StorageProvider();
  }

  return new LocalStorageProvider(config.uploadDir);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
