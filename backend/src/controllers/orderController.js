import Order from '../models/Order.js';
import Store from '../models/Store.js';
import Product from '../models/Product.js';
import PromoCode from '../models/PromoCode.js';
import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import { checkCutLuyPaymentStatus, generateCutLuyPayment } from '../services/cutluyService.js';
import { checkKhpayPaymentStatus, expireKhpayPayment } from '../services/khpayService.js';
import {
  validateStockAvailability,
  deductOrderStockAtomic,
  deductPaidOrderStock,
  restoreOrderStock,
  notifyLowStockIfNeeded,
} from '../utils/inventoryUtils.js';

// @desc    Create Order & Generate CutLuy KHQR Payment
// @route   POST /api/orders
// @access  Private (Customer)
const createOrderAndGenerateQR = async (req, res) => {
  try {
    const { storeId, items, totalAmount, guestInfo, deliveryPartner, deliveryFee, deliveryNote, subtotal, orderSource, paymentMethod, cashReceived, changeGiven, promoCode } = req.body;
    const isInstantCash = paymentMethod === 'CASH';

    const store = await Store.findById(storeId)
      .select('+paymentSettings.cutluyApiKey')
      .populate('plan.planId');

    if (!store || !store.isActive) {
      return res.status(404).json({ message: 'Store not found or inactive' });
    }

    const maxOrders = store.plan?.planId?.maxOrders;
    if (Number.isFinite(maxOrders)) {
      const now = new Date();
      const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
      const currentMonthOrderCount = await Order.countDocuments({
        storeId,
        createdAt: { $gte: monthStart, $lt: nextMonthStart },
      });

      if (currentMonthOrderCount >= maxOrders) {
        return res.status(403).json({ message: `Monthly order limit reached. Your plan allows up to ${maxOrders} orders per month.` });
      }
    }

    const storeCutluyKey = store.paymentSettings?.cutluyApiKey?.trim();
    const hasSubmittedBankLink = Boolean(store.paymentSettings?.cutluyPaymentLink?.trim());
    if (!isInstantCash && !storeCutluyKey && hasSubmittedBankLink) {
      return res.status(400).json({ message: 'Store payment link is waiting for Amatak admin activation.' });
    }

    const cutluyApiKey = storeCutluyKey || process.env.CUTLUY_API_KEY;
    if (!isInstantCash && !cutluyApiKey) {
      return res.status(400).json({ message: 'Store has not configured CutLuy payments yet.' });
    }
    
    const customerId = req.user ? req.user._id : null;
    const isGuest = !customerId;

    const isPOS = orderSource === 'POS';

    // SERVER-SIDE PRICE & STOCK VERIFICATION:
    // Do not trust prices sent by the client, and block orders that exceed available stock.
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Order must contain at least one item' });
    }

    const productMap = await validateStockAvailability(items);

    let verifiedSubtotal = 0;
    const verifiedItems = [];

    for (const item of items) {
      const product = productMap.get(item.productId?.toString());
      const discountPercentage = Math.min(100, Math.max(0, Number(product.discountPercentage) || 0));
      const genuinePrice = Number((product.price * (1 - discountPercentage / 100)).toFixed(2));
      verifiedSubtotal += genuinePrice * item.quantity;

      verifiedItems.push({
        ...item,
        price: genuinePrice // override whatever the user sent with genuine price
      });
    }

    // Validate and Apply Promo Code based on verified subtotal
    let discountApplied = 0;
    let finalTotalAmount = verifiedSubtotal;
    let appliedPromoCode = undefined;

    if (promoCode) {
      const promo = await PromoCode.findOne({ storeId, code: promoCode.toUpperCase() });
      if (promo && promo.isActive && (!promo.validUntil || new Date() <= promo.validUntil) && (!promo.usageLimit || promo.usedCount < promo.usageLimit)) {
        if (verifiedSubtotal >= promo.minPurchase) {
          if (promo.discountType === 'FIXED') {
            discountApplied = promo.discountValue;
          } else if (promo.discountType === 'PERCENTAGE') {
            discountApplied = (verifiedSubtotal * promo.discountValue) / 100;
          }
          if (discountApplied > verifiedSubtotal) discountApplied = verifiedSubtotal;

          finalTotalAmount = verifiedSubtotal - discountApplied;
          appliedPromoCode = promo.code;

          // Increment usage count
          promo.usedCount += 1;
          await promo.save();
        }
      }
    }

    // Add delivery fee safely
    const verifiedDeliveryFee = deliveryFee ? Number(deliveryFee) : 0;
    finalTotalAmount += verifiedDeliveryFee;

    let cashUpdatedProducts = [];
    if (isInstantCash) {
      cashUpdatedProducts = await deductOrderStockAtomic(verifiedItems);
    }

    const chargeAmountUsd = Number(finalTotalAmount.toFixed(2));
    const orderCurrency = isInstantCash ? (store.paymentSettings?.currency || 'USD') : 'USD';

    const order = new Order({
      storeId,
      customerId,
      isGuest,
      guestInfo,
      items: verifiedItems,
      totalAmount: chargeAmountUsd,
      subtotal: verifiedSubtotal,
      deliveryPartner,
      deliveryFee: deliveryFee || 0,
      deliveryNote,
      promoCode: appliedPromoCode,
      discountApplied,
      orderSource: isPOS ? 'POS' : 'ONLINE',
      paymentMethod: paymentMethod || 'KHQR',
      paymentStatus: isInstantCash ? 'PAID' : 'PENDING',
      paymentCurrency: orderCurrency,
      stockDeducted: isInstantCash,
      cashReceived: cashReceived,
      changeGiven: changeGiven,
      cashierId: isPOS ? req.user._id : undefined,
    });
    await order.save();

    if (isInstantCash) {
      await notifyLowStockIfNeeded(storeId, cashUpdatedProducts);
    }

    if (order.paymentMethod === 'CASH') {
      return res.status(201).json({
        orderId: order._id,
        totalAmount: finalTotalAmount,
        currency: order.paymentCurrency,
        status: 'PAID'
      });
    }

    const paymentData = await generateCutLuyPayment(chargeAmountUsd, order._id.toString(), {
      apiKey: cutluyApiKey,
      idempotencyKey: `amatak-order-${order._id}`,
      metadata: {
        order_id: order._id.toString(),
        store_id: store._id.toString(),
      },
    });

    order.bakongMd5 = paymentData.id;
    order.qrString = paymentData.qr_string;
    order.paymentUrl = paymentData.checkout_url;
    await order.save();

    const expiresInSeconds = paymentData.expires_at
      ? Math.max(60, Math.round((new Date(paymentData.expires_at).getTime() - Date.now()) / 1000))
      : 300;

    res.status(201).json({
      orderId: order._id,
      qrString: paymentData.qr_string,
      paymentUrl: paymentData.checkout_url,
      expiresIn: expiresInSeconds,
      md5: paymentData.id,
      totalAmount: chargeAmountUsd,
      currency: 'USD',
      status: 'PENDING',
      deepLink: paymentData.checkout_url || null
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

// @desc    Verify Order Payment
// @route   POST /api/orders/:id/verify
// @access  Public / Private (Customer)
const cancelOrderPayment = async (req, res) => {
  const { md5 } = req.body;

  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const expectedPaymentRef = order.khpayTransactionId || order.bakongMd5;
    if (!md5 || md5 !== expectedPaymentRef) {
      return res.status(403).json({ message: 'Not authorized to cancel this payment' });
    }

    if (order.paymentStatus === 'PAID') {
      return res.status(409).json({ status: 'PAID', message: 'Payment has already completed.' });
    }

    if (order.paymentStatus === 'FAILED') {
      return res.json({ status: 'FAILED' });
    }

    if (order.khpayTransactionId) {
      await expireKhpayPayment(order.khpayTransactionId);
    } else if (order.bakongMd5) {
      try {
        const store = await Store.findById(order.storeId).select('+paymentSettings.cutluyApiKey');
        const cutluyApiKey = store?.paymentSettings?.cutluyApiKey?.trim() || process.env.CUTLUY_API_KEY;
        const latest = await checkCutLuyPaymentStatus(order.bakongMd5, { apiKey: cutluyApiKey });
        if (latest.status === 'paid' || latest.status === 'approved') {
          return res.status(409).json({ status: 'PAID', message: 'Payment has already completed.' });
        }
      } catch {
        // Proceed with local cancellation if status check fails
      }
    } else {
      return res.status(400).json({ message: 'This order does not have a KHQR payment to cancel.' });
    }

    order.paymentStatus = 'FAILED';
    order.orderStatus = 'CANCELLED';
    await order.save();

    res.json({ status: 'FAILED' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

const verifyOrderPayment = async (req, res) => {
  const { md5 } = req.body;
  const orderId = req.params.id;

  try {
    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const expectedPaymentRef = order.khpayTransactionId || order.bakongMd5;
    if (!expectedPaymentRef || md5 !== expectedPaymentRef) {
      return res.status(403).json({ message: 'Invalid payment reference' });
    }

    if (order.paymentStatus === 'PAID') {
      return res.json({ status: 'PAID' });
    }

    if (order.paymentStatus === 'FAILED') {
      return res.json({ status: 'FAILED' });
    }

    let isPaid = false;
    if (order.khpayTransactionId) {
      const verificationResult = await checkKhpayPaymentStatus(order.khpayTransactionId);
      isPaid = verificationResult.paid === true
        || verificationResult.action === 'approved'
        || verificationResult.status === 'paid';

      if (isPaid) {
        const paidAmount = Number(verificationResult.amount);
        const amountMatches = Number.isFinite(paidAmount)
          && Math.round(paidAmount * 100) === Math.round(order.totalAmount * 100);
        const currencyMatches = verificationResult.currency?.toUpperCase() === order.paymentCurrency;
        if (!amountMatches || !currencyMatches) {
          return res.status(409).json({ status: 'PENDING', message: 'KHPay payment amount or currency does not match this order.' });
        }
      } else if (['expired', 'failed'].includes(verificationResult.status)) {
        order.paymentStatus = 'FAILED';
        order.orderStatus = 'CANCELLED';
        await order.save();
        return res.json({ status: 'FAILED' });
      }
    } else if (md5 || order.bakongMd5) {
      const store = await Store.findById(order.storeId).select('+paymentSettings.cutluyApiKey');
      const cutluyApiKey = store?.paymentSettings?.cutluyApiKey?.trim() || process.env.CUTLUY_API_KEY;
      const verificationResult = await checkCutLuyPaymentStatus(md5 || order.bakongMd5, { apiKey: cutluyApiKey });
      isPaid = verificationResult.status === 'paid' || verificationResult.status === 'approved';

      if (isPaid && verificationResult.amount !== undefined) {
        const paidAmount = Number(verificationResult.amount);
        const amountMatches = Number.isFinite(paidAmount)
          && Math.round(paidAmount * 100) === Math.round(order.totalAmount * 100);
        if (!amountMatches) {
          return res.status(409).json({ status: 'PENDING', message: 'CutLuy payment amount does not match this order.' });
        }
      } else if (['expired', 'failed'].includes(verificationResult.status)) {
        order.paymentStatus = 'FAILED';
        order.orderStatus = 'CANCELLED';
        await order.save();
        return res.json({ status: 'FAILED' });
      }
    }

    if (isPaid) {
      order.paymentStatus = 'PAID';
      order.orderStatus = 'PROCESSING';
      await order.save();

      // Idempotently deduct stock & send Telegram low-stock alerts
      await deductPaidOrderStock(order._id);

      // [PHASE 3] Dispatch Telegram Notification to Merchant Group
      try {
        const populatedOrder = await Order.findById(order._id).populate('items.productId', 'title');
        const store = await Store.findById(order.storeId);
        const telegramChatId = store?.telegramGroupId;
        if (telegramChatId && process.env.TELEGRAM_BOT_TOKEN) {
          let itemsList = '';
          populatedOrder.items.forEach(item => {
            const productName = item.productId?.title || 'Product';
            itemsList += `- ${item.quantity}x ${productName}\n`;
          });

          // guestInfo is always populated (even for logged-in users) from the checkout form
          const customerName = order.guestInfo?.name || 'Unknown';
          const customerPhone = order.guestInfo?.phone || 'No Phone';
          const address = order.guestInfo?.address || 'No Address';

          // Short ID to match what admin dashboard displays
          const shortId = order._id.toString().substring(0, 10).toUpperCase();

          // Payment method label
          const paymentLabel = order.paymentMethod === 'bakong_app'
            ? 'Bakong App ✅'
            : order.paymentMethod === 'CASH'
              ? 'Cash ✅'
              : order.khpayTransactionId
                ? 'KHPay KHQR ✅'
                : 'Bakong KHQR ✅';

          const message = `🛍️ *New Order Paid! (ការបញ្ជាទិញថ្មីត្រូវបានទូទាត់!)*

*Order ID:* \`${shortId}\`
*Customer:* ${customerName}
*Phone:* ${customerPhone}
*Address:* ${address}
*Delivery:* ${order.deliveryPartner || 'Standard'}
*Payment:* ${paymentLabel}

*Items:*
${itemsList}
*Total:* *$${order.totalAmount.toFixed(2)}*`;
          // Import dynamically or we could import it at the top
          const { sendTelegramNotification } = await import('../services/telegramBot.js');
          await sendTelegramNotification(telegramChatId, message);
          
          console.log(`Telegram notification sent to merchant group (${telegramChatId})`);
        } else {
          console.log(`[MOCK TELEGRAM] 🛍️ New Order Paid! (No telegramGroupId linked or no token) for store ${store?.name}`);
        }
      } catch (err) {
        console.error('Failed to send Telegram notification', err);
      }

      return res.json({ status: 'PAID' });
    }

    res.json({ status: 'PENDING' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

// @desc    Get orders for a store (Admin View)
// @route   GET /api/orders/store
// @access  Private (Store Admin)
const getOrdersForStore = async (req, res) => {
  try {
    const store = await Store.findOne({ ownerId: req.user._id });
    if (!store) {
      return res.status(404).json({ message: 'Store not found for this user' });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const filter = { storeId: store._id, paymentStatus: 'PAID' };

    const orders = await Order.find(filter)
      .populate('customerId', 'name email phone address')
      .populate('items.productId', 'title titleKm imageUrl')
      .populate('storeId', 'name contact slug branding')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await Order.countDocuments(filter);

    res.json({
      orders,
      page,
      totalPages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

// @desc    Get orders for a customer (Customer View)
// @route   GET /api/orders/customer
// @access  Private
const getCustomerOrders = async (req, res) => {
  try {
    const orders = await Order.find({ customerId: req.user._id, paymentStatus: 'PAID' })
      .populate('storeId', 'name slug')
      .populate('items.productId', 'title titleKm imageUrl price')
      .sort({ createdAt: -1 });

    res.json(orders);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

// @desc    Get order details by ID (Public for tracking)
// @route   GET /api/orders/:id
// @access  Public
const getOrderById = async (req, res) => {
  try {
    let order = await Order.findById(req.params.id)
      .populate('items.productId', 'title imageUrl price')
      .populate('storeId', 'name branding ownerId');
      
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    let isOwnerOrAdmin = false;

    // Check authorization manually since this is a public route
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      try {
        const token = req.headers.authorization.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId).select('role');
        
        if (user) {
          if (
            (order.customerId && order.customerId.toString() === user._id.toString()) ||
            (order.storeId.ownerId && order.storeId.ownerId.toString() === user._id.toString()) ||
            user.role === 'superadmin'
          ) {
            isOwnerOrAdmin = true;
          }
        }
      } catch (err) {
        // Token verification failed, treat as public/guest
      }
    }

    const orderData = order.toObject();

    // Redact sensitive info if not authorized
    if (!isOwnerOrAdmin) {
      if (orderData.guestInfo) {
        if (orderData.guestInfo.name) {
          orderData.guestInfo.name = orderData.guestInfo.name.substring(0, 1) + '*** ' + (orderData.guestInfo.name.split(' ')[1]?.[0] || '') + '***';
        }
        if (orderData.guestInfo.phone) {
          orderData.guestInfo.phone = '+855 *** *** ' + orderData.guestInfo.phone.slice(-2);
        }
        if (orderData.guestInfo.address) {
          orderData.guestInfo.address = '[HIDDEN FOR PRIVACY]';
        }
      }
      
      // Remove customerId reference
      delete orderData.customerId;
      delete orderData.khpayMerchantId;
      delete orderData.khpayTransactionId;
      delete orderData.paymentUrl;
      delete orderData.bakongMd5;
      delete orderData.qrString;
    }

    res.json(orderData);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private (Store Admin)
const updateOrderStatus = async (req, res) => {
  try {
    const { orderStatus } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const store = await Store.findOne({ ownerId: req.user._id });
    if (!store || order.storeId.toString() !== store._id.toString()) {
      return res.status(401).json({ message: 'Not authorized to update this order' });
    }

    const oldStatus = order.orderStatus;
    order.orderStatus = orderStatus;
    const updatedOrder = await order.save();

    // Restore stock if a deducted order is cancelled
    if (oldStatus !== 'CANCELLED' && orderStatus === 'CANCELLED') {
      await restoreOrderStock(order._id);
    }

    // Send Telegram Notification to Merchant Group if status changed
    if (oldStatus !== orderStatus && store.telegramGroupId && process.env.TELEGRAM_BOT_TOKEN) {
      try {
        const shortId = order._id.toString().substring(0, 10).toUpperCase();
        const customerName = order.guestInfo?.name || 'Unknown';
        
        let statusEmoji = 'ℹ️';
        if (orderStatus === 'PROCESSING') statusEmoji = '⏳';
        else if (orderStatus === 'SHIPPED') statusEmoji = '🚚';
        else if (orderStatus === 'DELIVERED') statusEmoji = '✅';
        else if (orderStatus === 'CANCELLED') statusEmoji = '❌';

        const message = `📦 *Order Status Updated!*\n\n*Order ID:* \`${shortId}\`\n*Customer:* ${customerName}\n*Status:* ${oldStatus} ➡️ *${orderStatus}* ${statusEmoji}`;
        
        const { sendTelegramNotification } = await import('../services/telegramBot.js');
        await sendTelegramNotification(store.telegramGroupId, message);
      } catch (err) {
        console.error('Failed to send Telegram status update', err);
      }
    }

    res.json(updatedOrder);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

// @desc    Simulate Webhook Payment (DEV ONLY)
// @route   POST /api/orders/:id/simulate-pay
// @access  Public
const simulateOrderPayment = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    
    order.paymentStatus = 'PAID';
    order.orderStatus = 'PROCESSING';
    await order.save();
    
    // Idempotently deduct stock when simulated
    await deductPaidOrderStock(order._id);

    // [PHASE 3] Dispatch Telegram Notification to Merchant Group (for DEV Simulation)
    try {
      const store = await Store.findById(order.storeId);
      const telegramChatId = store?.telegramGroupId;
      
      if (telegramChatId && process.env.TELEGRAM_BOT_TOKEN) {
        let itemsList = '';
        order.items.forEach(item => {
          itemsList += `- ${item.quantity}x ${item.productId ? 'Product' : 'Item'}\n`;
        });
        
        const customerName = order.isGuest ? order.guestInfo?.name : order.customerId?.name || 'Unknown';
        const customerPhone = order.isGuest ? order.guestInfo?.phone : 'No Phone';
        const address = order.isGuest ? order.guestInfo?.address : 'No Address';

        const message = `🛍️ *[TEST] New Order Paid! (ការបញ្ជាទិញថ្មីត្រូវបានទូទាត់!)*
        
*Order ID:* \`${order._id}\`
*Customer:* ${customerName}
*Phone:* ${customerPhone}
*Address:* ${address}
*Delivery:* ${order.deliveryPartner || 'Standard'}

*Items:*
${itemsList}
*Total:* *$${order.totalAmount.toFixed(2)}*`;
        const { sendTelegramNotification } = await import('../services/telegramBot.js');
        await sendTelegramNotification(telegramChatId, message);
      }
    } catch (err) {
      console.error('Failed to send Telegram notification', err);
    }
    
    res.json({ message: 'Simulated payment success' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

// @desc    Get store analytics
// @route   GET /api/orders/analytics
// @access  Private (Store Admin)
const getStoreAnalytics = async (req, res) => {
  try {
    const store = await Store.findOne({ ownerId: req.user._id });
    if (!store) {
      return res.status(404).json({ message: 'Store not found' });
    }

    const totalOrders = await Order.countDocuments({ storeId: store._id, paymentStatus: 'PAID' });
    
    const revenueResult = await Order.aggregate([
      { $match: { storeId: store._id, paymentStatus: 'PAID' } },
      { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } }
    ]);
    const totalRevenue = revenueResult.length > 0 ? revenueResult[0].totalRevenue : 0;

    // Past 7 days revenue
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const dailyRevenue = await Order.aggregate([
      { 
        $match: { 
          storeId: store._id, 
          paymentStatus: 'PAID',
          createdAt: { $gte: sevenDaysAgo }
        } 
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$totalAmount' },
          orders: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Fill in missing days
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayData = dailyRevenue.find(dr => dr._id === dateStr);
      last7Days.push({
        date: dateStr,
        shortDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        revenue: dayData ? dayData.revenue : 0,
        orders: dayData ? dayData.orders : 0
      });
    }

    res.json({
      totalOrders,
      totalRevenue,
      chartData: last7Days
    });

  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export { createOrderAndGenerateQR, cancelOrderPayment, verifyOrderPayment, getOrdersForStore, getCustomerOrders, updateOrderStatus, getOrderById, simulateOrderPayment, getStoreAnalytics };
