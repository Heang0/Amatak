import { schedulePurchaseAlerts } from './purchaseAlerts.js';
import SubscriptionPayment from '../models/SubscriptionPayment.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import Store from '../models/Store.js';

// Both the signed webhook and the merchant's status check can arrive first.
export async function confirmSubscription(payment, receipt, notify = schedulePurchaseAlerts) {
  if (!payment.md5Hash || payment.md5Hash === 'pending' ||
      String(receipt.id) !== payment.md5Hash ||
      String(receipt.reference_id) !== String(payment._id) ||
      receipt.currency?.toUpperCase() !== payment.currency ||
      !Number.isFinite(Number(receipt.amount)) || payment.amount <= 0 ||
      Math.round(Number(receipt.amount) * 100) !== Math.round(payment.amount * 100)) {
    return false;
  }
  if (payment.status === 'PAID') return true;
  const plan = await SubscriptionPlan.findById(payment.planId);
  if (!plan) throw new Error('Subscription plan not found');

  const activated = await SubscriptionPayment.db.transaction(async session => {
    const paidAt = new Date();
    const confirmed = await SubscriptionPayment.findOneAndUpdate(
      { _id: payment._id, md5Hash: payment.md5Hash, status: { $ne: 'PAID' } },
      { $set: { status: 'PAID', paidAt } },
      { session },
    );
    if (!confirmed) return false;
    const days = payment.billingCycle === 'annually' ? 365 : plan.durationDays;
    const current = await Store.lockPlan(session, payment.storeId);
    const existingEnd = new Date(current.expiresAt);
    const extend = current.isActive && current.planId === plan._id && existingEnd > paidAt;
    const expiresAt = new Date((extend ? existingEnd : paidAt).getTime() + days * 86400000);
    const result = await Store.updateOne({ _id: payment.storeId }, {
      $set: { plan: { planId: plan._id, expiresAt, isActive: true } },
    }, { session });
    if (!result.matchedCount) throw new Error('Subscription store not found');
    return true;
  });
  if (activated) notify(payment._id);
  return true;
}
