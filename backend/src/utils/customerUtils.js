import Order from '../models/Order.js';

const normalizePhone = (phone = '') => phone.replace(/[\s\-().]/g, '').trim();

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
    let key;
    let name;
    let email = '';
    let phone = '';
    let address = order.guestInfo?.address || '';
    let isGuest = false;
    let joinedAt = order.createdAt;

    if (order.customerId) {
      key = `user:${order.customerId._id.toString()}`;
      name = order.customerId.name || order.guestInfo?.name || 'Customer';
      email = order.customerId.email || '';
      phone = order.customerId.phone || order.guestInfo?.phone || '';
      isGuest = false;
      joinedAt = order.customerId.createdAt || order.createdAt;
    } else {
      const rawPhone = order.guestInfo?.phone || '';
      const cleanPhone = normalizePhone(rawPhone);
      const rawName = (order.guestInfo?.name || '').trim();
      const isWalkIn = !cleanPhone && (!rawName || rawName.toLowerCase() === 'walk-in customer');

      if (cleanPhone) {
        key = `guest-phone:${cleanPhone}`;
      } else if (isWalkIn) {
        // Keep anonymous POS walk-in orders separate instead of merging unrelated buyers
        key = `guest-order:${order._id.toString()}`;
      } else {
        key = `guest-name:${rawName.toLowerCase()}`;
      }

      name = rawName || 'Guest Customer';
      phone = rawPhone;
      isGuest = true;
      joinedAt = order.createdAt;
    }

    const orderSummary = {
      _id: order._id,
      totalAmount: order.totalAmount,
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
      existing.totalSpent += Number(order.totalAmount || 0);
      if (!existing.phone && phone) existing.phone = phone;
      if (!existing.address && address) existing.address = address;
      if (new Date(order.createdAt) > new Date(existing.lastOrderAt)) {
        existing.lastOrderAt = order.createdAt;
      }
      if (new Date(order.createdAt) < new Date(existing.joinedAt)) {
        existing.joinedAt = order.createdAt;
      }
      if (existing.recentOrders.length < 10) {
        existing.recentOrders.push(orderSummary);
      }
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
        totalSpent: Number(order.totalAmount || 0),
        recentOrders: [orderSummary],
      });
    }
  }

  return Array.from(customerMap.values()).sort((a, b) => b.totalSpent - a.totalSpent);
};
