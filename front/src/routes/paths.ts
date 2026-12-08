export const APP_PATHS = {
  ROOT: '/',
  LOGIN: '/login',
  REGISTER : '/register',
  CHAT: '/chat/:id',
} as const;

// The admin site is served from its own origin, so its pages start at the root.
export const ADMIN_PATHS = {
  KNOWLEDGE: '/',
  QUESTIONS: '/questions',
  CONVERSATIONS: '/conversations',
} as const;
