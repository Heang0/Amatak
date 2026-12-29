import { and, desc, eq, ne, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { orders as orderTable } from '../db/schema.ts';
import { attachOrderItems } from '../db/postgresCompat.js';

import { planUsage, transactionWindow } from '../services/storePlan.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Store from '../models/Store.js';
import { customerKey } from '../utils/customerUtils.js';

const calcGrowthPercent = (current, previous) => {
  if (!previous || previous <= 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
};

// @desc    Get store analytics summary & detailed reports
// @route   GET /api/analytics
// @access  Private (Store Admin)
export const getStoreAnalytics = async (req, res) => {
  try {
    const store = await Store.findOne({ ownerId: req.user._id });
    if (!store) {
      return res.status(404).json({ message: 'Store not found for this user' });
    }

    const storeId = store._id;
    const now = new Date();
    // The query below already selects this store's paid, non-cancelled orders.
    // Count the UTC month in the existing pass, including dates outside the chart.
    const month = transactionWindow(now);
    const [usage, orders] = await Promise.all([
      Product.countDocuments({ storeId }).then(total => planUsage(store, total, now, 0)),
      db.select({
        id: orderTable.id,
        customerId: orderTable.customerId,
        guestInfo: orderTable.guestInfo,
        createdAt: orderTable.createdAt,
        totalAmount: orderTable.totalAmount,
      })
        .from(orderTable)
        .where(and(
          eq(orderTable.storeId, storeId),
          eq(orderTable.paymentStatus, 'PAID'),
          ne(orderTable.orderStatus, 'CANCELLED')
        ))
        .orderBy(desc(orderTable.createdAt))
        .then(rows => rows.map(row => ({
          ...row, _id: row.id, items: [],
        }))),
    ]);
    const totalProducts = usage.products.used;
    const days = Math.min(usage.hasAnalytics ? 365 : 7, Math.max(1, parseInt(req.query.days) || 7));
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - days);
    const prevStartDate = new Date(startDate);
    prevStartDate.setDate(prevStartDate.getDate() - days);

    // Load items only for orders used in product statistics.
    if (usage.hasAnalytics) {
      const currentOrders = orders.filter(
        order => new Date(order.createdAt) >= startDate
      );

      for (let i = 0; i < currentOrders.length; i += 250) {
        const batch = currentOrders.slice(i, i + 250);
        const hydrated = await attachOrderItems(batch);

        hydrated.forEach((row, index) => {
          batch[index].items = row.items;
        });
      }
    }

    // Use one consistent snapshot for lifetime customers, growth, charts and sales.
    const customers = new Set();
    const daily = new Map();
    const products = new Map();
    let totalRevenue = 0, totalOrders = 0, prevRevenue = 0, prevOrders = 0;
    for (const order of orders) {
      customers.add(customerKey(order));
      const date = new Date(order.createdAt);
      if (date >= month.$gte && date < month.$lt) usage.transactions.used++;
      if (date < prevStartDate) continue;
      if (date < startDate) {
        prevRevenue += order.totalAmount;
        prevOrders++;
        continue;
      }
      totalRevenue += order.totalAmount;
      totalOrders++;
      const day = date.toISOString().slice(0, 10);
      daily.set(day, (daily.get(day) || 0) + order.totalAmount);
      if (!usage.hasAnalytics) continue;
      for (const item of order.items) {
        const product = products.get(item.productId) || {
          _id: item.productId, totalQuantitySold: 0, totalRevenueGenerated: 0,
        };
        product.totalQuantitySold += item.quantity;
        product.totalRevenueGenerated += item.price * item.quantity;
        products.set(item.productId, product);
      }
    }

    const totalCustomers = customers.size;
    const revenueGrowth = calcGrowthPercent(totalRevenue, prevRevenue);
    const ordersGrowth = calcGrowthPercent(totalOrders, prevOrders);
    const averageOrderValue = totalOrders ? totalRevenue / totalOrders : 0;
    const chartData = [];
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const date = d.toISOString().slice(0, 10);
      chartData.push({ date, shortDate: label.format(d), revenue: daily.get(date) || 0 });
    }

    // Resolve customer and product details only for records in the response.
    const recentIds = orders.slice(0, 5).map(order => order._id);
    const recentRows = recentIds.length
      ? await db.select().from(orderTable).where(and(
          eq(orderTable.storeId, storeId),
          eq(orderTable.paymentStatus, 'PAID'),
          ne(orderTable.orderStatus, 'CANCELLED'),
          inArray(orderTable.id, recentIds)
        ))
      : [];

    const recentWithItems = await attachOrderItems(recentRows);
    const recentById = new Map(recentWithItems.map(row => [
      row.id, { ...row, _id: row.id },
    ]));
    const recentOrders = recentIds
      .map(id => recentById.get(id))
      .filter(Boolean);
    const topProducts = [...products.values()]
      .sort((a, b) => b.totalQuantitySold - a.totalQuantitySold).slice(0, 10);
    await Promise.all([
      Order.populate(recentOrders, { path: 'customerId', select: 'name email' }),
      Order.populate(recentOrders, { path: 'items.productId', select: 'title imageUrl' }),
      Product.populate(topProducts, { path: '_id', select: 'title imageUrl sku price' }),
    ]);

    res.json({
      totalRevenue,
      totalOrders,
      revenueGrowth,
      ordersGrowth,
      averageOrderValue,
      totalProducts,
      totalCustomers,
      recentOrders,
      chartData,
      topProducts,
      usage,
      plan: store.plan,
      isActive: store.isActive
    });
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};
