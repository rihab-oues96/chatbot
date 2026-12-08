import fs from "fs/promises";
import path from "path";
import os from "os";
import { spawn } from "child_process";
import pdf from "pdf-parse";
import { createWorker } from "tesseract.js";
import mammoth from "mammoth";
import ExcelJS from "exceljs";
import { Pinecone, RecordMetadata } from "@pinecone-database/pinecone";
import { config } from "../config/env";
import { ChatGPTAPI } from "./aiService";
import {
  isDocxAttachment,
  isImageAttachment,
  isPdfAttachment,
  isXlsxAttachment,
  KNOWLEDGE_BASE_NAMESPACE,
} from "../config/attachments";
import { ingestedFileModel } from "../models/IngestedFile";

const aiApi = new ChatGPTAPI();

const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 200;
let sessionDisabledReason: string | null = null;
let lastValidationAt: Date | null = null;
let lastValidationError: string | null = null;
let lastValidationSuccess = false;

const hasPineconeConfig = (): boolean =>
  Boolean(config.PINECONE_API_KEY && config.PINECONE_INDEX);

const hasOpenAIConfig = (): boolean => Boolean(config.OPENAI_API_KEY.trim());

const hasOllamaConfig = (): boolean =>
  Boolean(
    config.OLLAMA_BASE_URL.trim() &&
    config.OLLAMA_CHAT_MODEL.trim() &&
    config.OLLAMA_EMBEDDING_MODEL.trim(),
  );

const getAiProviderLabel = (): string =>
  config.AI_PROVIDER === "ollama" ? "Ollama" : "OpenAI";

const getBaseDisabledReason = (): string | null => {
  if (!hasPineconeConfig()) {
    return "Missing PINECONE_API_KEY or PINECONE_INDEX";
  }

  if (config.AI_PROVIDER === "ollama") {
    if (!hasOllamaConfig()) {
      return "OLLAMA_BASE_URL, OLLAMA_CHAT_MODEL, or OLLAMA_EMBEDDING_MODEL is missing";
    }

    return null;
  }

  if (!hasOpenAIConfig()) {
    return "OPENAI_API_KEY is missing or invalid";
  }

  return null;
};

const MAX_ERROR_DEPTH = 3;

const summarizeObject = (value: unknown): string => {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

type AggregateErrorLike = {
  name: string;
  message?: string;
  errors?: unknown[];
};

const isAggregateErrorLike = (error: unknown): error is AggregateErrorLike => {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const candidate = error as { name?: unknown; errors?: unknown };
  return candidate.name === "AggregateError" && Array.isArray(candidate.errors);
};

const formatErrorMessage = (error: unknown, depth = 0): string => {
  if (depth > MAX_ERROR_DEPTH) {
    return "Error formatting depth exceeded";
  }

  if (isAggregateErrorLike(error)) {
    const aggregateDetails = Array.from(error.errors || [])
      .map((item, index) => `[${index + 1}] ${formatErrorMessage(item, depth + 1)}`)
      .join(" | ");

    const base = error.message ? `${error.name}: ${error.message}` : error.name;
    return aggregateDetails ? `${base} -> ${aggregateDetails}` : base;
  }

  if (error instanceof Error) {
    const errorAsRecord = error as Error & {
      code?: string;
      cause?: unknown;
      response?: {
        status?: number;
        data?: unknown;
      };
    };

    const parts: string[] = [`${error.name}: ${error.message}`];

    if (errorAsRecord.code) {
      parts.push(`code=${errorAsRecord.code}`);
    }

    const status = errorAsRecord.response?.status;
    if (typeof status === "number") {
      parts.push(`status=${status}`);
    }

    const responseData = errorAsRecord.response?.data;
    if (responseData !== undefined) {
      parts.push(`response=${summarizeObject(responseData)}`);
    }

    if (errorAsRecord.cause) {
      parts.push(`cause=${formatErrorMessage(errorAsRecord.cause, depth + 1)}`);
    }

    return parts.join(" | ");
  }

  if (typeof error === "object" && error !== null) {
    return summarizeObject(error);
  }

  return String(error);
};

type PineconeRecord = {
  id: string;
  values: number[];
  metadata: RecordMetadata;
};

const normalizeText = (text: string): string =>
  text.replace(/\s+/g, " ").trim();

const chunkText = (
  text: string,
  chunkSize = CHUNK_SIZE,
  chunkOverlap = CHUNK_OVERLAP,
): string[] => {
  const normalized = normalizeText(text);
  if (!normalized) {
    return [];
  }

  const chunks: string[] = [];
  let cursor = 0;

  while (cursor < normalized.length) {
    const end = Math.min(cursor + chunkSize, normalized.length);
    const slice = normalized.slice(cursor, end).trim();

    if (slice) {
      chunks.push(slice);
    }

    if (end >= normalized.length) {
      break;
    }

    // Overlap is always smaller than the chunk, so the cursor keeps advancing.
    cursor = Math.max(cursor + 1, end - chunkOverlap);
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

const runCommand = async (
  command: string,
  args: string[],
): Promise<{ exitCode: number; stderr: string }> => {
  return await new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      reject(error);
    });

    child.on("close", (code) => {
      resolve({
        exitCode: typeof code === "number" ? code : 1,
        stderr,
      });
    });
  });
};

