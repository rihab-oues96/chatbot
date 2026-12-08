import fs from 'fs/promises';
import path from 'path';
import { ingestedFileModel } from '../models/IngestedFile';
import { ingestionService } from './ingestionService';
import { vectorStoreService } from './vectorStoreService';
import { settingsService } from './settingsService';
import { webSourceService } from './webSourceService';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_MESSAGES } from '../config/constants';
import { KNOWLEDGE_BASE_NAMESPACE } from '../config/attachments';
import { KNOWLEDGE_DIR } from '../middleware/fileUpload';
import { IngestedFile } from '../types';

export interface KnowledgeUpload {
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
}

const MAX_TEXT_SOURCE_CHARS = 500_000;
const MAX_CATEGORY_LENGTH = 60;

// Files waiting for or undergoing extraction in this process. Guards against
// deleting or re-queuing a file while its vectors are still being written.
const activeFileIds = new Set<string>();

// Extraction (OCR in particular) is heavy, so files are processed one at a time.
let processingChain: Promise<void> = Promise.resolve();

// The text the system extracted is kept next to the file so admins can review it.
const extractedTextPath = (file: IngestedFile): string => `${file.storagePath}.extracted.txt`;

const normalizeCategory = (category: unknown): string | undefined => {
  if (typeof category !== 'string') {
    return undefined;
  }
  return category.replace(/\s+/g, ' ').trim().slice(0, MAX_CATEGORY_LENGTH) || undefined;
};

