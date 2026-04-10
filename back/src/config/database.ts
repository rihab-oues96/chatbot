import mongoose from 'mongoose';
import { config } from './env';

let isConnected = false;

const LOCAL_DATABASE_URL = 'mongodb://127.0.0.1:27017/chatbot';
const MAX_CONNECT_ATTEMPTS = 3;

const pause = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const logConnectionFailure = (url: string, attempt: number, error: unknown): void => {
  const prefix = `[DB] Attempt ${attempt}/${MAX_CONNECT_ATTEMPTS} failed for ${url}`;

  if (error instanceof Error) {
    console.error(prefix);
    console.error(`[DB] ${error.name}: ${error.message}`);
    return;
  }

  console.error(prefix, error);
};

const connectWithRetries = async (url: string): Promise<void> => {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_CONNECT_ATTEMPTS; attempt += 1) {
    try {
      await mongoose.connect(url, {
        // Prefer IPv4 to avoid DNS/IPv6 issues commonly seen in local Atlas setups.
        family: 4,
        serverSelectionTimeoutMS: 10_000,
      });

      return;
    } catch (error) {
      lastError = error;
      logConnectionFailure(url, attempt, error);

      if (attempt < MAX_CONNECT_ATTEMPTS) {
        await pause(1_500 * attempt);
      }
    }
  }

  throw lastError;
};

export const connectDatabase = async (): Promise<void> => {
  if (isConnected) {
    return;
  }

  try {
    await connectWithRetries(config.DATABASE_URL);
    isConnected = true;
    console.log('✅ Connected to MongoDB');
  } catch (primaryError) {
    const shouldTryLocalFallback =
      config.NODE_ENV === 'development' &&
      !config.DATABASE_URL.startsWith('mongodb://127.0.0.1') &&
      !config.DATABASE_URL.startsWith('mongodb://localhost');

    if (!shouldTryLocalFallback) {
      throw primaryError;
    }

    console.warn(
      '[DB] Primary database is unreachable in development. Trying local fallback at mongodb://127.0.0.1:27017/chatbot'
    );

    await connectWithRetries(LOCAL_DATABASE_URL);
    isConnected = true;
    console.log('✅ Connected to local MongoDB fallback');
  }
};
