export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'blocked';

export interface User {
  id: string;
  email: string;
  username: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  lastActiveAt?: Date;
  profileImage?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Chat {
  id: string;
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageAttachment {
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  url: string;
}

export type IngestionStatus = 'queued' | 'processing' | 'indexed' | 'failed';
export type KnowledgeSourceType = 'file' | 'url' | 'text';

export interface IngestedFile {
  id: string;
  chatId: string;
  userId: string;
  messageId?: string;
  originalName: string;
  mimeType: string;
  size: number;
  storagePath: string;
  storageUrl: string;
  status: IngestionStatus;
  vectorStoreId?: string;
  chunkCount?: number;
  errorMessage?: string;
  // Knowledge base only.
  enabled: boolean;
  category?: string;
  sourceType: KnowledgeSourceType;
  sourceUrl?: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export type MessageFeedback = 'up' | 'down';

export interface MessageSource {
  fileId: string;
  fileName: string;
  scope: 'knowledge' | 'chat';
}

// Per-answer diagnostics, only exposed through the admin API.
export interface MessageMeta {
  question?: string;
  chunkCount?: number;
  topScore?: number;
  responseTimeMs?: number;
  promptTokens?: number;
  completionTokens?: number;
  failed?: boolean;
  noContext?: boolean;
  reviewed?: boolean;
}

export interface Message {
  id: string;
  chatId: string;
  userId: string;
  content: string;
  role: 'user' | 'assistant';
  attachment?: MessageAttachment;
  feedback?: MessageFeedback;
  sources?: MessageSource[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AppSettings {
  systemPrompt: string;
  fallbackMessage: string;
  chatModel: string;
  temperature: number;
  topK: number;
  chunkSize: number;
  chunkOverlap: number;
  dailyMessageLimit: number;
  dailyUploadLimit: number;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: string;
  createdAt: Date;
}

export interface AuthPayload {
  email: string;
  password: string;
}

// 'admin' tokens are only issued by the admin login and are the only ones the
// admin API accepts; everything else is a 'user' token.
export type TokenScope = 'user' | 'admin';

export interface TokenPayload {
  id: string;
  email: string;
  scope?: TokenScope;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}
