import app from './src/app';
import { config } from './src/config/env';
import { connectDatabase } from './src/config/database';
import { vectorStoreService } from './src/services/vectorStoreService';
import { runtimeConfig } from './src/config/runtime';
import { knowledgeService } from './src/services/knowledgeService';

const PORT = Number(config.PORT);
const MAX_PORT_ATTEMPTS = 5;

const listenWithPortFallback = async (preferredPort: number): Promise<number> => {
  let currentPort = preferredPort;

  for (let attempt = 0; attempt < MAX_PORT_ATTEMPTS; attempt += 1) {
    try {
      await new Promise<void>((resolve, reject) => {
        const server = app.listen(currentPort, () => {
          server.removeAllListeners('error');
          resolve();
        });

        server.once('error', (error) => {
          reject(error);
        });
      });

      return currentPort;
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      if (err.code !== 'EADDRINUSE') {
        throw error;
      }

      currentPort += 1;
      console.warn(`⚠️  Port ${currentPort - 1} is busy. Retrying on ${currentPort}...`);
    }
  }

  throw new Error(`Could not bind to a free port after ${MAX_PORT_ATTEMPTS} attempts starting from ${preferredPort}`);
};

const startServer = async () => {
  let databaseConnected = false;

  try {
    await connectDatabase();
    databaseConnected = true;
  } catch (error) {
    if (!config.ALLOW_START_WITHOUT_DB) {
      console.error('❌ Failed to start server:', error);
      process.exit(1);
    }

    console.error('⚠️  Database unavailable. Starting API without database connection.');
    console.error('⚠️  Some endpoints will fail until DB connectivity is restored.');
    if (error instanceof Error) {
      console.error(`⚠️  DB error: ${error.name}: ${error.message}`);
    } else {
      console.error('⚠️  DB error:', error);
    }
  }

  if (databaseConnected) {
    try {
      await knowledgeService.recoverInterrupted();
    } catch (error) {
      console.error('⚠️  Could not check for interrupted knowledge base files:', error);
    }
  }

  if (vectorStoreService.isEnabled()) {
    try {
      await vectorStoreService.validateConfiguration();
      console.log('✅ Pinecone vector store is reachable and compatible');
    } catch (error) {
      console.error('❌ Pinecone configuration check failed:', error);
      vectorStoreService.disableForSession(
        `Startup validation failed: ${error instanceof Error ? error.message : String(error)}`
      );
      if (config.VECTOR_STRICT_STARTUP) {
        process.exit(1);
      }
      console.warn('⚠️  Continuing startup with vector retrieval disabled for this session.');
    }
  } else {
    console.warn(
      `⚠️  Vector retrieval is disabled. Set valid ${config.AI_PROVIDER === 'ollama' ? 'OLLAMA_BASE_URL, OLLAMA_CHAT_MODEL, and OLLAMA_EMBEDDING_MODEL' : 'OPENAI_API_KEY'} plus PINECONE_API_KEY and PINECONE_INDEX to enable it.`
    );
  }

  const boundPort = await listenWithPortFallback(PORT);
  runtimeConfig.setBoundPort(boundPort);
  console.log(`✅ Server running on http://localhost:${boundPort}`);
  console.log(`📝 Environment: ${config.NODE_ENV}`);
  console.log(`🗄️  Database: ${databaseConnected ? 'connected' : 'not connected'}`);
};

startServer();
