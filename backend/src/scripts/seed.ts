import { env } from '../config/env';
import { connectDB, disconnectDB } from '../config/db';
import { seedDefaults } from './seedData';

const run = async () => {
  if (!env.seedAdmin.email || !env.seedAdmin.password) {
    console.error(
      'Missing SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD in environment variables. Refusing to seed hardcoded admin credentials.'
    );
    process.exit(1);
  }

  if (!env.mongodbUri && !env.useInMemoryDb) {
    console.error('Missing MONGODB_URI in environment variables.');
    process.exit(1);
  }

  try {
    await connectDB();
    await seedDefaults({
      email: env.seedAdmin.email,
      password: env.seedAdmin.password,
      name: env.seedAdmin.name,
    });
    console.log('Seed completed successfully:');
    console.log(`- Admin verified/created: ${env.seedAdmin.email}`);
    console.log('- Default categories, store settings, customization options, and SAMPLE products ensured.');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

run();
