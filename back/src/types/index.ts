export interface User {
  id: string;
  email: string;
  username: string;
  password: string;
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

export interface IngestedFile {
  id: string;
  chatId: string;
  userId: string;
  messageId: string;
  originalName: string;
  mimeType: string;
  size: number;
  storagePath: string;
  storageUrl: string;
  status: IngestionStatus;
  vectorStoreId?: string;
  chunkCount?: number;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  chatId: string;
  userId: string;
  content: string;
  role: 'user' | 'assistant';
  attachment?: MessageAttachment;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthPayload {
  email: string;
  password: string;
}

export interface TokenPayload {
  id: string;
  email: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}
