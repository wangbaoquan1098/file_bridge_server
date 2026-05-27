import type { Readable } from 'node:stream';

export interface SaveInput {
  stream: Readable;
  storageKey: string;
}

export interface StoredFile {
  storageKey: string;
  size: number;
  sha256: string;
}

export interface StorageProvider {
  save(input: SaveInput): Promise<StoredFile>;
  getStream(storageKey: string): Promise<Readable>;
  delete(storageKey: string): Promise<void>;
  exists(storageKey: string): Promise<boolean>;
}
