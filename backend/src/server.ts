import { createApp } from './app';
import { connectDB } from './config/db';
import { env, validateRuntimeEnv } from './config/env';
import { Admin } from './models/Admin';
import { seedDefaults } from './scripts/seedData';
import { emailService } from './services/emailService';

const startServer = async () => {
  validateRuntimeEnv();
  await connectDB();

  if (env.seedAdmin.email && env.seedAdmin.password) {
    const existingAdminCount = await Admin.countDocuments();
    if (existingAdminCount === 0) {
      await seedDefaults({
        email: env.seedAdmin.email,
        password: env.seedAdmin.password,
        name: env.seedAdmin.name,
      });
      console.log('Initial admin account bootstrapped from SEED_ADMIN_* environment variables.');
    }
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`Sri Arshith Andhra Pickles API listening on port ${env.port} (${env.nodeEnv})`);
    void emailService.verifyTransport();
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
