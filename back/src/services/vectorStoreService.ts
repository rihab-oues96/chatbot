import fs from 'fs/promises';
import path from 'path';
import pdf from 'pdf-parse';
import { Pinecone, RecordMetadata } from '@pinecone-database/pinecone';
import { config } from '../config/env';
import { ChatGPTAPI } from './aiService';

const aiApi = new ChatGPTAPI();

const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 200;
let sessionDisabledReason: string | null = null;
let lastValidationAt: Date | null = null;
let lastValidationError: string | null = null;
let lastValidationSuccess = false;

const hasPineconeConfig = (): boolean => Boolean(config.PINECONE_API_KEY && config.PINECONE_INDEX);

const hasOpenAIConfig = (): boolean => Boolean(config.OPENAI_API_KEY.trim());

const hasOllamaConfig = (): boolean =>
  Boolean(config.OLLAMA_BASE_URL.trim() && config.OLLAMA_CHAT_MODEL.trim() && config.OLLAMA_EMBEDDING_MODEL.trim());

const getAiProviderLabel = (): string => (config.AI_PROVIDER === 'ollama' ? 'Ollama' : 'OpenAI');

const getBaseDisabledReason = (): string | null => {
  if (!hasPineconeConfig()) {
    return 'Missing PINECONE_API_KEY or PINECONE_INDEX';
  }

  if (config.AI_PROVIDER === 'ollama') {
    if (!hasOllamaConfig()) {
      return 'OLLAMA_BASE_URL, OLLAMA_CHAT_MODEL, or OLLAMA_EMBEDDING_MODEL is missing';
    }

    return null;
  }

  if (!hasOpenAIConfig()) {
    return 'OPENAI_API_KEY is missing or invalid';
  }

  return null;
};

const formatErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }

  return String(error);
};

type PineconeRecord = {
  id: string;
  values: number[];
  metadata: RecordMetadata;
};

const normalizeText = (text: string): string => text.replace(/\s+/g, ' ').trim();

const chunkText = (text: string): string[] => {
  const normalized = normalizeText(text);
  if (!normalized) {
    return [];
  }

  const chunks: string[] = [];
  let cursor = 0;

  while (cursor < normalized.length) {
    const end = Math.min(cursor + CHUNK_SIZE, normalized.length);
    const slice = normalized.slice(cursor, end).trim();

    if (slice) {
      chunks.push(slice);
    }

    if (end >= normalized.length) {
      break;
    }

    cursor = Math.max(0, end - CHUNK_OVERLAP);
  }

  return chunks;
};

const buildSnippet = (text: string, maxChars: number): string => {
  if (text.length <= maxChars) {
    return text;
  }

  return `${text.slice(0, maxChars - 3).trimEnd()}...`;
};

const getPineconeClient = (): Pinecone | null => {
  if (!config.PINECONE_API_KEY || !config.PINECONE_INDEX) {
    return null;
  }

  return new Pinecone({ apiKey: config.PINECONE_API_KEY });
};

const getFileText = async (filePath: string, mimeType: string): Promise<string> => {
  const extension = path.extname(filePath).toLowerCase();
  const isPdf = mimeType === 'application/pdf' || extension === '.pdf';

  if (isPdf) {
    const buffer = await fs.readFile(filePath);
    const result = await pdf(buffer);
    return result.text || '';
  }

  const fileBuffer = await fs.readFile(filePath);
  return fileBuffer.toString('utf-8');
};

export const vectorStoreService = {
  isEnabled: () => !getBaseDisabledReason() && !sessionDisabledReason,

  disableForSession: (reason: string) => {
    sessionDisabledReason = reason;
  },

  getStatus: () => {
    const baseReason = getBaseDisabledReason();
    const enabled = !baseReason && !sessionDisabledReason;

    return {
      configured: !baseReason,
      enabled,
      disabledReason: baseReason || sessionDisabledReason,
      lastValidation: {
        at: lastValidationAt,
        success: lastValidationSuccess,
        error: lastValidationError,
      },
    };
  },

  validateConfiguration: async (): Promise<void> => {
    const baseReason = getBaseDisabledReason();
    if (baseReason) {
      sessionDisabledReason = baseReason;
      return;
    }

    const client = getPineconeClient();
    if (!client) {
      return;
    }

    try {
      const probeVector = await aiApi.embed('pinecone health check');
      const index = client.index(config.PINECONE_INDEX).namespace('__healthcheck__');

      // This query verifies API key, index existence, and vector dimension compatibility.
      await index.query({
        vector: probeVector,
        topK: 1,
        includeMetadata: false,
      });

      sessionDisabledReason = null;
      lastValidationSuccess = true;
      lastValidationError = null;
      lastValidationAt = new Date();
    } catch (error) {
      sessionDisabledReason = `Validation failed: ${formatErrorMessage(error)}`;
      lastValidationSuccess = false;
      lastValidationError = formatErrorMessage(error);
      lastValidationAt = new Date();
      throw error;
    }
  },

  extractText: async (filePath: string, mimeType: string): Promise<string> => {
    return await getFileText(filePath, mimeType);
  },

  indexDocument: async (params: {
    chatId: string;
    messageId: string;
    fileId: string;
    userId: string;
    originalName: string;
    text: string;
  }): Promise<{ chunkCount: number; vectorStoreId: string }> => {
    if (!vectorStoreService.isEnabled()) {
      throw new Error(`Vector store is not enabled. Set valid ${getAiProviderLabel()} and Pinecone configuration.`);
    }

    const client = getPineconeClient();
    if (!client) {
      throw new Error('Pinecone is not configured');
    }

    const chunks = chunkText(params.text);
    if (!chunks.length) {
      throw new Error('No extractable text found in uploaded file');
    }

    const namespace = params.chatId;
    const index = client.index(config.PINECONE_INDEX).namespace(namespace);

    const records: PineconeRecord[] = [];

    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i];
      const embedding = await aiApi.embed(chunk);

      records.push({
        id: `${params.fileId}-${i}`,
        values: embedding,
        metadata: {
          chatId: params.chatId,
          messageId: params.messageId,
          userId: params.userId,
          fileId: params.fileId,
          fileName: params.originalName,
          chunkIndex: i,
          text: buildSnippet(chunk, 1200),
        },
      });
    }

    await index.upsert(records);

    return {
      chunkCount: records.length,
      vectorStoreId: namespace,
    };
  },

  queryRelevantChunks: async (params: {
    chatId: string;
    query: string;
    topK?: number;
  }): Promise<string[]> => {
    if (!vectorStoreService.isEnabled()) {
      return [];
    }

    const client = getPineconeClient();
    if (!client || !params.query.trim()) {
      return [];
    }

    const embedding = await aiApi.embed(params.query);
    const index = client.index(config.PINECONE_INDEX).namespace(params.chatId);

    const response = await index.query({
      vector: embedding,
      topK: params.topK ?? config.VECTOR_TOP_K,
      includeMetadata: true,
    });

    return (response.matches || [])
      .map((match) => {
        const candidate = match.metadata?.text;
        return typeof candidate === 'string' ? candidate.trim() : '';
      })
      .filter(Boolean);
  },

  deleteByFileId: async (params: { chatId: string; fileId: string; chunkCount?: number }): Promise<void> => {
    const client = getPineconeClient();
    if (!client) {
      return;
    }

    const total = params.chunkCount ?? 0;
    if (total <= 0) {
      return;
    }

    const ids = Array.from({ length: total }, (_item, index) => `${params.fileId}-${index}`);
    const index = client.index(config.PINECONE_INDEX).namespace(params.chatId);
    await index.deleteMany(ids);
  },
};
