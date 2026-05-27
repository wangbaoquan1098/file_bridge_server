import type { FastifyPluginAsync } from 'fastify';
import path from 'node:path';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { ApiError } from '../middleware/error_handler.js';
import type { FileService } from '../services/file_service.js';

interface FilesRouteOptions {
  fileService: FileService;
  appToken: string;
}

const idParamsSchema = z.object({
  id: z.string().uuid(),
});

export const filesRoutes: FastifyPluginAsync<FilesRouteOptions> = async (
  app,
  options,
) => {
  app.addHook('preHandler', authenticate(options.appToken));

  app.post('/files', async (request) => {
    const uploadedFile = await request.file();
    if (!uploadedFile) {
      throw new ApiError(400, 'missing_file', 'Missing file');
    }

    const sourceDevice = multipartFieldValue(uploadedFile.fields.sourceDevice);

    return options.fileService.createFile({
      stream: uploadedFile.file,
      originalName: uploadedFile.filename,
      mimeType: uploadedFile.mimetype,
      sourceDevice,
    });
  });

  app.get('/files', async () => ({
    items: options.fileService.listFiles(),
  }));

  app.get('/files/:id/download', async (request, reply) => {
    const params = idParamsSchema.parse(request.params);
    const { file, stream } = await options.fileService.openDownload(params.id);

    reply.header('Content-Type', file.mime_type ?? 'application/octet-stream');
    reply.header('Content-Length', file.size);
    reply.header('Content-Disposition', contentDisposition(file.original_name));

    reply.raw.on('finish', () => {
      options.fileService.recordDownload(file.id);
    });

    return reply.send(stream);
  });

  app.delete('/files/:id', async (request, reply) => {
    const params = idParamsSchema.parse(request.params);
    await options.fileService.deleteFile(params.id);
    reply.status(204).send();
  });

  app.post('/files/cleanup', async () => ({
    deleted: await options.fileService.cleanupExpired(),
  }));
};

function multipartFieldValue(field: unknown): string | null {
  if (!field || typeof field !== 'object' || !('value' in field)) {
    return null;
  }

  const value = (field as { value?: unknown }).value;
  return typeof value === 'string' ? value : null;
}

function contentDisposition(fileName: string) {
  const fallback = asciiFallbackFileName(fileName);
  const encoded = encodeRFC5987Value(fileName);
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

function asciiFallbackFileName(fileName: string) {
  const extension = safeAsciiExtension(fileName);
  const nameWithoutExtension = path.basename(fileName, path.extname(fileName));
  const asciiBase = nameWithoutExtension
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '_')
    .replace(/["\\/:*?<>|;]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/_+/g, '_')
    .trim()
    .slice(0, 80);

  const safeBase = /[A-Za-z0-9]/.test(asciiBase) ? asciiBase : 'download';
  return `${safeBase}${extension}`;
}

function safeAsciiExtension(fileName: string) {
  const extension = path.extname(fileName)
    .normalize('NFKD')
    .replace(/[^.A-Za-z0-9_-]/g, '');

  return extension.length <= 32 ? extension : '';
}

function encodeRFC5987Value(value: string) {
  return encodeURIComponent(value).replace(/['()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}
