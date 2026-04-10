import OpenAI from 'openai';
import { config } from '../config/env';

type ChatHistoryItem = {
  role: 'user' | 'assistant';
  content: string;
};

const openai = new OpenAI({
  apiKey: config.OPENAI_API_KEY,
});

export class ChatGPTAPI {
  async embed(text: string): Promise<number[]> {
    if (!config.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    const response = await openai.embeddings.create({
      model: config.OPENAI_EMBEDDING_MODEL,
      input: text,
    });

    const vector = response.data[0]?.embedding;
    if (!vector) {
      throw new Error('Embedding response is empty');
    }

    return vector;
  }

  async chat(userMessage: string, history: ChatHistoryItem[] = [], contextChunks: string[] = []): Promise<string> {
    if (!config.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    const contextSection = contextChunks.length
      ? `\n\nKnowledge snippets from uploaded files:\n${contextChunks
          .slice(0, 6)
          .map((chunk, index) => `[${index + 1}] ${chunk}`)
          .join('\n\n')}`
      : '';

    const response = await openai.chat.completions.create({
      model: config.OPENAI_MODEL,
      messages: [
        {
          role: 'system',
          content:
            'You are a helpful assistant for a business chatbot. Keep answers concise and accurate.' +
            contextSection +
            '\n\nUse the snippets when relevant. If snippets do not answer the question, say you are unsure instead of guessing.',
        },
        ...history.slice(-10).map((message) => ({
          role: message.role,
          content: message.content,
        })),
        {
          role: 'user',
          content: userMessage,
        },
      ],
      temperature: 0.4,
    });

    const outputText = response.choices[0]?.message?.content?.trim();
    if (!outputText) {
      throw new Error('Empty response from OpenAI');
    }

    return outputText;
  }
}
