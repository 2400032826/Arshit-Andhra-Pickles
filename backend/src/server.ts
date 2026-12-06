import { createApp } from './app';
import { connectDB } from './config/db';
import { env, validateRuntimeEnv } from './config/env';
import { seedDefaults } from './scripts/seedData';
import { emailService } from './services/emailService';

const startServer = async () => {
  validateRuntimeEnv();
  await connectDB();

  if (
    env.useInMemoryDb &&
    process.env.AUTO_SEED_IN_MEMORY === 'true' &&
    env.seedAdmin.email &&
    env.seedAdmin.password
  ) {
    await seedDefaults({
      email: env.seedAdmin.email,
      password: env.seedAdmin.password,
      name: env.seedAdmin.name,
    });
    console.log('[Preview] Seeded in-memory database for local verification.');
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`Arshit Andhra Pickles API listening on port ${env.port} (${env.nodeEnv})`);
    void emailService.verifyTransport();
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