const processFile = async (file: IngestedFile): Promise<void> => {
  if (!vectorStoreService.isEnabled()) {
    const reason = vectorStoreService.getStatus().disabledReason || 'Vector store is disabled for this session';
    await ingestionService.markFailed(file.id, reason);
    console.warn(`[Knowledge] Skipping indexing for file ${file.id}: ${reason}`);
    return;
  }

  try {
    await ingestionService.markProcessing(file.id);

    const settings = await settingsService.get();
    const text = await vectorStoreService.extractText(file.storagePath, file.mimeType);
    await fs.writeFile(extractedTextPath(file), text, 'utf-8');

    const result = await vectorStoreService.indexDocument({
      chatId: KNOWLEDGE_BASE_NAMESPACE,
      fileId: file.id,
      userId: file.userId,
      originalName: file.originalName,
      text,
      chunkSize: settings.chunkSize,
      chunkOverlap: settings.chunkOverlap,
    });

    await ingestionService.markIndexed(file.id, {
      vectorStoreId: result.vectorStoreId,
      chunkCount: result.chunkCount,
    });
    console.log(`[Knowledge] Indexed file ${file.id} (${file.originalName}) chunkCount=${result.chunkCount}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to index uploaded file';
    await ingestionService.markFailed(file.id, message);
    console.error(`[Knowledge] Failed to index file ${file.id}: ${message}`);
  }
};

const enqueue = (file: IngestedFile): void => {
  activeFileIds.add(file.id);

  processingChain = processingChain
    .then(() => processFile(file))
    .catch((error) => {
      console.error(`[Knowledge] Unexpected error while processing file ${file.id}:`, error);
    })
    .finally(() => {
      activeFileIds.delete(file.id);
    });
};

const getKnowledgeFile = async (fileId: string, options: { allowActive?: boolean } = {}): Promise<IngestedFile> => {
  const file = await ingestedFileModel.findById(fileId).catch(() => undefined);

  if (!file || file.chatId !== KNOWLEDGE_BASE_NAMESPACE) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, ERROR_MESSAGES.FILE_NOT_FOUND);
  }

  if (!options.allowActive && activeFileIds.has(file.id)) {
    throw new AppError(HTTP_STATUS.CONFLICT, 'This file is still being processed. Try again once it has finished.');
  }

  return file;
};

const removeVectors = async (file: IngestedFile): Promise<void> => {
  await vectorStoreService.deleteByFileId({
    chatId: KNOWLEDGE_BASE_NAMESPACE,
    fileId: file.id,
    chunkCount: file.chunkCount,
  });
};

const removeStoredFiles = async (file: IngestedFile): Promise<void> => {
  await fs.rm(file.storagePath, { force: true });
  await fs.rm(extractedTextPath(file), { force: true });
};

// Saves pasted or fetched text as a .txt file so it goes through the same
// pipeline as an uploaded document.
const storeTextSource = async (name: string, text: string): Promise<{ path: string; size: number }> => {
  const safeBase = name.replace(/[^a-zA-Z0-9-_]/g, '_').slice(0, 60) || 'source';
  const filePath = path.join(KNOWLEDGE_DIR, `${safeBase}-${Date.now()}-${Math.round(Math.random() * 1e9)}.txt`);
  await fs.writeFile(filePath, text, 'utf-8');
  return { path: filePath, size: Buffer.byteLength(text, 'utf-8') };
};

export const knowledgeService = {
  listFiles: async (): Promise<IngestedFile[]> => {
    return await ingestedFileModel.findByChatId(KNOWLEDGE_BASE_NAMESPACE);
  },

  // Stores the records and returns immediately; extraction and indexing run in
  // the background and are reported through each file's status.
  uploadFiles: async (userId: string, uploads: KnowledgeUpload[], category?: unknown): Promise<IngestedFile[]> => {
    const created: IngestedFile[] = [];

    for (const upload of uploads) {
      const file = await ingestedFileModel.create({
        chatId: KNOWLEDGE_BASE_NAMESPACE,
        userId,
        originalName: upload.originalName,
        mimeType: upload.mimeType,
        size: upload.size,
        storagePath: upload.path,
        storageUrl: '',
        status: 'queued',
        category: normalizeCategory(category),
        sourceType: 'file',
      });

      created.push(file);
      enqueue(file);
    }

    return created;
  },

  addTextSource: async (userId: string, title: unknown, content: unknown, category?: unknown): Promise<IngestedFile> => {
    const name = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim().slice(0, 150) : '';
    const text = typeof content === 'string' ? content.trim() : '';

    if (!name || !text) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'A title and some text are required');
    }
    if (text.length > MAX_TEXT_SOURCE_CHARS) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, `Text must be at most ${MAX_TEXT_SOURCE_CHARS} characters`);
    }

    const stored = await storeTextSource(name, text);
    const file = await ingestedFileModel.create({
      chatId: KNOWLEDGE_BASE_NAMESPACE,
      userId,
      originalName: name,
      mimeType: 'text/plain',
      size: stored.size,
      storagePath: stored.path,
      storageUrl: '',
      status: 'queued',
      category: normalizeCategory(category),
      sourceType: 'text',
    });

    enqueue(file);
    return file;
  },

  addUrlSource: async (userId: string, url: unknown, category?: unknown): Promise<IngestedFile> => {
    if (typeof url !== 'string' || !url.trim()) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'A URL is required');
    }

    const page = await webSourceService.fetchPage(url);
    const stored = await storeTextSource(page.title || new URL(page.url).hostname, page.text);
    const file = await ingestedFileModel.create({
      chatId: KNOWLEDGE_BASE_NAMESPACE,
      userId,
      originalName: (page.title || page.url).slice(0, 150),
      mimeType: 'text/plain',
      size: stored.size,
      storagePath: stored.path,
      storageUrl: '',
      status: 'queued',
      category: normalizeCategory(category),
      sourceType: 'url',
      sourceUrl: page.url,
    });

    enqueue(file);
    return file;
  },

  // Enabling or disabling takes effect at query time, so it is allowed even
  // while the file is being processed.
  updateFile: async (fileId: string, patch: { enabled?: unknown; category?: unknown }): Promise<IngestedFile> => {
    const file = await getKnowledgeFile(fileId, { allowActive: true });
    const updates: Partial<IngestedFile> = {};

    if (patch.enabled !== undefined) {
      if (typeof patch.enabled !== 'boolean') {
        throw new AppError(HTTP_STATUS.BAD_REQUEST, 'enabled must be true or false');
      }
      updates.enabled = patch.enabled;
    }
    if (patch.category !== undefined) {
      updates.category = normalizeCategory(patch.category) ?? '';
    }

    return (await ingestedFileModel.update(file.id, updates)) ?? file;
  },

  // Swaps in a new version of a document: the old vectors and stored file are
  // removed first, so no stale chunks are left behind.
  replaceFile: async (fileId: string, upload: KnowledgeUpload): Promise<IngestedFile> => {
    let file: IngestedFile;
    try {
      file = await getKnowledgeFile(fileId);
    } catch (error) {
      await fs.rm(upload.path, { force: true });
      throw error;
    }

    await removeVectors(file);
    await removeStoredFiles(file);

    const updated = await ingestedFileModel.update(file.id, {
      originalName: upload.originalName,
      mimeType: upload.mimeType,
      size: upload.size,
      storagePath: upload.path,
      sourceType: 'file',
      sourceUrl: '',
      status: 'queued',
      chunkCount: 0,
      errorMessage: '',
      version: file.version + 1,
    });

    const queued = updated ?? file;
    enqueue(queued);
    return queued;
  },

  getExtractedText: async (fileId: string, maxChars = 100_000): Promise<{ text: string; totalChars: number; truncated: boolean } | null> => {
    const file = await getKnowledgeFile(fileId, { allowActive: true });

    try {
      const text = await fs.readFile(extractedTextPath(file), 'utf-8');
      return { text: text.slice(0, maxChars), totalChars: text.length, truncated: text.length > maxChars };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  },

  reprocessFile: async (fileId: string): Promise<IngestedFile> => {
    const file = await getKnowledgeFile(fileId);

    await removeVectors(file);

    const queued = (await ingestedFileModel.update(file.id, { status: 'queued', chunkCount: 0, errorMessage: '' })) ?? file;
    enqueue(queued);
    return queued;
  },

  deleteFile: async (fileId: string): Promise<IngestedFile> => {
    const file = await getKnowledgeFile(fileId);

    await removeVectors(file);
    await removeStoredFiles(file);
    await ingestedFileModel.deleteOne(file.id);
    return file;
  },

  // Background work does not survive a restart, so anything left mid-flight is
  // marked failed and can be retried from the backoffice.
  recoverInterrupted: async (): Promise<void> => {
    const count = await ingestedFileModel.failPending(
      KNOWLEDGE_BASE_NAMESPACE,
      'Processing was interrupted by a server restart. Retry to index this file.'
    );

    if (count > 0) {
      console.warn(`[Knowledge] Marked ${count} interrupted file(s) as failed.`);
    }
  },
};
