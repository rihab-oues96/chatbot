import axios from "axios";
import OpenAI from "openai";
import { config } from "../config/env";

const isOllamaEnabled = (): boolean => config.AI_PROVIDER === "ollama";

const getOpenAIClient = (): OpenAI =>
  new OpenAI({ apiKey: config.OPENAI_API_KEY });

const getOllamaBaseUrl = (): string =>
  config.OLLAMA_BASE_URL.replace(/\/$/, "");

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

  async chat(question: string, contextChunks: string[] = []): Promise<string> {
    const context = contextChunks.join("\n\n---\n\n");
    const prompt = `You are a helpful assistant.

Use ONLY the context below to answer.

If the answer is not in the context, say "I don't know".

Context:
${context}

Question:
${question}`;

    if (isOllamaEnabled()) {
      const response = await axios.post(`${getOllamaBaseUrl()}/api/chat`, {
        model: config.OLLAMA_CHAT_MODEL,
        stream: false,
        messages: [
          {
            role: "system",
            content: "You are a helpful assistant.",
          },
          { role: "user", content: prompt },
        ],
        options: {
          temperature: 0,
        },
      });

      const outputText =
        response.data?.message?.content?.trim() ||
        response.data?.response?.trim();
      if (!outputText) {
        throw new Error("Empty response from Ollama");
      }

      return outputText;
    }

    if (!config.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const openai = getOpenAIClient();
    const response = await openai.chat.completions.create({
      model: config.OPENAI_MODEL,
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
      temperature: 0,
    });

    const outputText = response.choices[0]?.message?.content?.trim();
    if (!outputText) {
      throw new Error("Empty response from OpenAI");
    }

    return outputText;
  }
}
