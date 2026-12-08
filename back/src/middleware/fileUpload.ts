import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { AppError } from './errorHandler';
import { HTTP_STATUS } from '../config/constants';
import { isAllowedAttachment, isAllowedKnowledgeFile } from '../config/attachments';

const uploadDir = path.join(process.cwd(), 'uploads', 'messages');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Kept outside `uploads/`, which is served publicly as static files.
export const KNOWLEDGE_DIR = path.join(process.cwd(), 'storage', 'knowledge');
const knowledgeDir = KNOWLEDGE_DIR;

if (!fs.existsSync(knowledgeDir)) {
  fs.mkdirSync(knowledgeDir, { recursive: true });
}

const createStorage = (destination: string) => multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, destination);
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

const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (isAllowedAttachment(file.mimetype, file.originalname)) {
    cb(null, true);
    return;
  }

  cb(new AppError(HTTP_STATUS.BAD_REQUEST, 'Only CSV, PDF, PNG, JPG, JPEG, and WebP files are allowed'));
};

export const messageUpload = multer({
  storage: createStorage(uploadDir),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter,
});

export const KNOWLEDGE_UPLOAD_MAX_FILES = 10;

export const knowledgeUpload = multer({
  storage: createStorage(knowledgeDir),
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: KNOWLEDGE_UPLOAD_MAX_FILES,
  },
  fileFilter: (_req, file, cb) => {
    if (isAllowedKnowledgeFile(file.mimetype, file.originalname)) {
      cb(null, true);
      return;
    }

    cb(new AppError(HTTP_STATUS.BAD_REQUEST, 'Only PDF, CSV, TXT, MD, DOCX, XLSX, PNG, JPG, JPEG, and WebP files are allowed'));
  },
});
