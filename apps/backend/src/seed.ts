import 'dotenv/config';
import mongoose from 'mongoose';
import { Category, Product } from './models.js';

const categories: Array<{ name: string; slug: string }> = [
  { name: 'Mutton special', slug: 'mutton-special' },
  { name: 'Mutton curry', slug: 'mutton-curry' },
  { name: 'Kebabs & tikkas', slug: 'kebabs-tikkas' },
  { name: 'Biryani & rice', slug: 'biryani-rice' },
  { name: 'Breads', slug: 'breads' },
];
const products: Array<{ name: string; slug: string; category: string; pricePaise: number }> = [
  { name: 'Sunny Special Mutton Curry', slug: 'sunny-special-mutton-curry', category: 'mutton-special', pricePaise: 44900 },
  { name: 'Mutton Rogan Josh', slug: 'mutton-rogan-josh', category: 'mutton-curry', pricePaise: 42900 },
  { name: 'Mutton Seekh Kebab', slug: 'mutton-seekh-kebab', category: 'kebabs-tikkas', pricePaise: 32900 },
  { name: 'Dum Mutton Biryani', slug: 'dum-mutton-biryani', category: 'biryani-rice', pricePaise: 38900 },
  { name: 'Garlic Naan', slug: 'garlic-naan', category: 'breads', pricePaise: 8900 },
];
async function run() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required to seed MongoDB');
  await mongoose.connect(process.env.DATABASE_URL);
  const ids = new Map<string, mongoose.Types.ObjectId>();
  for (const [sortOrder, item] of categories.entries()) {
    const category = await Category.findOneAndUpdate(
      { slug: item.slug },
      { $set: { name: item.name, slug: item.slug, sortOrder, isActive: true } },
      { upsert: true, new: true },
    );
    ids.set(item.slug, category._id);
  }
  for (const item of products) {
    await Product.findOneAndUpdate(
      { slug: item.slug },
      { $set: { name: item.name, slug: item.slug, category: ids.get(item.category), pricePaise: item.pricePaise, description: 'Freshly prepared Punjabi favourite.', isAvailable: true, isFeatured: true } },
      { upsert: true, new: true },
    );
  }
  console.log('Seed data upserted');
  await mongoose.disconnect();
}
run().catch(async error => { console.error(error); await mongoose.disconnect(); process.exit(1); });
