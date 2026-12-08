import path from 'path';

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'text/csv',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
] as const;

export const ALLOWED_ATTACHMENT_EXTENSIONS = [
  '.pdf',
  '.csv',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
] as const;

export const IMAGE_ATTACHMENT_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
] as const;

export const IMAGE_ATTACHMENT_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'] as const;

export const isPdfAttachment = (mimeType: string, filePath: string): boolean => {
  const extension = path.extname(filePath).toLowerCase();
  return mimeType === 'application/pdf' || extension === '.pdf';
};

export const isImageAttachment = (mimeType: string, filePath: string): boolean => {
  const extension = path.extname(filePath).toLowerCase();
  return IMAGE_ATTACHMENT_MIME_TYPES.includes(mimeType as (typeof IMAGE_ATTACHMENT_MIME_TYPES)[number])
    || IMAGE_ATTACHMENT_EXTENSIONS.includes(extension as (typeof IMAGE_ATTACHMENT_EXTENSIONS)[number]);
};

export const isAllowedAttachment = (mimeType: string, originalName: string): boolean => {
  const extension = path.extname(originalName).toLowerCase();

  return ALLOWED_ATTACHMENT_MIME_TYPES.includes(mimeType as (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number])
    || ALLOWED_ATTACHMENT_EXTENSIONS.includes(extension as (typeof ALLOWED_ATTACHMENT_EXTENSIONS)[number]);
};

// Pinecone namespace (and IngestedFile.chatId) for files uploaded from the admin
// backoffice. Chat namespaces are Mongo ObjectIds, so this can never collide.
export const KNOWLEDGE_BASE_NAMESPACE = 'knowledge-base';

// The admin knowledge base accepts everything a chat does, plus text and Office files.
export const KNOWLEDGE_EXTRA_EXTENSIONS = ['.txt', '.md', '.docx', '.xlsx'] as const;

export const isDocxAttachment = (filePath: string): boolean =>
  path.extname(filePath).toLowerCase() === '.docx';

export const isXlsxAttachment = (filePath: string): boolean =>
  path.extname(filePath).toLowerCase() === '.xlsx';

export const isAllowedKnowledgeFile = (mimeType: string, originalName: string): boolean => {
  const extension = path.extname(originalName).toLowerCase();
  return isAllowedAttachment(mimeType, originalName)
    || KNOWLEDGE_EXTRA_EXTENSIONS.includes(extension as (typeof KNOWLEDGE_EXTRA_EXTENSIONS)[number]);
};
