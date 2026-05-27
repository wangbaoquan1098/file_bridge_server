import path from 'node:path';
import type { Readable } from 'node:stream';
import { v4 as uuidv4 } from 'uuid';
import type { FileDatabase, FileRecord } from '../db/database.js';
import { ApiError } from '../middleware/error_handler.js';
import type { StorageProvider } from './storage/storage_provider.js';

export interface FileItemDto {
  id: string;
  originalName: string;
  size: number;
  mimeType: string | null;
  sourceDevice: string | null;
  createdAt: string;
  downloadedCount: number;
}

export interface UploadFileInput {
  stream: Readable;
  originalName: string;
  mimeType: string | null;
  sourceDevice?: string | null;
}

export interface OpenDownloadResult {
  file: FileRecord;
  stream: Readable;
}

export class FileService {
  constructor(
    private readonly db: FileDatabase,
    private readonly storage: StorageProvider,
    private readonly retentionDays?: number,
  ) {}

  async createFile(input: UploadFileInput): Promise<FileItemDto> {
    const id = uuidv4();
    const originalName = sanitizeOriginalName(input.originalName);
    const storedName = `${id}${safeExtension(originalName)}`;
    const createdAt = new Date().toISOString();
    const expiresAt = this.retentionDays
      ? new Date(Date.now() + this.retentionDays * 24 * 60 * 60 * 1000).toISOString()
      : null;

    const saved = await this.storage.save({
      stream: input.stream,
      storageKey: storedName,
    });

    try {
      this.db.insertFile({
        id,
        original_name: originalName,
        stored_name: storedName,
        mime_type: input.mimeType,
        size: saved.size,
        sha256: saved.sha256,
        source_device: cleanOptionalString(input.sourceDevice),
        storage_key: saved.storageKey,
        created_at: createdAt,
        expires_at: expiresAt,
      });
    } catch (error) {
      await this.storage.delete(storedName).catch(() => undefined);
      throw error;
    }

    const file = this.db.getFile(id);
    if (!file) {
      throw new ApiError(500, 'internal_error', 'Failed to save file metadata');
    }

    return toFileItemDto(file);
  }

  listFiles(): FileItemDto[] {
    return this.db.listFiles().map(toFileItemDto);
  }

  async openDownload(id: string): Promise<OpenDownloadResult> {
    const file = this.db.getFile(id);
    if (!file) {
      throw new ApiError(404, 'not_found', 'File not found');
    }

    if (!(await this.storage.exists(file.storage_key))) {
      throw new ApiError(404, 'not_found', 'Stored file not found');
    }

    return {
      file,
      stream: await this.storage.getStream(file.storage_key),
    };
  }

  recordDownload(id: string) {
    this.db.incrementDownloadedCount(id);
  }

  async deleteFile(id: string): Promise<void> {
    const file = this.db.getFile(id);
    if (!file) {
      throw new ApiError(404, 'not_found', 'File not found');
    }

    await this.storage.delete(file.storage_key);
    this.db.deleteFile(id);
  }

  async cleanupExpired(): Promise<number> {
    const expiredFiles = this.db.getExpiredFiles(new Date().toISOString());
    let deleted = 0;

    for (const file of expiredFiles) {
      await this.storage.delete(file.storage_key).catch(() => undefined);
      this.db.deleteFile(file.id);
      deleted += 1;
    }

    return deleted;
  }
}

export function toFileItemDto(file: FileRecord): FileItemDto {
  return {
    id: file.id,
    originalName: file.original_name,
    size: file.size,
    mimeType: file.mime_type,
    sourceDevice: file.source_device,
    createdAt: file.created_at,
    downloadedCount: file.downloaded_count,
  };
}

function sanitizeOriginalName(originalName: string) {
  const normalized = originalName.replace(/\\/g, '/');
  const basename = path.basename(normalized).trim();
  return basename.length > 0 ? basename : 'file';
}

function safeExtension(fileName: string) {
  const extension = path.extname(fileName).toLowerCase();
  if (!extension || extension.length > 32) {
    return '';
  }

  return /^[.a-z0-9_-]+$/.test(extension) ? extension : '';
}

function cleanOptionalString(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
