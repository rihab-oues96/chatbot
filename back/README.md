# Backend (Express + TypeScript)

This service handles auth, chats/messages, file upload ingestion, vector indexing, and retrieval-backed prompting.

## Run

```bash
npm install
cp .env.example .env
npm run dev
```

Other scripts:

```bash
npm run build
npm run lint
npm start
```

## Core Flow (RAG)

1. Upload file to `POST /api/messages` as `attachment`.
2. File is saved to disk at `uploads/messages`.
3. Ingestion extracts text from file.
4. Text is chunked and embedded.
5. Chunks are upserted to Pinecone in namespace = `chatId`.
6. Question retrieval queries Pinecone with same `chatId` namespace.
7. Prompt is built from retrieved chunks only.

## Supported File Types

- PDF (`application/pdf`)
- CSV (`text/csv`)

Upload rules are enforced in file upload middleware.

## Health Endpoints

- `GET /api/health`
- `GET /api/health/vector`

`/api/health/vector` is the first endpoint to check when vectors are missing.

## Required Config

Set in `.env`:

- `AI_PROVIDER` = `openai` or `ollama`
- `PINECONE_API_KEY`
- `PINECONE_INDEX`

For OpenAI:

- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `OPENAI_EMBEDDING_MODEL`

For Ollama:

- `OLLAMA_BASE_URL`
- `OLLAMA_CHAT_MODEL`
- `OLLAMA_EMBEDDING_MODEL`

## Important Dimension Rule

Pinecone index dimension must match embedding dimension:

- OpenAI `text-embedding-3-small` -> `1536`
- Ollama `nomic-embed-text` -> `768`

If mismatch occurs, ingestion record status becomes `failed` with explicit dimension error.

## Why Model Replies "I don't know"

Current prompt policy is strict grounding:

- answer only from retrieved context
- if context does not contain answer, return `I don't know`

Common reasons:

- question asked in different chat namespace than uploaded file
- no successful indexing yet
- retrieval returned zero chunks

## Debug Logs Added

Message flow now logs retrieval diagnostics:

- `chatId`
- question preview
- `chunkCount`
- first chunk preview (if any)

Text extraction also logs:

- `EXTRACTED TEXT PREVIEW`

## Build Notes

TypeScript target is ES2020. Error handling in vector validation includes nested cause formatting for easier Pinecone/Ollama troubleshooting.
