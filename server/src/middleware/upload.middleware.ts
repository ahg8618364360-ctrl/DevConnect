import type { NextFunction, Request, Response } from 'express';
import multer, { MulterError } from 'multer';
import { AppError } from '../utils/errors.js';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function hasValidImageSignature(buffer: Buffer, mimetype: string): boolean {
  if (buffer.length < 12) {
    return false;
  }

  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimetype === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (mimetype === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}

const avatarMulter = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: AVATAR_MAX_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      callback(
        new AppError(
          400,
          'INVALID_FILE_TYPE',
          'Only JPEG, PNG, and WebP images are allowed for avatars',
        ),
      );
      return;
    }
    callback(null, true);
  },
}).single('avatar');

export function uploadAvatarMiddleware(req: Request, res: Response, next: NextFunction): void {
  avatarMulter(req, res, (err: unknown) => {
    if (err instanceof MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new AppError(400, 'FILE_TOO_LARGE', 'Avatar file size must not exceed 2 MB'));
        return;
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(new AppError(400, 'INVALID_UPLOAD_FIELD', 'Expected image file in "avatar" field'));
        return;
      }
      next(new AppError(400, 'UPLOAD_ERROR', err.message));
      return;
    }

    if (err) {
      next(err);
      return;
    }

    if (!req.file) {
      next(new AppError(400, 'FILE_REQUIRED', 'Avatar image file is required'));
      return;
    }

    if (!hasValidImageSignature(req.file.buffer, req.file.mimetype)) {
      next(
        new AppError(
          400,
          'INVALID_FILE_TYPE',
          'Uploaded file content does not match a valid JPEG, PNG, or WebP image',
        ),
      );
      return;
    }

    next();
  });
}
