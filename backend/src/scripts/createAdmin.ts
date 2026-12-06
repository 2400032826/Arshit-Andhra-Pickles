import readline from 'readline';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { connectDB, disconnectDB } from '../config/db';
import { Admin } from '../models/Admin';

const ask = (rl: readline.Interface, q: string): Promise<string> =>
  new Promise((resolve) => rl.question(q, (ans) => resolve(ans.trim())));

const getArg = (flag: string): string => {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1].trim() : '';
};

const run = async () => {
  if (!env.mongodbUri && !env.useInMemoryDb) {
    console.error('Missing MONGODB_URI in environment variables.');
    process.exit(1);
  }

  let email = getArg('--email') || env.seedAdmin.email;
  let password = getArg('--password') || env.seedAdmin.password;
  let name = getArg('--name') || env.seedAdmin.name || 'Store Admin';

  if (!email || !password) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    if (!email) email = await ask(rl, 'Admin email: ');
    if (!name) name = (await ask(rl, 'Admin name (default Store Admin): ')) || 'Store Admin';
    if (!password) password = await ask(rl, 'Admin password (min 8 chars): ');
    rl.close();
  }

  email = email.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Invalid email format.');
    process.exit(1);
  }
  if (!password || password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  try {
    await connectDB();
    const existing = await Admin.findOne({ email });
    if (existing) {
      console.error(`Admin with email ${email} already exists.`);
      process.exitCode = 1;
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await Admin.create({
      email,
      name,
      passwordHash,
      role: 'admin',
      active: true,
    });
    console.log(`Admin account created successfully for ${email}.`);
  } catch (err) {
    console.error('Failed to create admin:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

run();
