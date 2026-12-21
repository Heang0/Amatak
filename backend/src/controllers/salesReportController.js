import { storePlan } from '../services/storePlan.js';
import Store from '../models/Store.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';

const DAY = 86400000;
const OFFSET = 7 * 3600000;
const dateLabel = ms => new Date(ms + OFFSET).toISOString().slice(0, 10);

export function reportPeriod(days, now = Date.now()) {
  const today = Math.floor((now + OFFSET) / DAY) * DAY - OFFSET;
  const start = today - (days - 1) * DAY;
  return {
    start: new Date(start),
    previous: new Date(start - days * DAY),
    end: new Date(now),
    dates: Array.from({ length: days }, (_, i) => dateLabel(start + i * DAY)),
  };
}

export function customPeriod(from, to, now = Date.now()) {
  const valid = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
    && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
  if (!valid(from) || !valid(to) || to > dateLabel(now) || from > to) return null;
  const days = (Date.parse(to) - Date.parse(from)) / DAY + 1;
  if (days > 365) return null;
  return reportPeriod(days, Math.min(now, Date.parse(to) + DAY - OFFSET - 1));
}

export async function getSalesReport(req, res) {
  const preset = Number(req.query.days || 7);
  const period = req.query.from !== undefined || req.query.to !== undefined
    ? customPeriod(req.query.from, req.query.to)
    : [7,30,90,365].includes(preset) ? reportPeriod(preset) : null;
  if (!period) return res.status(400).json({ message: 'Invalid period' });
  const days = period.dates.length;
  const currency = req.query.currency || 'USD';
  if (!['USD', 'KHR'].includes(currency)) return res.status(400).json({ message: 'Invalid currency' });
  try {
    const store = await Store.findOne({ ownerId: req.user._id }).select('name branding.logoUrl plan').lean();
    if (!store) return res.status(404).json({ message: 'Store not found' });
    if (!(await storePlan(store)).plan.hasAnalytics) {
      return res.status(403).json({ code: 'PLAN_ANALYTICS', message: 'Advanced analytics requires a plan upgrade.' });
    }
    delete store.plan;
    const { start, previous, end, dates } = period;
    const current = { $match: { createdAt: { $gte: start } } };
    const [result] = await Order.aggregate([
      { $match: {
        storeId: store._id, paymentStatus: 'PAID', orderStatus: { $ne: 'CANCELLED' },
        paymentCurrency: currency === 'USD' ? { $in: ['USD', null] } : 'KHR',
        createdAt: { $gte: previous, $lte: end },
      } },
      { $facet: {
        daily: [current, { $group: {
          _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'Asia/Phnom_Penh' } },
          revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 },
          units: { $sum: { $sum: '$items.quantity' } },
          pos: { $sum: { $cond: [{ $eq: ['$orderSource', 'POS'] }, '$totalAmount', 0] } },
          fees: { $sum: '$deliveryFee' }, discounts: { $sum: '$discountApplied' },
        } }],
        previous: [{ $match: { createdAt: { $lt: start } } }, { $group: {
          _id: null, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 },
          units: { $sum: { $sum: '$items.quantity' } },
        } }],
        products: [current, { $unwind: '$items' }, { $group: {
          _id: '$items.productId', units: { $sum: '$items.quantity' },
          sales: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        } }, { $sort: { units: -1, sales: -1, _id: 1 } }, { $limit: 10 }],
      } },
    ]);
    const rows = new Map(result.daily.map(row => [row._id, row]));
    const products = await Product.find({
      storeId: store._id, _id: { $in: result.products.map(p => p._id) },
    }).select('title titleKm sku imageUrl').lean();
    const byId = new Map(products.map(p => [String(p._id), p]));
    res.json({
      store, currency, days, generatedAt: new Date(),
      previous: result.previous[0] || { revenue: 0, orders: 0, units: 0 },
      daily: dates.map(date => {
        const row = rows.get(date);
        return { date, revenue: row?.revenue || 0, orders: row?.orders || 0, units: row?.units || 0,
          pos: row?.pos || 0, fees: row?.fees || 0, discounts: row?.discounts || 0 };
      }),
      products: result.products.map(p => ({ ...p, ...byId.get(String(p._id)) })),
    });
  } catch (error) {
    console.error('Sales report failed:', error.message);
    res.status(500).json({ message: 'Unable to load sales report' });
  }
}
