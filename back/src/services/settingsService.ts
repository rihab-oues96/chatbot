import { settingModel } from '../models/Setting';
import { config } from '../config/env';
import { AppSettings } from '../types';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS } from '../config/constants';

export const DEFAULT_SYSTEM_PROMPT = `You are a helpful assistant.
Use ONLY the context below to answer.
If the answer is not in the context, politely apologize and explain that you cannot find that information in the provided context.
If the context is empty, say so.`;

export const DEFAULT_SETTINGS: AppSettings = {
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  // Empty means: let the model reply even when retrieval finds nothing.
  fallbackMessage: '',
  // Empty means: use the model configured in the environment.
  chatModel: '',
  temperature: 0,
  topK: config.VECTOR_TOP_K,
  chunkSize: 1200,
  chunkOverlap: 200,
  // 0 means unlimited.
  dailyMessageLimit: 0,
  dailyUploadLimit: 0,
};

const CACHE_TTL_MS = 30_000;
let cached: { value: AppSettings; at: number } | null = null;

const withDefaults = (stored: Partial<AppSettings>): AppSettings => {
  const merged = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as Array<keyof AppSettings>) {
    const value = stored[key];
    if (value !== undefined && value !== null) {
      (merged as Record<string, unknown>)[key] = value;
    }
  }
  return merged;
};

const toNumber = (value: unknown, label: string, min: number, max: number, integer = true): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max || (integer && !Number.isInteger(parsed))) {
    throw new AppError(HTTP_STATUS.BAD_REQUEST, `${label} must be ${integer ? 'a whole number' : 'a number'} between ${min} and ${max}`);
  }
  return parsed;
};

export const settingsService = {
  get: async (): Promise<AppSettings> => {
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      return cached.value;
    }

    try {
      const value = withDefaults(await settingModel.get());
      cached = { value, at: Date.now() };
      return value;
    } catch (error) {
      console.error('[Settings] Could not load settings, using defaults:', error instanceof Error ? error.message : error);
      return cached?.value ?? DEFAULT_SETTINGS;
    }
  },

  update: async (patch: Record<string, unknown>): Promise<AppSettings> => {
    const current = withDefaults(await settingModel.get());
    const next: AppSettings = { ...current };

    if (patch.systemPrompt !== undefined) {
      const prompt = String(patch.systemPrompt).trim();
      if (!prompt || prompt.length > 8000) {
        throw new AppError(HTTP_STATUS.BAD_REQUEST, 'System prompt is required and must be at most 8000 characters');
      }
      next.systemPrompt = prompt;
    }
    if (patch.fallbackMessage !== undefined) {
      next.fallbackMessage = String(patch.fallbackMessage).trim().slice(0, 2000);
    }
    if (patch.chatModel !== undefined) {
      next.chatModel = String(patch.chatModel).trim().slice(0, 120);
    }
    if (patch.temperature !== undefined) {
      next.temperature = toNumber(patch.temperature, 'Temperature', 0, 2, false);
    }
    if (patch.topK !== undefined) {
      next.topK = toNumber(patch.topK, 'Top K', 1, 20);
    }
    if (patch.chunkSize !== undefined) {
      next.chunkSize = toNumber(patch.chunkSize, 'Chunk size', 200, 8000);
    }
    if (patch.chunkOverlap !== undefined) {
      next.chunkOverlap = toNumber(patch.chunkOverlap, 'Chunk overlap', 0, 4000);
    }
    if (patch.dailyMessageLimit !== undefined) {
      next.dailyMessageLimit = toNumber(patch.dailyMessageLimit, 'Daily message limit', 0, 100000);
    }
    if (patch.dailyUploadLimit !== undefined) {
      next.dailyUploadLimit = toNumber(patch.dailyUploadLimit, 'Daily upload limit', 0, 100000);
    }

    if (next.chunkOverlap >= next.chunkSize) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'Chunk overlap must be smaller than chunk size');
    }

    await settingModel.save(next);
    cached = { value: next, at: Date.now() };
    return next;
  },
};
