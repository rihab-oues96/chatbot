import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { AppError } from './errorHandler';
import { HTTP_STATUS } from '../config/constants';

const uploadDir = path.join(process.cwd(), 'uploads', 'messages');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const safeBaseName = path
      .basename(file.originalname, extension)
      .replace(/[^a-zA-Z0-9-_]/g, '_')
      .slice(0, 60);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${safeBaseName || 'attachment'}-${uniqueSuffix}${extension}`);
  },
});

const allowedMimeTypes = new Set(['application/pdf', 'text/csv']);
const allowedExtensions = new Set(['.pdf', '.csv']);

export const messageUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (allowedMimeTypes.has(file.mimetype) || allowedExtensions.has(extension)) {
      cb(null, true);
      return;
    }

    cb(new AppError(HTTP_STATUS.BAD_REQUEST, 'Only CSV and PDF files are allowed'));
  },
});
