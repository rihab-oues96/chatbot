# Chatbot App

Full-stack chatbot application with authentication, chat history, file-aware responses, and pluggable AI providers.

- Frontend runs on port `5173`
- Backend runs on port `5000`

## Latest Updates

- Added **AI provider switching** via `AI_PROVIDER` (`openai` or `ollama`).
- Added **Ollama support** for both chat completion and embedding generation.
- Updated backend runtime checks and startup warnings to match the active AI provider.
- Added API debug helpers: `test-api.sh` and `debug-message.js`.
- Added frontend local API URL example in `front/.env`.

## AI Provider Modes

### OpenAI Mode

- Set `AI_PROVIDER=openai`
- Requires `OPENAI_API_KEY`
- Uses `OPENAI_MODEL` for chat and `OPENAI_EMBEDDING_MODEL` for embeddings

### Ollama Mode

- Set `AI_PROVIDER=ollama`
- Requires local Ollama server and model names
- Uses:
	- `OLLAMA_BASE_URL`
	- `OLLAMA_CHAT_MODEL`
	- `OLLAMA_EMBEDDING_MODEL`

### Vector Retrieval

Vector retrieval is enabled only when Pinecone is configured and the active provider has valid required settings.

## Setup Instructions

### Backend Setup
```bash
cd back
npm install
cp .env.example .env
npm run dev
```

Optional (Ollama mode):
```bash
ollama serve
```

### Frontend Setup
```bash
cd front
npm install
cp .env.example .env
npm run dev
```

## API Debug Helpers

### Shell Test Script

```bash
chmod +x test-api.sh
./test-api.sh
```

### Node Debug Script

```bash
node debug-message.js
```

## Project Structure

### Backend (Node.js + Express + TypeScript)
- `src/config/` - Configuration files
- `src/controllers/` - API request handlers
- `src/models/` - Data models (MongoDB via Mongoose)
- `src/services/` - Business logic
- `src/routes/` - API endpoints
- `src/middleware/` - Authentication, error handling
- `src/types/` - TypeScript type definitions

**API Endpoints:**
- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile
- `POST /api/chats` - Create new chat
- `GET /api/chats` - Get user's chats
- `PUT /api/chats/:chatId` - Update chat title
- `DELETE /api/chats/:chatId` - Delete chat
- `POST /api/messages` - Send message
- `GET /api/messages/:chatId` - Get chat messages
- `DELETE /api/messages/:messageId` - Delete message

### Frontend (React + TypeScript + Redux Toolkit)
- `src/redux/` - Redux store and slices (auth, chat, message)
- `src/components/` - React components (Chat, Sidebar, Header, etc.)
- `src/pages/` - Page components (LoginPage, ChatPage)
- `src/services/` - API client services
- `src/hooks/` - Custom React hooks
- `src/types/` - TypeScript type definitions

**Key Features:**
- User authentication with JWT tokens
- Create and manage multiple chats
- Real-time message exchange
- Redux state management
- Responsive UI with CSS
- Supports OpenAI or Ollama for chat and embeddings

## Next Steps

1. **Database Hardening**: Add indexes, validation rules, and migration/seed scripts
2. **AI Integration**: Switch between OpenAI and Ollama for chat and embeddings
3. **WebSocket**: Add real-time messaging with Socket.io
4. **Styling**: Enhance UI/UX with Tailwind CSS or Material-UI
5. **Testing**: Add Jest + React Testing Library
6. **Deployment**: Deploy to Heroku, Vercel, or AWS

## Environment Variables

### Backend (.env)
```
PORT=5000
NODE_ENV=development
DATABASE_URL=mongodb://localhost:27017/chatbot
ALLOW_START_WITHOUT_DB=true
JWT_SECRET=your-secret-key
JWT_EXPIRY=7d
AI_PROVIDER=openai
OPENAI_MODEL=gpt-4o-mini
OPENAI_API_KEY=your-openai-key
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_CHAT_MODEL=llama3.1
OLLAMA_EMBEDDING_MODEL=all-minilm
PINECONE_API_KEY=your-pinecone-api-key
PINECONE_INDEX=your-pinecone-index-name
VECTOR_TOP_K=5
CORS_ORIGIN=http://localhost:5173
VECTOR_STRICT_STARTUP=false
```

### Frontend (.env)
```
VITE_API_URL=http://localhost:5000/api
```
