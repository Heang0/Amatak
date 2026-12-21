import Order from '../models/Order.js';

const normalizePhone = (phone = '') => phone.replace(/[\s\-().]/g, '').trim();

// Accept both raw references (dashboard) and populated customers (customer list).
export function customerKey(order) {
  if (order.customerId) return 'user:' + (order.customerId._id ?? order.customerId);
  const phone = normalizePhone(order.guestInfo?.phone || '');
  if (phone) return 'guest-phone:' + phone;
  const name = (order.guestInfo?.name || '').trim().toLowerCase();
  return !name || name === 'walk-in customer' ? 'guest-order:' + order._id : 'guest-name:' + name;
}

/**
 * Aggregate unique store customers (registered + guest) from PAID, non-cancelled orders.
 * Shared by getStoreCustomers and store analytics.
 */
export const aggregateStoreCustomers = async (storeId) => {
  const orders = await Order.find({
    storeId,
    paymentStatus: 'PAID',
    orderStatus: { $ne: 'CANCELLED' },
  })
    .populate('customerId', 'name email phone profilePic createdAt')
    .sort({ createdAt: -1 });

  const customerMap = new Map();

  for (const order of orders) {
    const key = customerKey(order);
    let name;
    let email = '';
    let phone = '';
    let address = order.guestInfo?.address || '';
    let isGuest = false;
    let joinedAt = order.createdAt;

    if (order.customerId) {
      name = order.customerId.name || order.guestInfo?.name || 'Customer';
      email = order.customerId.email || '';
      phone = order.customerId.phone || order.guestInfo?.phone || '';
      isGuest = false;
      joinedAt = order.customerId.createdAt || order.createdAt;
    } else {
      const rawPhone = order.guestInfo?.phone || '';
      const rawName = (order.guestInfo?.name || '').trim();
      name = rawName || 'Guest Customer';
      phone = rawPhone;
      isGuest = true;
      joinedAt = order.createdAt;
    }

    const orderSummary = {
      _id: order._id,
      totalAmount: order.totalAmount,
      currency: order.paymentCurrency || 'USD',
      orderStatus: order.orderStatus,
      paymentMethod: order.paymentMethod,
      orderSource: order.orderSource,
      itemCount: Array.isArray(order.items)
        ? order.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
        : 0,
      createdAt: order.createdAt,
    };

    if (customerMap.has(key)) {
      const existing = customerMap.get(key);
      existing.totalOrders += 1;
      if (orderSummary.currency === 'KHR') existing.spentKHR += Number(order.totalAmount || 0);
      else existing.totalSpent += Number(order.totalAmount || 0);
      if (!existing.phone && phone) existing.phone = phone;
      if (!existing.address && address) existing.address = address;
      if (new Date(order.createdAt) > new Date(existing.lastOrderAt)) {
        existing.lastOrderAt = order.createdAt;
      }
      if (new Date(order.createdAt) < new Date(existing.joinedAt)) {
        existing.joinedAt = order.createdAt;
      }
      existing.recentOrders.push(orderSummary);
    } else {
      customerMap.set(key, {
        id: key,
        name,
        email,
        phone,
        address,
        isGuest,
        joinedAt,
        lastOrderAt: order.createdAt,
        totalOrders: 1,
        totalSpent: orderSummary.currency === 'USD' ? Number(order.totalAmount || 0) : 0,
        spentKHR: orderSummary.currency === 'KHR' ? Number(order.totalAmount || 0) : 0,
        recentOrders: [orderSummary],
      });
    }
  }

  return Array.from(customerMap.values()).sort((a, b) => b.totalSpent - a.totalSpent);
};
