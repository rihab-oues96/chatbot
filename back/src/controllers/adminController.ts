import { Request, Response } from 'express';
import { knowledgeService } from '../services/knowledgeService';
import { adminService } from '../services/adminService';
import { auditService } from '../services/auditService';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { HTTP_STATUS } from '../config/constants';
import { IngestedFile } from '../types';

// Server-side storage paths stay out of API responses.
const toKnowledgeFileResponse = (file: IngestedFile) => ({
  id: file.id,
  originalName: file.originalName,
  mimeType: file.mimeType,
  size: file.size,
  status: file.status,
  chunkCount: file.chunkCount ?? 0,
  errorMessage: file.status === 'failed' ? file.errorMessage : undefined,
  enabled: file.enabled,
  category: file.category ?? '',
  sourceType: file.sourceType,
  sourceUrl: file.sourceUrl,
  version: file.version,
  createdAt: file.createdAt,
  updatedAt: file.updatedAt,
});

// Multer decodes multipart filenames as latin1, which garbles non-ASCII names
// (accents, Arabic). Re-decode as UTF-8, keeping the original if that is lossy.
const decodeFileName = (name: string): string => {
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('�') ? name : decoded;
};

const toUpload = (file: Express.Multer.File) => ({
  originalName: decodeFileName(file.originalname),
  mimeType: file.mimetype,
  size: file.size,
  path: file.path,
});

const getPaging = (req: Request, defaultLimit = 20) => {
  const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
  const limit = Math.min(100, Math.max(1, Math.floor(Number(req.query.limit)) || defaultLimit));
  return { page, limit };
};

const getSearch = (req: Request): string | undefined =>
  typeof req.query.search === 'string' ? req.query.search.slice(0, 100) : undefined;

const ok = (res: Response, data: unknown, status = HTTP_STATUS.OK) => {
  res.status(status).json({ success: true, data });
};

export const adminController = {
  // ---- Knowledge base ----------------------------------------------------

  listKnowledgeFiles: asyncHandler(async (_req: Request, res: Response) => {
    const files = await knowledgeService.listFiles();
    ok(res, files.map(toKnowledgeFileResponse));
  }),

  uploadKnowledgeFiles: asyncHandler(async (req: Request, res: Response) => {
    const uploadedFiles = (req.files as Express.Multer.File[] | undefined) ?? [];

    if (!uploadedFiles.length) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'At least one file is required');
    }

    const files = await knowledgeService.uploadFiles(req.userId!, uploadedFiles.map(toUpload), req.body?.category);
    await auditService.log(req, 'knowledge.upload', {
      type: 'file',
      details: files.map((file) => file.originalName).join(', '),
    });
    ok(res, files.map(toKnowledgeFileResponse), HTTP_STATUS.CREATED);
  }),

  addTextSource: asyncHandler(async (req: Request, res: Response) => {
    const { title, content, category } = req.body ?? {};
    const file = await knowledgeService.addTextSource(req.userId!, title, content, category);
    await auditService.log(req, 'knowledge.add_text', { type: 'file', id: file.id, details: file.originalName });
    ok(res, toKnowledgeFileResponse(file), HTTP_STATUS.CREATED);
  }),

  addUrlSource: asyncHandler(async (req: Request, res: Response) => {
    const { url, category } = req.body ?? {};
    const file = await knowledgeService.addUrlSource(req.userId!, url, category);
    await auditService.log(req, 'knowledge.add_url', { type: 'file', id: file.id, details: file.sourceUrl });
    ok(res, toKnowledgeFileResponse(file), HTTP_STATUS.CREATED);
  }),

  updateKnowledgeFile: asyncHandler(async (req: Request, res: Response) => {
    const { enabled, category } = req.body ?? {};
    const file = await knowledgeService.updateFile(req.params.fileId, { enabled, category });
    await auditService.log(req, 'knowledge.update', {
      type: 'file',
      id: file.id,
      details: `${file.originalName} (enabled=${file.enabled}, category=${file.category ?? '-'})`,
    });
    ok(res, toKnowledgeFileResponse(file));
  }),

  replaceKnowledgeFile: asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'A file is required');
    }

    const file = await knowledgeService.replaceFile(req.params.fileId, toUpload(req.file));
    await auditService.log(req, 'knowledge.replace', {
      type: 'file',
      id: file.id,
      details: `${file.originalName} (version ${file.version})`,
    });
    ok(res, toKnowledgeFileResponse(file));
  }),

  getKnowledgeFileText: asyncHandler(async (req: Request, res: Response) => {
    const result = await knowledgeService.getExtractedText(req.params.fileId);
    ok(res, result ?? { text: '', totalChars: 0, truncated: false, unavailable: true });
  }),

  reprocessKnowledgeFile: asyncHandler(async (req: Request, res: Response) => {
    const file = await knowledgeService.reprocessFile(req.params.fileId);
    await auditService.log(req, 'knowledge.reprocess', { type: 'file', id: file.id, details: file.originalName });
    ok(res, toKnowledgeFileResponse(file));
  }),

  deleteKnowledgeFile: asyncHandler(async (req: Request, res: Response) => {
    const file = await knowledgeService.deleteFile(req.params.fileId);
    await auditService.log(req, 'knowledge.delete', { type: 'file', id: file.id, details: file.originalName });
    ok(res, { id: file.id });
  }),

  // ---- Unanswered questions -----------------------------------------------

  listQuestions: asyncHandler(async (req: Request, res: Response) => {
    const paging = getPaging(req);
    ok(res, { ...(await adminService.listQuestions(paging)), ...paging });
  }),

  markQuestionReviewed: asyncHandler(async (req: Request, res: Response) => {
    await adminService.markQuestionReviewed(req.params.messageId);
    ok(res, { id: req.params.messageId });
  }),

  // ---- Conversations -----------------------------------------------------

  listChats: asyncHandler(async (req: Request, res: Response) => {
    const paging = getPaging(req);
    const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
    ok(res, { ...(await adminService.listChats({ search: getSearch(req), userId, ...paging })), ...paging });
  }),

  // Reading someone's conversation is always recorded in the audit log.
  getChatTranscript: asyncHandler(async (req: Request, res: Response) => {
    const transcript = await adminService.getChatTranscript(req.params.chatId);
    await auditService.log(req, 'conversation.view', {
      type: 'chat',
      id: transcript.chat.id,
      details: `${transcript.chat.userEmail}: ${transcript.chat.title}`,
    });
    ok(res, transcript);
  }),
};
