import { planUsage } from '../services/storePlan.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Store from '../models/Store.js';
import { aggregateStoreCustomers } from '../utils/customerUtils.js';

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

    // Determine the date range from query, default to 7 days
    const totalProducts = await Product.countDocuments({ storeId: store._id });
    const usage = await planUsage(store, totalProducts);
    const days = Math.min(usage.hasAnalytics ? 365 : 7, Math.max(1, parseInt(req.query.days) || 7));
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const prevStartDate = new Date(startDate);
    prevStartDate.setDate(prevStartDate.getDate() - days);

    // 1. Calculate Total Revenue (Only PAID, non-cancelled orders in the date range)
    const paidOrders = await Order.find({
      storeId: store._id,
      paymentStatus: 'PAID',
      orderStatus: { $ne: 'CANCELLED' },
      createdAt: { $gte: startDate }
    });

    const prevPaidOrders = await Order.find({
      storeId: store._id,
      paymentStatus: 'PAID',
      orderStatus: { $ne: 'CANCELLED' },
      createdAt: { $gte: prevStartDate, $lt: startDate }
    }).select('totalAmount');

    const totalRevenue = paidOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const prevRevenue = prevPaidOrders.reduce((sum, order) => sum + order.totalAmount, 0);

    // 2. Total Orders Count (Only PAID, non-cancelled in the date range)
    const totalOrders = paidOrders.length;
    const revenueGrowth = calcGrowthPercent(totalRevenue, prevRevenue);
    const ordersGrowth = calcGrowthPercent(totalOrders, prevPaidOrders.length);

    // Average Order Value (AOV)
    const averageOrderValue = totalOrders > 0 ? (totalRevenue / totalOrders) : 0;

    // 3. Total Unique Customers (Lifetime, matching /admin/customers)
    const customers = await aggregateStoreCustomers(store._id);
    const totalCustomers = customers.length;

    // 4. 5 Most Recent Orders (Only PAID, non-cancelled)
    const recentOrders = await Order.find({
      storeId: store._id,
      paymentStatus: 'PAID',
      orderStatus: { $ne: 'CANCELLED' },
    })
      .populate('customerId', 'name email')
      .populate('items.productId', 'title imageUrl')
      .sort({ createdAt: -1 })
      .limit(5);

    // 5. Chart Data (Group by date over the selected period)
    const dailyRevenue = await Order.aggregate([
      {
        $match: {
          storeId: store._id,
          paymentStatus: 'PAID',
          orderStatus: { $ne: 'CANCELLED' },
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$totalAmount' }
        }
      }
    ]);

    const chartData = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayData = dailyRevenue.find(dr => dr._id === dateStr);
      chartData.push({
        date: dateStr,
        shortDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        revenue: dayData ? dayData.revenue : 0,
      });
    }

    // 6. Top Selling Products (Aggregation pipeline using items.quantity)
    const topProductsRaw = usage.hasAnalytics ? await Order.aggregate([
      {
        $match: {
          storeId: store._id,
          paymentStatus: 'PAID',
          orderStatus: { $ne: 'CANCELLED' },
          createdAt: { $gte: startDate }
        }
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          totalQuantitySold: { $sum: '$items.quantity' },
          totalRevenueGenerated: { $sum: { $multiply: ['$items.quantity', '$items.price'] } }
        }
      },
      { $sort: { totalQuantitySold: -1 } },
      { $limit: 10 }
    ]) : [];

    // Populate top products details
    const topProducts = await Product.populate(topProductsRaw, { path: '_id', select: 'title imageUrl sku price' });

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
