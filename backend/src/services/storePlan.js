import SubscriptionPlan from '../models/SubscriptionPlan.js';
import Order from '../models/Order.js';
import Category from '../models/Category.js';

export function activePaidPlan(subscription, plan, now = new Date()) {
  return Boolean(plan?.price > 0 && subscription?.isActive &&
    new Date(subscription.expiresAt).getTime() > now.getTime());
}

// Resolve on every request so expiry never depends on a scheduler or overwrites a renewal.
const loadFreePlan = () => SubscriptionPlan.findOne({ name: 'Free', price: 0 });

// One lazy lookup per store-list request. Never cache plan changes across requests.
export function plansForStores(stores, now = new Date()) {
  let fallback;
  const free = () => (fallback ??= Promise.resolve(loadFreePlan()));
  return Promise.all(stores.map(store => storePlan(store, now, free)));
}

export async function storePlan(store, now = new Date(), free = loadFreePlan) {
  const subscription = store.plan;
  const ref = subscription?.planId;
  const assigned = typeof ref === 'string' ? await SubscriptionPlan.findById(ref) : ref;
  const paid = activePaidPlan(subscription, assigned, now);
  const plan = (paid || assigned?.price === 0) ? assigned : await free();
  if (!plan) throw new Error('Free plan is missing');
  const expiresAt = paid ? new Date(subscription.expiresAt) : null;
  return {
    plan, expiresAt,
    expired: Boolean(assigned?.price > 0 && new Date(subscription.expiresAt) <= now),
    daysLeft: paid ? Math.ceil((expiresAt - now) / 86400000) : null,
  };
}

export function transactionWindow(now) {
  const year = now.getUTCFullYear(), month = now.getUTCMonth();
  return { $gte: new Date(Date.UTC(year, month, 1)), $lt: new Date(Date.UTC(year, month + 1, 1)) };
}

export function monthlyTransactions(storeId, now = new Date()) {
  return Order.countDocuments({
    storeId, paymentStatus: 'PAID', orderStatus: { $ne: 'CANCELLED' },
    createdAt: transactionWindow(now),
  });
}

export async function planUsage(store, productCount, now = new Date(), transactionCount = monthlyTransactions(store._id, now)) {
  const [{ plan, ...status }, categories, transactions] = await Promise.all([
    storePlan(store, now), Category.countDocuments({ storeId: store._id }), transactionCount,
  ]);
  return {
    ...status, hasAnalytics: plan.hasAnalytics, name: plan.name, nameKm: plan.nameKm,
    categories: { used: categories, limit: plan.maxCategories },
    products: { used: productCount, limit: plan.maxProducts },
    transactions: { used: transactions, limit: plan.maxOrders },
  };
}
