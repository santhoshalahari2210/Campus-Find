// Usage: npm run seed   (needs ADMIN_EMAIL and ADMIN_PASSWORD in .env). Re-runnable.
import 'dotenv/config';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Item from '../models/Item.js';

const day = (n) => new Date(Date.now() - n * 86400000);
// SAMPLE DATA: every record below is saved with isSample: true.
// Location names are clearly example locations, not verified Sai University buildings. Replace with real ones.
const seedItems = [
  ['Black Laptop Backpack', 'Bags', 'Black backpack with a red zipper pull and a laptop sleeve.', 'Central Library', 2, 'lost'],
  ['Silver Laptop', 'Electronics', 'Silver 14-inch laptop with a sticker on the lid.', 'Academic Block A', 3, 'found'],
  ['Set of Keys', 'Keys', 'Three keys on a blue carabiner with a small bell.', 'Cafeteria', 1, 'lost'],
  ['Steel Water Bottle', 'Bottles', 'Matte green steel bottle, small dent near the base.', 'Sports Complex', 4, 'found'],
  ['Wireless Headphones', 'Headphones', 'White over-ear headphones in a grey case.', 'Central Library', 5, 'lost'],
  ['Student ID Card', 'ID Cards', 'Student ID card in a clear plastic holder.', 'Main Gate', 1, 'found'],
  ['Engineering Mathematics Book', 'Books', 'Textbook with a yellow cover and highlighted pages.', 'Academic Block B', 6, 'lost'],
  ['Smartphone with Cracked Case', 'Electronics', 'Black phone in a transparent cracked case.', 'Cafeteria', 2, 'found'],
  ['Grey Hoodie', 'Clothing', 'Grey zip hoodie, size M, left on a bench.', 'Courtyard', 7, 'found'],
  ['Blue Pencil Pouch', 'Other', 'Blue zip pouch containing pens and a calculator.', 'Academic Block A', 3, 'lost'],
  ['Black Wallet', 'Other', 'Small black leather wallet, no cash.', 'Sports Complex', 8, 'lost'],
];

await mongoose.connect(process.env.MONGODB_URI);
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (ADMIN_EMAIL && ADMIN_PASSWORD) {
  const email = ADMIN_EMAIL.toLowerCase();
  if (!(await User.findOne({ email }))) {
    await User.create({ name: 'Campus Admin', email, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12), role: 'admin' });
    console.log('Admin created:', email);
  } else console.log('Admin already exists');
} else console.log('Skipping admin: set ADMIN_EMAIL and ADMIN_PASSWORD in .env');

let student = await User.findOne({ email: 'demo.student@example.com' });
if (!student) {
  const pw = crypto.randomBytes(9).toString('base64url') + '1a';
  student = await User.create({ name: 'Demo Student', email: 'demo.student@example.com', passwordHash: await bcrypt.hash(pw, 12) });
  console.log(`Demo student created: demo.student@example.com / ${pw}  (shown once)`);
}
if ((await Item.countDocuments({ reportedBy: student._id })) === 0) {
  await Item.insertMany(seedItems.map(([title, category, description, location, ago, listingType]) => ({ title, category, description, location, eventDate: day(ago), listingType, isSample: true, reportedBy: student._id })));
  console.log(`Seeded ${seedItems.length} items`);
} else console.log('Seed items already present');
await mongoose.disconnect();
