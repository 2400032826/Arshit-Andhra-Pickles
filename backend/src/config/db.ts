import mongoose from 'mongoose';
import { env } from './env';

let memoryServer: { stop: () => Promise<boolean | void>; getUri: () => string } | null = null;

export const connectDB = async (overrideUri?: string): Promise<void> => {
  if (mongoose.connection.readyState === 1) return;

  let uri = overrideUri || env.mongodbUri;

  if (!uri && env.useInMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const ms = await MongoMemoryServer.create();
    memoryServer = ms;
    uri = ms.getUri();
    console.warn('[DB] Connected to ephemeral in-memory MongoDB (USE_IN_MEMORY_DB=true). Data will not persist across restarts.');
  }

  if (!uri) {
    throw new Error('No MongoDB connection URI available.');
  }

  await mongoose.connect(uri, {
    autoIndex: true,
  });
};

export const disconnectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};
