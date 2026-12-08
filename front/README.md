# Frontend (React + Vite + TypeScript)

Client application for authentication, chat management, message sending, file upload, and rendering retrieval-grounded responses.

## Run

```bash
npm install
cp .env.example .env
npm run dev         # user site  -> http://localhost:5173
npm run dev:admin   # admin site -> http://admin.localhost:5174
```

Both sites come from this one codebase; the Vite mode decides which one is
served or built (`npm run build` and `npm run build:admin`). See the root
`README.md` for the full setup.

Other scripts:

```bash
npm run build
npm run lint
npm run preview
```

## Environment

Set API URL in `.env`:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

## Main Features

- JWT auth flow (login/register/profile)
- Chat list and chat details pages
- Send text messages and upload file attachments (PDF/CSV)
- Message history and chat deletion flows
- Internationalization toggle
- Notification and modal providers
- Redux Toolkit state for auth/chat/message

## Architecture Notes

- Routing is centralized in `src/routes`.
- Reusable UI primitives are in `src/components/Common`.
- Domain services (`authService`, `chatService`, `messageService`, `profileService`) wrap API calls.
- Context providers handle auth, modal, notification, and translation concerns.

## Backend Integration Expectations

- Backend strict RAG mode may return `I don't know` when retrieval context is empty.
- Retrieval is chat-scoped by `chatId`, so ask follow-up questions in the same chat where files were uploaded.
- Upload errors or ingestion failures are surfaced from backend message endpoints.