const supportsScannedPdfOcr = async (): Promise<boolean> => {
  try {
    const probe = await runCommand("pdftoppm", ["-v"]);
    return probe.exitCode === 0;
  } catch {
    return false;
  }
};

const extractTextFromImage = async (filePath: string): Promise<string> => {
  const worker = await createWorker("eng");

  try {
    const {
      data: { text },
    } = await worker.recognize(filePath);
    return text || "";
  } finally {
    await worker.terminate();
  }
};

const extractTextFromScannedPdf = async (filePath: string): Promise<string> => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "pdf-ocr-"));
  const outputPrefix = path.join(tempDir, "page");

  try {
    const conversion = await runCommand("pdftoppm", ["-png", filePath, outputPrefix]);
    if (conversion.exitCode !== 0) {
      throw new Error(conversion.stderr || "pdftoppm failed while converting PDF pages");
    }

    const files = await fs.readdir(tempDir);
    const pageImages = files
      .filter((name) => name.startsWith("page-") && name.endsWith(".png"))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((name) => path.join(tempDir, name));

    if (!pageImages.length) {
      return "";
    }

    const worker = await createWorker("eng");
    try {
      const pageTexts: string[] = [];
      for (const pageImage of pageImages) {
        const {
          data: { text },
        } = await worker.recognize(pageImage);

        if (text?.trim()) {
          pageTexts.push(text.trim());
        }
      }

      return pageTexts.join("\n\n");
    } finally {
      await worker.terminate();
    }
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
};

const cellToText = (value: unknown): string => {
  if (value === null || value === undefined) {
    return "";
  }

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }

  if (typeof value === "object") {
    const cell = value as {
      text?: unknown;
      result?: unknown;
      richText?: Array<{ text?: string }>;
    };
    if (Array.isArray(cell.richText)) {
      return cell.richText.map((part) => part.text ?? "").join("");
    }
    if (cell.result !== undefined) {
      return cellToText(cell.result);
    }
    if (cell.text !== undefined) {
      return cellToText(cell.text);
    }
    return "";
  }

  return String(value);
};

const extractTextFromXlsx = async (filePath: string): Promise<string> => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const sheets: string[] = [];
  workbook.eachSheet((sheet) => {
    const rows: string[] = [];
    sheet.eachRow((row) => {
      const values = Array.isArray(row.values) ? row.values.slice(1) : [];
      const line = values.map(cellToText).join(", ").trim();
      if (line.replace(/[,\s]/g, "")) {
        rows.push(line);
      }
    });

    if (rows.length) {
      sheets.push(`Sheet: ${sheet.name}\n${rows.join("\n")}`);
    }
  });

  return sheets.join("\n\n");
};

const getFileText = async (
  filePath: string,
  mimeType: string,
): Promise<string> => {
  const isPdf = isPdfAttachment(mimeType, filePath);
  const isImage = isImageAttachment(mimeType, filePath);

  if (isPdf) {
    const buffer = await fs.readFile(filePath);
    const result = await pdf(buffer);
    const extractedText = (result.text || "").trim();
    if (extractedText) {
      return extractedText;
    }

    if (!(await supportsScannedPdfOcr())) {
      throw new Error(
        "PDF contains no extractable text. Scanned-PDF OCR requires 'pdftoppm' on the server. Upload image files (PNG/JPG/WebP) or install Poppler.",
      );
    }

    const ocrText = (await extractTextFromScannedPdf(filePath)).trim();
    if (ocrText) {
      return ocrText;
    }

    throw new Error("No extractable text found in uploaded PDF after OCR");
  }

  if (isImage) {
    return await extractTextFromImage(filePath);
  }

  if (isDocxAttachment(filePath)) {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value || "";
  }

  if (isXlsxAttachment(filePath)) {
    return await extractTextFromXlsx(filePath);
  }

  const fileBuffer = await fs.readFile(filePath);
  return fileBuffer.toString("utf-8");
};

