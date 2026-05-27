import type { Readable } from 'node:stream';
import type { SaveInput, StorageProvider, StoredFile } from './storage_provider.js';

export class S3StorageProvider implements StorageProvider {
  async save(_input: SaveInput): Promise<StoredFile> {
    throw new Error('S3-compatible storage is not implemented in this MVP');
  }

  async getStream(_storageKey: string): Promise<Readable> {
    throw new Error('S3-compatible storage is not implemented in this MVP');
  }

  async delete(_storageKey: string): Promise<void> {
    throw new Error('S3-compatible storage is not implemented in this MVP');
  }

  async exists(_storageKey: string): Promise<boolean> {
    throw new Error('S3-compatible storage is not implemented in this MVP');
  }
}
