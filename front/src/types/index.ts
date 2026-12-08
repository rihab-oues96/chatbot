export interface User {
  id: string;
  email: string;
  username: string;
  role?: 'user' | 'admin';
  profileImage?: string;
}

export type KnowledgeFileStatus = 'queued' | 'processing' | 'indexed' | 'failed';

export interface KnowledgeFile {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  status: KnowledgeFileStatus;
  chunkCount: number;
  errorMessage?: string;
  enabled: boolean;
  category: string;
  sourceType: 'file' | 'url' | 'text';
  sourceUrl?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminUser {
  id: string;
  email: string;
  username: string;
  role: 'user' | 'admin';
  status: 'active' | 'blocked';
  lastActiveAt?: string;
  createdAt: string;
  chatCount: number;
  messageCount: number;
}

export interface AdminChat {
  id: string;
  title: string;
  userId: string;
  userEmail: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTranscriptMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName?: string;
  feedback?: MessageFeedback;
  sources: MessageSource[];
  meta?: { chunkCount?: number; responseTimeMs?: number; failed?: boolean; noContext?: boolean };
  createdAt: string;
}

export interface AdminTranscript {
  chat: Omit<AdminChat, 'messageCount'>;
  messages: AdminTranscriptMessage[];
}

export interface AdminQuestion {
  id: string;
  chatId: string;
  userEmail: string;
  question: string;
  answer: string;
  feedback?: MessageFeedback;
  chunkCount: number;
  sources: MessageSource[];
  createdAt: string;
}

export interface RetrievalMatch {
  text: string;
  score: number;
  fileId: string;
  fileName: string;
  chunkIndex: number;
  scope: 'knowledge' | 'chat';
}

export interface AnalyticsDay {
  date: string;
  messages: number;
  activeUsers: number;
  newUsers: number;
  newChats: number;
  tokens: number;
  errors: number;
  avgResponseMs: number;
}

export interface Analytics {
  days: number;
  totals: { users: number; blockedUsers: number; chats: number; messages: number; knowledgeFiles: number };
  period: {
    messages: number;
    activeUsers: number;
    newUsers: number;
    answers: number;
    avgResponseMs: number;
    errorRate: number;
    noContextRate: number;
    promptTokens: number;
    completionTokens: number;
    feedbackUp: number;
    feedbackDown: number;
  };
  series: AnalyticsDay[];
  topQuestions: Array<{ question: string; count: number }>;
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

export interface SystemHealth {
  database: { connected: boolean };
  ai: { provider: string; chatModel: string; embeddingModel: string };
  vector: {
    configured: boolean;
    enabled: boolean;
    disabledReason: string | null;
    index: string;
    lastValidation: { at: string | null; success: boolean; error: string | null };
  };
  knowledge: { queued: number; processing: number; indexed: number; failed: number };
}

export interface AuditEntry {
  id: string;
  actorEmail: string;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: string;
  createdAt: string;
}

export type MessageFeedback = 'up' | 'down';

export interface MessageSource {
  fileId: string;
  fileName: string;
  scope: 'knowledge' | 'chat';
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

export interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
}

export interface ChatState {
  chats: Chat[];
  currentChat: Chat | null;
  loading: boolean;
  error: string | null;
}

export interface MessageState {
  messages: Message[];
  loading: boolean;
  error: string | null;
}