export interface RetrievalMatch {
  text: string;
  score: number;
  fileId: string;
  fileName: string;
  chunkIndex: number;
  scope: "knowledge" | "chat";
}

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
      const probeVector = await aiApi.embed("pinecone health check");
      const index = client
        .index(config.PINECONE_INDEX)
        .namespace("__healthcheck__");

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
      const detailedError = formatErrorMessage(error);
      sessionDisabledReason = `Validation failed: ${detailedError}`;
      lastValidationSuccess = false;
      lastValidationError = detailedError;
      lastValidationAt = new Date();
      throw new Error(detailedError);
    }
  },

  extractText: async (filePath: string, mimeType: string): Promise<string> => {
    return await getFileText(filePath, mimeType);
  },

  indexDocument: async (params: {
    chatId: string;
    messageId?: string;
    fileId: string;
    userId: string;
    originalName: string;
    text: string;
    chunkSize?: number;
    chunkOverlap?: number;
  }): Promise<{ chunkCount: number; vectorStoreId: string }> => {
    if (!vectorStoreService.isEnabled()) {
      throw new Error(
        `Vector store is not enabled. Set valid ${getAiProviderLabel()} and Pinecone configuration.`,
      );
    }

    const client = getPineconeClient();
    if (!client) {
      throw new Error("Pinecone is not configured");
    }

    const chunks = chunkText(params.text, params.chunkSize, params.chunkOverlap);
    if (!chunks.length) {
      throw new Error("No extractable text found in uploaded file");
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
          ...(params.messageId ? { messageId: params.messageId } : {}),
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

  // Searches the chat's own uploads and the admin-managed knowledge base, then
  // keeps the best matches across both. Disabled knowledge files are skipped.
  queryMatches: async (params: {
    chatId?: string;
    query: string;
    topK?: number;
  }): Promise<RetrievalMatch[]> => {
    if (!vectorStoreService.isEnabled()) {
      return [];
    }

    const client = getPineconeClient();
    if (!client || !params.query.trim()) {
      return [];
    }

    const embedding = await aiApi.embed(params.query);
    const topK = params.topK ?? config.VECTOR_TOP_K;
    const disabledIds = await ingestedFileModel.findDisabledIds(KNOWLEDGE_BASE_NAMESPACE);

    const namespaces = Array.from(
      new Set([params.chatId, KNOWLEDGE_BASE_NAMESPACE].filter(Boolean) as string[]),
    );
    const responses = await Promise.all(
      namespaces.map(async (namespace) => {
        const useFilter = namespace === KNOWLEDGE_BASE_NAMESPACE && disabledIds.length > 0;
        const response = await client
          .index(config.PINECONE_INDEX)
          .namespace(namespace)
          .query({
            vector: embedding,
            topK,
            includeMetadata: true,
            ...(useFilter ? { filter: { fileId: { $nin: disabledIds } } } : {}),
          });

        return (response.matches || []).map((match): RetrievalMatch => ({
          text: typeof match.metadata?.text === "string" ? match.metadata.text.trim() : "",
          score: match.score ?? 0,
          fileId: typeof match.metadata?.fileId === "string" ? match.metadata.fileId : "",
          fileName: typeof match.metadata?.fileName === "string" ? match.metadata.fileName : "",
          chunkIndex: typeof match.metadata?.chunkIndex === "number" ? match.metadata.chunkIndex : 0,
          scope: namespace === KNOWLEDGE_BASE_NAMESPACE ? "knowledge" : "chat",
        }));
      }),
    );

    return responses
      .flat()
      .filter((match) => match.text)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  },

  deleteByFileId: async (params: {
    chatId: string;
    fileId: string;
    chunkCount?: number;
  }): Promise<void> => {
    const client = getPineconeClient();
    if (!client) {
      return;
    }

    const total = params.chunkCount ?? 0;
    if (total <= 0) {
      return;
    }

    const ids = Array.from(
      { length: total },
      (_item, index) => `${params.fileId}-${index}`,
    );
    const index = client.index(config.PINECONE_INDEX).namespace(params.chatId);
    await index.deleteMany(ids);
  },
};
