import Store from '../models/Store.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Order from '../models/Order.js';

// @desc    Global search across store
// @route   GET /api/store/search
// @access  Private (Store Admin)
const globalSearch = async (req, res) => {
  try {
    const { q } = req.query;
    const store = await Store.findOne({ ownerId: req.user._id }).select('_id');
    if (!store) return res.json({ success: true, data: { products: [], categories: [], orders: [] } });
    const storeId = store._id;

    if (typeof q !== 'string' || !q.trim()) {
      return res.status(200).json({ products: [], categories: [], orders: [] });
    }

    const regex = new RegExp(q.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    
    // Search Products
    const products = await Product.find({
      storeId,
      $or: [
        { title: regex },
        { titleKm: regex },
        { sku: regex }
      ]
    }).limit(5).select('_id title sku price');

    // Search Categories
    const categories = await Category.find({
      storeId,
      $or: [
        { name: regex },
        { nameKm: regex },
        { slug: regex }
      ]
    }).limit(5).select('_id name slug');

    // Search Orders
    // We can search by orderId (which might be a short ID) or customer name/phone
    const results = await Order.find({
      storeId,
      paymentStatus: 'PAID',
      orderStatus: { $ne: 'CANCELLED' },
      $or: [
        { $expr: { $regexMatch: { input: { $toString: '$_id' }, regex } } },
        { 'guestInfo.name': regex },
        { 'guestInfo.phone': regex },
      ],
    }).limit(5).select('_id guestInfo.name customerId totalAmount').populate('customerId', 'name');
    const orders = results.map(order => ({
      _id: order._id,
      totalAmount: order.totalAmount,
      customerInfo: { name: order.customerId?.name || order.guestInfo?.name },
    }));

    res.status(200).json({
      success: true,
      data: {
        products: products.map(p => ({ _id: p._id, name: p.title, sku: p.sku, price: p.price })),
        categories,
        orders
      }
    });

  } catch (error) {
    console.error('Error in globalSearch:', error);
    res.status(500).json({ success: false, message: 'Server Error during search' });
  }
}

export {
  globalSearch
}
