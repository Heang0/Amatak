import { db, sql } from '../db/index.ts';
import { subscriptionPlans } from '../db/schema.ts';

const plans = [
  {
    name: 'Free',
    nameKm: 'ឥតគិតថ្លៃ',
    price: 0,
    annualDiscountPercentage: 0,
    durationDays: 30,
    maxCategories: 5,
    maxProducts: 20,
    maxOrders: 50,
    hasAnalytics: true,
    hasCustomDomain: false,
    hasPrioritySupport: false,
  },
  {
    name: 'Pro',
    nameKm: 'ប្រូ',
    price: 5.99,
    annualDiscountPercentage: 20,
    durationDays: 30,
    maxCategories: 20,
    maxProducts: 99,
    maxOrders: 100,
    hasAnalytics: true,
    hasCustomDomain: false,
    hasPrioritySupport: false,
  },
  {
    name: 'Premium',
    nameKm: 'ព្រីមៀម',
    price: 29.99,
    annualDiscountPercentage: 30,
    durationDays: 30,
    maxCategories: 99,
    maxProducts: 999,
    maxOrders: 999,
    hasAnalytics: true,
    hasCustomDomain: true,
    hasPrioritySupport: true,
  },
];

// Only bootstrap an empty catalog. Never reset a merchant's edited prices.
try {
  await db.transaction(async tx => {
    await tx.execute('LOCK TABLE subscription_plans IN SHARE ROW EXCLUSIVE MODE');
    const existing = await tx.select({ id: subscriptionPlans.id }).from(subscriptionPlans).limit(1);
    if (existing.length) {
      console.log('Existing plans left unchanged.');
      return;
    }
    await tx.insert(subscriptionPlans).values(plans);
  });
} finally {
  await sql.end();
}
