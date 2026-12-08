# Chatbot App

Full-stack chat application with authentication, chat history, and retrieval-augmented responses from uploaded PDF/CSV files.

## Current State

- Frontend: React + Vite + TypeScript (`front`), built as two sites: the user chat site and the admin site
- Backend: Express + TypeScript + MongoDB (`back`)
- RAG storage: Pinecone (vectors) + local disk upload storage
- AI providers: OpenAI or Ollama

The current response behavior is strict grounding:

- The model is instructed to use only retrieved context.
- If retrieved context is empty or irrelevant, it answers: `I don't know`.

## Getting Started

### Prerequisites

- Node.js 20.19 or newer (22 recommended), with npm
- A MongoDB database: a local server on `mongodb://localhost:27017`, or a MongoDB Atlas cluster
- A Pinecone index (see [Vector Configuration Rules](#vector-configuration-rules) for the dimension)
- One AI provider: an OpenAI API key, or [Ollama](https://ollama.com) running locally

### 1. Clone

```bash
git clone https://github.com/rihab-oues96/chatbot.git
cd chatbot
```

### 2. Backend

```bash
cd back
npm install
cp .env.example .env
```

Open `back/.env` and set at least:

| Variable | What to put |
| --- | --- |
| `DATABASE_URL` | Your MongoDB connection string |
| `JWT_SECRET` | Any long random string |
| `AI_PROVIDER` | `openai` or `ollama` |
| `OPENAI_API_KEY` | Only when `AI_PROVIDER=openai` |
| `PINECONE_API_KEY`, `PINECONE_INDEX` | Your Pinecone key and index name |

Then start the API:

```bash
npm run dev
```

It is ready when the terminal prints `Server running on http://localhost:5000`.

### 3. User site

In a second terminal:

```bash
cd front
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173 and register an account.

### 4. Admin site

The admin site is the same frontend code served as a separate site on its own
address. In a third terminal:

```bash
cd front
npm run dev:admin
```

Open http://admin.localhost:5174.

Only accounts with the admin role can sign in there. Register the account on
the user site first, then grant the role:

```bash
cd back
npm run make-admin -- you@example.com            # grant
npm run make-admin -- you@example.com --revoke   # remove
```

The admin site has three pages: documents (the knowledge base every chat can
draw on), questions the system could not answer, and all conversations.

### 5. Ollama (only when `AI_PROVIDER=ollama`)

```bash
ollama serve
ollama pull llama3.1
ollama pull all-minilm
```

### Local addresses

| What | Address | Started with |
| --- | --- | --- |
| API | http://localhost:5000/api | `npm run dev` in `back` |
| User site | http://localhost:5173 | `npm run dev` in `front` |
| Admin site | http://admin.localhost:5174 | `npm run dev:admin` in `front` |

### Production builds

```bash
cd back && npm run build          # compiles to back/dist
cd front && npm run build         # user site  -> front/dist
cd front && npm run build:admin   # admin site -> front/dist-admin
```

Serve the two frontend folders from two different origins (for example
`app.example.com` and `admin.example.com`), then set `ADMIN_ORIGIN` and
`CORS_ORIGIN` in `back/.env` and `VITE_ADMIN_APP_URL` in `front/.env` to match.

### Troubleshooting

- **The API never prints "Server running" and logs `[DB] Attempt ... failed`.**
  MongoDB is unreachable. With Atlas, add your current IP address to the
  cluster's network access list; with a local database, make sure it is running.
- **`admin.localhost` does not open in Safari.** Chrome, Firefox and Edge
  resolve it on their own; for Safari add `127.0.0.1 admin.localhost` to
  `/etc/hosts`.
- **The admin site answers "Admin access required".** The account does not have
  the admin role (run `make-admin`), or `ADMIN_ORIGIN` in `back/.env` does not
  match the address the admin site is opened from.
- **Port 5173 or 5174 is already in use.** Both sites use fixed ports; stop the
  other process using the port.
- **Every answer is `I don't know`.** Check `GET /api/health/vector`: retrieval
  is disabled when the Pinecone settings are missing or the index dimension
  does not match the embedding model.

## Admin Access

The user site and the admin site are different origins with separate sessions:
signing in to one does not sign you in to the other.

- The admin site signs in through `POST /api/auth/admin/login`, which refuses
  accounts without the admin role before any token is issued.
- Every `/api/admin` request then needs all three: a token issued by that admin
  login, a browser origin listed in `ADMIN_ORIGIN`, and an account that still
  has the admin role.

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
- Ollama `all-minilm`: `384`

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
- `POST /api/auth/admin/login` (admin site only)
- `GET /api/auth/profile`
- `POST /api/chats`
- `GET /api/chats`
- `PUT /api/chats/:chatId`
- `DELETE /api/chats/:chatId`
- `POST /api/messages`
- `GET /api/messages/:chatId`
- `DELETE /api/messages/:messageId`
- `GET|POST /api/admin/files` and related document routes (see `back/README.md`)
- `GET /api/admin/questions`
- `GET /api/admin/chats`, `GET /api/admin/chats/:chatId`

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
OLLAMA_EMBEDDING_MODEL=all-minilm

PINECONE_API_KEY=your-pinecone-api-key
PINECONE_INDEX=chatbot
VECTOR_TOP_K=5
VECTOR_STRICT_STARTUP=false

CORS_ORIGIN=http://localhost:5173
ADMIN_ORIGIN=http://admin.localhost:5174
```

### Frontend (`front/.env`)

```dotenv
VITE_API_URL=http://localhost:5000/api
VITE_ADMIN_APP_URL=http://admin.localhost:5174
```
