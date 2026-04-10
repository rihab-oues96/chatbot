# Frontend - starts on port 5173
# Backend - starts on port 5000

## Setup Instructions

### Backend Setup
```bash
cd back
npm install
cp .env.example .env
npm run dev
```

### Frontend Setup
```bash
cd front
npm install
cp .env.example .env
npm run dev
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
- Mock AI responses (ready for OpenAI integration)

## Next Steps

1. **Database Hardening**: Add indexes, validation rules, and migration/seed scripts
2. **AI Integration**: Replace mock ChatGPT API with real OpenAI API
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
JWT_SECRET=your-secret-key
JWT_EXPIRY=7d
OPENAI_API_KEY=your-openai-key
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
PINECONE_API_KEY=your-pinecone-api-key
PINECONE_INDEX=your-pinecone-index-name
VECTOR_TOP_K=5
CORS_ORIGIN=http://localhost:5173
```

### Frontend (.env)
```
VITE_API_URL=http://localhost:5000/api
```
