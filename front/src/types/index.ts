export interface User {
  id: string;
  email: string;
  username: string;
  profileImage?: string;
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
