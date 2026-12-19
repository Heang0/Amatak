import dotenv from 'dotenv';
import SubscriptionPlan from '../models/SubscriptionPlan.js';

dotenv.config();

const seedPlans = async () => {
  try {
    // Define the preset plans
    const plans = [
      {
        name: 'Free',
        nameKm: 'ឥតគិតថ្លៃ',
        price: 0,
        durationDays: 30,
        maxCategories: 5,
        maxProducts: 20,
        maxOrders: 50,
        hasAnalytics: false,
        hasCustomDomain: false,
        hasPrioritySupport: false,
      },
      {
        name: 'Pro',
        nameKm: 'ប្រូ',
        price: 9.99,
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
        durationDays: 30,
        maxCategories: 99,
        maxProducts: 999,
        maxOrders: 999,
        hasAnalytics: true,
        hasCustomDomain: true,
        hasPrioritySupport: true,
      },
    ];

    // Upsert each plan
    for (const planData of plans) {
      const existing = await SubscriptionPlan.findOne({ name: planData.name });
      if (existing) {
        Object.assign(existing, planData);
        await existing.save();
      } else {
        await SubscriptionPlan.create(planData);
      }
    }

    console.log('Plans seeded successfully!');
    process.exit();
  } catch (error) {
    console.error('Error seeding plans:', error);
    process.exit(1);
  }
};

seedPlans();
