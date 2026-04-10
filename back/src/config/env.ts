import dotenv from 'dotenv';

dotenv.config();

export const config = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: process.env.DATABASE_URL || 'mongodb://localhost:27017/chatbot',
  ALLOW_START_WITHOUT_DB:
    process.env.ALLOW_START_WITHOUT_DB === 'true' ||
    (!process.env.ALLOW_START_WITHOUT_DB && (process.env.NODE_ENV || 'development') === 'development'),
  JWT_SECRET: process.env.JWT_SECRET || 'your-secret-key-change-this',
  JWT_EXPIRY: process.env.JWT_EXPIRY || '7d',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  OPENAI_MODEL: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174',
  OPENAI_EMBEDDING_MODEL: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
  PINECONE_API_KEY: process.env.PINECONE_API_KEY || '',
  PINECONE_INDEX: process.env.PINECONE_INDEX || '',
  VECTOR_TOP_K: Number(process.env.VECTOR_TOP_K || '5'),
  VECTOR_STRICT_STARTUP: process.env.VECTOR_STRICT_STARTUP === 'true',
};


