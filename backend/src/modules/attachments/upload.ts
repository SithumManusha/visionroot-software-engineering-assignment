import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import type { Request, Response } from 'express';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';

export const UPLOAD_ROOT = path.resolve(env.UPLOAD_DIR);
fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

// Only simple, safe document/image types. Extension is decided by us, not by the user's file name.
export const ALLOWED_TYPES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_ROOT,
    // Random file name: users can't overwrite files or use "../" tricks.
    filename: (_req, file, cb) => cb(null, randomUUID() + ALLOWED_TYPES[file.mimetype]),
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TYPES[file.mimetype]) cb(null, true);
    else cb(AppError.badRequest('Only PNG, JPG, WEBP, PDF and TXT files are allowed'));
  },
}).single('file');

/** Runs multer as a promise so the controller can check permissions BEFORE accepting a file. */
export function receiveFile(req: Request, res: Response): Promise<Express.Multer.File> {
  return new Promise((resolve, reject) => {
    upload(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return reject(new AppError(413, 'FILE_TOO_LARGE', `File must be at most ${env.MAX_UPLOAD_MB} MB`));
        }
        return reject(AppError.badRequest(err.message));
      }
      if (err) return reject(err);
      if (!req.file) return reject(AppError.validation([{ field: 'file', message: 'A file is required' }]));
      resolve(req.file);
    });
  });
}

export const storedPath = (storedName: string) => path.join(UPLOAD_ROOT, path.basename(storedName));

export function removeStoredFile(storedName: string) {
  fs.promises.unlink(storedPath(storedName)).catch(() => undefined);
}
