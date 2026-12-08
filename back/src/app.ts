import express, { Express, Response } from 'express';
import cors from 'cors';
import path from 'path';
import { config } from './config/env';
import { runtimeConfig } from './config/runtime';
import { logger } from './middleware/logging';
import { errorHandler } from './middleware/errorHandler';
import { vectorStoreService } from './services/vectorStoreService';
import authRoutes from './routes/auth';
import chatRoutes from './routes/chats';
import messageRoutes from './routes/messages';
import adminRoutes from './routes/admin';

const app: Express = express();

const allowedOrigins = `${config.CORS_ORIGIN},${config.ADMIN_ORIGIN}`
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const isLocalLoopbackOrigin = (origin: string) => {
  try {
    const url = new URL(origin);
    return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  } catch {
    return false;
  }
};

const corsOptions = {
  origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => {
    if (!origin || allowedOrigins.includes(origin) || isLocalLoopbackOrigin(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
};

// Middleware
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json());
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
app.use(logger);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (_req, res: Response) => {
  res.json({
    status: 'OK',
    timestamp: new Date(),
    data: {
      port: runtimeConfig.getBoundPort() ?? Number(config.PORT),
    },
  });
});

app.get('/api/health/vector', (_req, res: Response) => {
  res.json({
    status: 'OK',
    timestamp: new Date(),
    data: {
      port: runtimeConfig.getBoundPort() ?? Number(config.PORT),
      vector: vectorStoreService.getStatus(),
    },
  });
});

// Error handling
app.use(errorHandler);

export default app;
