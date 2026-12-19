import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../src/models/User.js';

await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
try {
  // Build both replacements before removing either legacy constraint.
  await User.createIndexes();
  const indexes = await User.collection.indexes();
  for (const index of indexes) {
    const [field] = Object.keys(index.key);
    if (index.unique && Object.keys(index.key).length === 1 &&
        ['googleId', 'email'].includes(field) && index.key[field] === 1 &&
        !index.partialFilterExpression && !index.collation) {
      await User.collection.dropIndex(index.name);
    }
  }
  console.log(await User.collection.indexes());
} finally {
  await mongoose.disconnect();
}
