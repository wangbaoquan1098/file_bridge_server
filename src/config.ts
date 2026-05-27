import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const emptyToUndefined = (value: unknown) => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
};

const envSchema = z.object({
  APP_TOKEN: z.string().min(1).default('change-me'),
  PORT: z.coerce.number().int().positive().default(8787),
  DATA_DIR: z.string().min(1).default('./data'),
  UPLOAD_DIR: z.string().min(1).optional(),
  DATABASE_PATH: z.string().min(1).optional(),
  MAX_FILE_SIZE_MB: z.coerce.number().positive().default(500),
  RETENTION_DAYS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().optional(),
  ),
  STORAGE_TYPE: z.enum(['local', 's3']).default('local'),
  S3_ENDPOINT: z.preprocess(emptyToUndefined, z.string().optional()),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.preprocess(emptyToUndefined, z.string().optional()),
  S3_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  S3_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
});

const parsedEnv = envSchema.parse(process.env);
const dataDir = path.resolve(parsedEnv.DATA_DIR);

export const config = {
  appToken: parsedEnv.APP_TOKEN,
  port: parsedEnv.PORT,
  dataDir,
  uploadDir: path.resolve(parsedEnv.UPLOAD_DIR ?? path.join(dataDir, 'uploads')),
  databasePath: path.resolve(
    parsedEnv.DATABASE_PATH ?? path.join(dataDir, 'filebridge.sqlite'),
  ),
  maxFileSizeMb: parsedEnv.MAX_FILE_SIZE_MB,
  maxFileSizeBytes: parsedEnv.MAX_FILE_SIZE_MB * 1024 * 1024,
  retentionDays: parsedEnv.RETENTION_DAYS,
  storageType: parsedEnv.STORAGE_TYPE,
  s3: {
    endpoint: parsedEnv.S3_ENDPOINT,
    region: parsedEnv.S3_REGION,
    bucket: parsedEnv.S3_BUCKET,
    accessKeyId: parsedEnv.S3_ACCESS_KEY_ID,
    secretAccessKey: parsedEnv.S3_SECRET_ACCESS_KEY,
    forcePathStyle: parsedEnv.S3_FORCE_PATH_STYLE,
  },
};

export type AppConfig = typeof config;
