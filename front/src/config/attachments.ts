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

export const ATTACHMENT_ACCEPT_ATTRIBUTE = [
  '.csv',
  'application/pdf',
  'text/csv',
  '.pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
].join(',');

export const isAllowedAttachmentFile = (file: File): boolean => {
  const lowerName = file.name.toLowerCase();
  const hasAllowedType = ALLOWED_ATTACHMENT_MIME_TYPES.includes(file.type as (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number]);
  const hasAllowedExtension = ALLOWED_ATTACHMENT_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

  return hasAllowedType || hasAllowedExtension;
};

// The admin knowledge base also accepts text and Office documents.
const KNOWLEDGE_EXTRA_EXTENSIONS = ['.txt', '.md', '.docx', '.xlsx'] as const;

export const KNOWLEDGE_ACCEPT_ATTRIBUTE = [ATTACHMENT_ACCEPT_ATTRIBUTE, ...KNOWLEDGE_EXTRA_EXTENSIONS].join(',');

export const isAllowedKnowledgeFile = (file: File): boolean => {
  const lowerName = file.name.toLowerCase();
  return isAllowedAttachmentFile(file) || KNOWLEDGE_EXTRA_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
};
