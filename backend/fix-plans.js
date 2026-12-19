import 'dotenv/config';
import connectDB from './src/config/db.js';
import Store from './src/models/Store.js';
import SubscriptionPlan from './src/models/SubscriptionPlan.js';

await connectDB();
const freePlan = await SubscriptionPlan.findOne({ price: 0 });
if (!freePlan) throw new Error('No free plan found');
const stores = await Store.find({});
for (const store of stores) {
  if (!store.plan?.planId) {
    const expiresAt = new Date(Date.now() + freePlan.durationDays * 86400000);
    store.plan = { planId: freePlan._id, expiresAt, isActive: true };
    await store.save();
  }
}
console.log(`Checked ${stores.length} stores`);
