import { createContext } from 'react';
import type { User } from '../types';

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  signup: (email: string, username: string, password: string) => Promise<{ user: User; token: string }>;
  login: (email: string, password: string) => Promise<{ user: User; token: string }>;
  logout: () => void;
  clearError: () => void;
  updateUser: (user: User | null) => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
