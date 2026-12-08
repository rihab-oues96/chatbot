import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// One codebase, two sites:
//   npm run dev        -> user site   http://localhost:5173
//   npm run dev:admin  -> admin site  http://admin.localhost:5174
// The target is fixed at build time: the user site registers no admin routes
// and the admin site registers no chat or sign-up routes. The API is what
// actually enforces admin access (see requireAdmin in the backend).
// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const isAdmin = mode === 'admin';

  return {
    plugins: [react(), tailwindcss()],
    define: {
      'import.meta.env.VITE_APP_TARGET': JSON.stringify(isAdmin ? 'admin' : 'user'),
    },
    server: {
      port: isAdmin ? 5174 : 5173,
      strictPort: true,
    },
    preview: {
      port: isAdmin ? 5174 : 5173,
      strictPort: true,
    },
    build: {
      outDir: isAdmin ? 'dist-admin' : 'dist',
    },
  };
});
