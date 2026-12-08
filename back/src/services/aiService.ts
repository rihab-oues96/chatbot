import axios from "axios";
import OpenAI from "openai";
import { config } from "../config/env";

const isOllamaEnabled = (): boolean => config.AI_PROVIDER === "ollama";

const getOpenAIClient = (): OpenAI =>
  new OpenAI({ apiKey: config.OPENAI_API_KEY });

const getOllamaBaseUrl = (): string =>
  config.OLLAMA_BASE_URL.replace(/\/$/, "");

export interface ChatOptions {
  systemPrompt?: string;
  temperature?: number;
  // Overrides the model from the environment when set.
  model?: string;
}

export interface ChatResult {
  text: string;
  promptTokens?: number;
  completionTokens?: number;
}

const DEFAULT_INSTRUCTIONS = `You are a helpful assistant.
    Use ONLY the context below to answer.
    If the answer is not in the context, politely apologize and explain that you cannot find that information in the provided context.
    If the context is empty, say so.`;

const toTokenCount = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

export class ChatGPTAPI {
  async embed(text: string): Promise<number[]> {
    if (isOllamaEnabled()) {
      const response = await axios.post(
        `${getOllamaBaseUrl()}/api/embeddings`,
        {
          model: config.OLLAMA_EMBEDDING_MODEL,
          prompt: text,
        },
      );

      const vector = response.data?.embedding;
      if (!Array.isArray(vector) || !vector.length) {
        throw new Error("Embedding response is empty");
      }

      return vector;
    }

    if (!config.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const openai = getOpenAIClient();
    const response = await openai.embeddings.create({
      model: config.OPENAI_EMBEDDING_MODEL,
      input: text,
    });

    const vector = response.data[0]?.embedding;
    if (!vector) {
      throw new Error("Embedding response is empty");
    }

    return vector;
  }

  async chat(
    question: string,
    contextChunks: string[] = [],
    options: ChatOptions = {},
  ): Promise<ChatResult> {
    const context = contextChunks.join("\n\n---\n\n");
    const instructions = options.systemPrompt?.trim() || DEFAULT_INSTRUCTIONS;
    const temperature = options.temperature ?? 0;
    const prompt = `${instructions}
    Context:${context}
    Question:${question} `;

    if (isOllamaEnabled()) {
      const response = await axios.post(`${getOllamaBaseUrl()}/api/chat`, {
        model: options.model?.trim() || config.OLLAMA_CHAT_MODEL,
        stream: false,
        messages: [
          {
            role: "system",
            content: "You are a helpful assistant.",
          },
          { role: "user", content: prompt },
        ],
        options: {
          temperature,
        },
      });

      const outputText =
        response.data?.message?.content?.trim() ||
        response.data?.response?.trim();
      if (!outputText) {
        throw new Error("Empty response from Ollama");
      }

      return {
        text: outputText,
        promptTokens: toTokenCount(response.data?.prompt_eval_count),
        completionTokens: toTokenCount(response.data?.eval_count),
      };
    }

    if (!config.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const openai = getOpenAIClient();
    const response = await openai.chat.completions.create({
      model: options.model?.trim() || config.OPENAI_MODEL,
      messages: [
        {
          role: "system",
          content: "You are a helpful assistant.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature,
    });

    const outputText = response.choices[0]?.message?.content?.trim();
    if (!outputText) {
      throw new Error("Empty response from OpenAI");
    }

    return {
      text: outputText,
      promptTokens: toTokenCount(response.usage?.prompt_tokens),
      completionTokens: toTokenCount(response.usage?.completion_tokens),
    };
  }
}
