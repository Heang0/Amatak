// Only the transaction winning PENDING -> FAILED can return a promo use.
// A late settlement stays cancelled for manual review, never auto-fulfilled.
export async function failUnpaid(Order, PromoCode, id) {
  return Order.db.transaction(async session => {
    const failed = await Order.findOneAndUpdate(
      { _id: id, paymentStatus: 'PENDING' },
      { $set: { paymentStatus: 'FAILED', orderStatus: 'CANCELLED', paymentCheckAt: null } },
      { new: true, session }
    );
    if (!failed?.promoClaimId) return failed;
    // A deleted promotion has no counter. Never match a replacement by code.
    const returned = await PromoCode.findOneAndUpdate(
      { _id: failed.promoClaimId, storeId: failed.storeId, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } }, { session }
    );
    if (!returned) console.warn('Promotion counter missing or already zero:', id);
    return failed;
  });
}

export async function reconcileReceipt(order, receipt, fail, confirm) {
  if (!order.bakongMd5 || order.khpayTransactionId || order.paymentStatus !== 'PENDING' ||
      order.paymentMethod !== 'KHQR' || order.inventoryState != null || order.stockDeducted ||
      order.orderStatus !== 'PENDING') return 'skip';
  if (!receipt || String(receipt.id) !== String(order.bakongMd5) ||
      String(receipt.reference_id) !== String(order._id)) return 'mismatch';
  if (['expired', 'failed'].includes(receipt.status)) {
    await fail(order._id);
    return 'terminal';
  }
  if (receipt.status === 'pending') return 'pending';
  if (!['paid', 'approved'].includes(receipt.status)) return 'unknown';
  const amount = Number(receipt.amount);
  if (!Number.isFinite(amount) || amount <= 0 ||
      Math.round(amount * 100) !== Math.round(order.totalAmount * 100) ||
      String(receipt.currency).toUpperCase() !== order.paymentCurrency) return 'mismatch';
  await confirm(order);
  return 'terminal';
}
