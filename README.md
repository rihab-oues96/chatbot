# Chatbot App

Full-stack chat application with authentication, chat history, and retrieval-augmented responses from uploaded PDF/CSV files.

## Current State

- Frontend: React + Vite + TypeScript (`front`)
- Backend: Express + TypeScript + MongoDB (`back`)
- RAG storage: Pinecone (vectors) + local disk upload storage
- AI providers: OpenAI or Ollama

The current response behavior is strict grounding:

- The model is instructed to use only retrieved context.
- If retrieved context is empty or irrelevant, it answers: `I don't know`.

## Quick Start

### 1. Backend

```bash
cd back
npm install
cp .env.example .env
npm run dev
```

### 2. Frontend

```bash
cd front
npm install
cp .env.example .env
npm run dev
```

### 3. Optional local Ollama (if using `AI_PROVIDER=ollama`)

```bash
ollama serve
ollama pull llama3.1
ollama pull nomic-embed-text
```

## RAG Pipeline

1. User uploads one file (`pdf` or `csv`) with a message.
2. File is saved to disk under `back/uploads/messages`.
3. Text is extracted from the saved file.
4. Text is chunked and embedded.
5. Embeddings are upserted to Pinecone under namespace = `chatId`.
6. On question, query embedding retrieves top-K chunks from the same `chatId` namespace.
7. Prompt is built from those chunks only.

Important:

- If you ask from a different chat, retrieval will use a different namespace and may return zero chunks.
- Zero chunks with strict prompt means the model will return `I don't know`.

## Vector Configuration Rules

Pinecone index dimension must match embedding model dimension.

- OpenAI `text-embedding-3-small`: `1536`
- Ollama `nomic-embed-text`: `768`

If dimensions mismatch, indexing/retrieval will fail.

## Health And Debugging

Backend health endpoints:

- `GET /api/health`
- `GET /api/health/vector`

`/api/health/vector` includes:

- whether vector retrieval is enabled
- disable reason (if disabled)
- last validation status/error

Backend also logs retrieval diagnostics in message flow:

- `chatId`
- question preview
- retrieved chunk count
- first chunk preview (when available)

## API Summary

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/profile`
- `POST /api/chats`
- `GET /api/chats`
- `PUT /api/chats/:chatId`
- `DELETE /api/chats/:chatId`
- `POST /api/messages`
- `GET /api/messages/:chatId`
- `DELETE /api/messages/:messageId`

## Useful Scripts

From repository root:

```bash
chmod +x test-api.sh
./test-api.sh
node debug-message.js
```

## Environment Variables

### Backend (`back/.env`)

```dotenv
PORT=5000
NODE_ENV=development
DATABASE_URL=mongodb://localhost:27017/chatbot
ALLOW_START_WITHOUT_DB=true

JWT_SECRET=your-secret-key
JWT_EXPIRY=7d

AI_PROVIDER=ollama

OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_CHAT_MODEL=llama3.1
OLLAMA_EMBEDDING_MODEL=nomic-embed-text

PINECONE_API_KEY=your-pinecone-api-key
PINECONE_INDEX=chatbot
VECTOR_TOP_K=5
VECTOR_STRICT_STARTUP=false

CORS_ORIGIN=http://localhost:5173,http://localhost:5174
```

### Frontend (`front/.env`)

```dotenv
VITE_API_URL=http://localhost:5000/api
```
