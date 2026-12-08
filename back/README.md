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

## Admin Backoffice (Knowledge Base)

Admins upload files that every chat can draw on. They are indexed in the shared
Pinecone namespace `knowledge-base`, and each question searches that namespace
together with the chat's own namespace, keeping the best `VECTOR_TOP_K` matches.

Grant the role to an account that has already registered:

```bash
npm run make-admin -- user@example.com            # grant
npm run make-admin -- user@example.com --revoke   # remove
```

The admin site is separate from the user site: its own origin
(`http://admin.localhost:5174` in development, `npm run dev:admin` in `front`)
and its own login, `POST /api/auth/admin/login`, which refuses accounts without
the admin role before any token is issued. Every `/api/admin` request then
needs all three of: a token issued by that admin login, a browser origin listed
in `ADMIN_ORIGIN`, and an account that still has the admin role.

The admin site has three pages: documents, questions the system could not
answer, and all conversations (`GET /api/admin/questions`, `GET /api/admin/chats`).

Endpoints (all require an admin token):

- `GET /api/admin/files` - list knowledge base files with their status
- `POST /api/admin/files` - upload up to 10 files (field `files`, 25 MB each)
- `POST /api/admin/files/:fileId/reprocess` - extract and index a file again
- `DELETE /api/admin/files/:fileId` - remove the file and its vectors

Uploads return immediately; extraction and indexing run in the background, one
file at a time, and the file status moves `queued` -> `processing` -> `indexed`
or `failed`. Files are stored in `storage/knowledge`, which is not served
publicly. Work interrupted by a restart is marked `failed` and can be retried.

## Supported File Types

- PDF (`application/pdf`)
- CSV (`text/csv`)
- PNG (`image/png`)
- JPG/JPEG (`image/jpeg`)
- WebP (`image/webp`)

Upload rules are enforced in file upload middleware.

## OCR Notes

- Image uploads (PNG/JPG/JPEG/WebP) are OCR-processed with `tesseract.js` before chunking/indexing.
- PDF extraction uses `pdf-parse` for text-based PDFs.
- For scanned PDFs (image-only), backend attempts OCR fallback by converting pages with `pdftoppm` then running OCR.
- If `pdftoppm` is not installed on the server, scanned PDF OCR cannot run. In that case, upload image files directly to use OCR.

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
