import readline from 'readline';
import { env } from '../config/env';
import { connectDB, disconnectDB } from '../config/db';
import { Product } from '../models/Product';
import { StoreSettings } from '../models/StoreSettings';
import { Order } from '../models/Order';
import { Customer } from '../models/Customer';

const askConfirmation = async (prompt: string): Promise<boolean> => {
  if (process.argv.includes('--yes') || process.argv.includes('-y')) {
    return true;
  }
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase() === 'yes' || answer.trim().toLowerCase() === 'y');
    });
  });
};

const run = async () => {
  if (!env.mongodbUri && !env.useInMemoryDb) {
    console.error('Missing MONGODB_URI in environment variables.');
    process.exit(1);
  }

  const confirmed = await askConfirmation(
    'This will remove demo/sample products, demo banners/images, and any test orders/customers matching sample patterns from MongoDB. Type "yes" to proceed: '
  );
  if (!confirmed) {
    console.log('Cleanup cancelled.');
    process.exit(0);
  }

  try {
    await connectDB();

    const deletedProducts = await Product.deleteMany({
      $or: [
        { isSample: true },
        { name: { $regex: /^\[SAMPLE\]/i } },
        { slug: { $regex: /^sample-/i } },
      ],
    });

    // Clean legacy demo assets/banners/claims from StoreSettings if present
    const settings = await StoreSettings.findOne({ singletonKey: 'default' });
    if (settings) {
      if (settings.heroImageUrl?.includes('hero-pickle')) settings.heroImageUrl = '';
      if (settings.aboutStory?.imageUrl?.includes('about-pickles')) {
        settings.aboutStory.imageUrl = '';
      }
      settings.banners = settings.banners.filter(
        (b) =>
          !b.imageUrl?.includes('hero-pickle') &&
          !b.imageUrl?.includes('about-pickles')
      );
      if (settings.email === 'orders@arshitandhrapickles.com' || settings.email === 'arshitandhrapickles@gmail.com') {
        settings.email = '';
      }
      if (settings.contactPhone === '8884479045') {
        settings.contactPhone = '';
      }
      await settings.save();
    }

    const deletedOrders = await Order.deleteMany({
      'customer.email': { $in: ['ramesh@example.com', 'test@example.com'] },
    });
    const deletedCustomers = await Customer.deleteMany({
      email: { $in: ['ramesh@example.com', 'test@example.com'] },
    });

    console.log('Demo cleanup completed:');
    console.log(`- Removed ${deletedProducts.deletedCount} sample/demo product(s).`);
    console.log(`- Removed ${deletedOrders.deletedCount} placeholder order(s).`);
    console.log(`- Removed ${deletedCustomers.deletedCount} placeholder customer(s).`);
    console.log('- Cleaned legacy demo settings references.');
  } catch (err) {
    console.error('Cleanup failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

run();
