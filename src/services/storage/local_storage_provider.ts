import path from 'node:path';
import { createHash } from 'node:crypto';
import fs from 'fs-extra';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { SaveInput, StorageProvider, StoredFile } from './storage_provider.js';

export class LocalStorageProvider implements StorageProvider {
  constructor(private readonly uploadDir: string) {}

  async save(input: SaveInput): Promise<StoredFile> {
    await fs.ensureDir(this.uploadDir);

    const filePath = this.pathFor(input.storageKey);
    const hash = createHash('sha256');
    let size = 0;

    input.stream.on('data', (chunk: Buffer) => {
      size += chunk.length;
      hash.update(chunk);
    });

    await pipeline(input.stream, fs.createWriteStream(filePath));

    return {
      storageKey: input.storageKey,
      size,
      sha256: hash.digest('hex'),
    };
  }

  async getStream(storageKey: string): Promise<Readable> {
    const filePath = this.pathFor(storageKey);
    return fs.createReadStream(filePath);
  }

  async delete(storageKey: string): Promise<void> {
    const filePath = this.pathFor(storageKey);
    await fs.remove(filePath);
  }

  async exists(storageKey: string): Promise<boolean> {
    return fs.pathExists(this.pathFor(storageKey));
  }

  private pathFor(storageKey: string) {
    if (path.basename(storageKey) !== storageKey) {
      throw new Error('Invalid storage key');
    }

    return path.join(this.uploadDir, storageKey);
  }
}
