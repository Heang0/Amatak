import { paidOrderPage } from '../db/storePages.js';
import { storePlan, monthlyTransactions } from '../services/storePlan.js';
import {orderStatusEnum} from '../db/schema.ts';
import { authenticate, tokenStoreId } from '../utils/generateToken.js';
import { storeTelegramIdentity } from '../services/storeTelegramIdentity.js';
import { confirmPaidOrder, notifyNewOrder, notifyOrder } from '../services/orderNotifications.js';
import Order from '../models/Order.js';
import Store from '../models/Store.js';
import Product from '../models/Product.js';
import { failUnpaid } from '../services/pendingPayment.js';
import PromoCode from '../models/PromoCode.js';
import User from '../models/User.js';
import { openKey } from '../utils/merchantKeys.js';
import { checkCutLuyPaymentStatus, generateCutLuyPayment } from '../services/cutluyService.js';
import { checkKhpayPaymentStatus, expireKhpayPayment } from '../services/khpayService.js';
import {
  validateStockAvailability,
  reserveOrderInventory,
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
    const isCashPayment = paymentMethod === 'CASH';

    const store = await Store.findById(storeId)
      .select('+paymentSettings.cutluyApiKey');

    if (!store || !store.isActive) {
      return res.status(404).json({ message: 'Store not found or inactive' });
    }

    const customerId = req.user ? req.user._id : null;
    const isGuest = !customerId;

    const isPOS = orderSource === 'POS';

    // Require authenticated customers for online purchases.
    if (!isPOS && !customerId) {
      return res.status(401).json({
        code: 'CUSTOMER_LOGIN_REQUIRED',
        message: 'Please sign in to place an order.'
      });
    }

    if (!isPOS && req.user?.role !== 'customer') {
      return res.status(403).json({
        code: 'CUSTOMER_ACCOUNT_REQUIRED',
        message: 'Please use a customer account to place an order.'
      });
    }
    if (isPOS && (!customerId || !store.ownerId || String(store.ownerId) !== String(req.user._id))) {
      return res.status(403).json({ message: 'Only the store owner can record POS sales' });
    }
    if (!isPOS && req.user?.role === 'customer' && req.authStoreId && String(req.authStoreId) !== String(store._id)) {
      return res.status(403).json({
        code: 'STORE_SESSION_MISMATCH',
        message: 'Please sign in to this store to place an order.',
      });
    }

    // After authorization, resolve the plan ID and read the live quota concurrently.
    // Preserve the original validation order for cash and POS orders.
    const now = new Date();
    const [{ plan }, paidCount] = await Promise.all([
      storePlan(store, now),
      isPOS || isCashPayment ? null : monthlyTransactions(storeId, now),
    ]);
    const freePlanOrder = !isPOS && !(plan.price > 0);
    const isInstantCash = isCashPayment && isPOS;
    if (isCashPayment && !isPOS && !freePlanOrder) {
      return res.status(403).json({ message: 'Cash payments can only be recorded by the store owner.' });
    }
    if (freePlanOrder && (!store.telegramGroupId || !process.env.TELEGRAM_BOT_TOKEN)) {
      return res.status(400).json({
        code: 'FREE_PLAN_TELEGRAM_REQUIRED',
        message: 'The store must connect Telegram notifications before accepting orders.',
      });
    }
    const { maxOrders } = plan;
    if ((paidCount ?? await monthlyTransactions(storeId, now)) >= maxOrders) {
      return res.status(403).json({ message: 'Monthly paid order limit reached (' + maxOrders + ').' });
    }

    const storeCutluyKey = openKey(store.paymentSettings?.cutluyApiKey,storeId)?.trim();
    const hasSubmittedBankLink = Boolean(store.paymentSettings?.cutluyPaymentLink?.trim());
    if (!freePlanOrder && !isInstantCash && !storeCutluyKey && hasSubmittedBankLink) {
      return res.status(400).json({ message: 'Store payment link is waiting for Amatak admin activation.' });
    }

    const cutluyApiKey = storeCutluyKey || process.env.CUTLUY_API_KEY;
    if (!freePlanOrder && !isInstantCash && !cutluyApiKey) {
      return res.status(400).json({ message: 'This store has not set up online payments yet.' });
    }
    
    // SERVER-SIDE PRICE & STOCK VERIFICATION:
    // Do not trust prices sent by the client, and block orders that exceed available stock.
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Order must contain at least one item' });
    }

    if (items.length > 100 || items.some(i => !i || typeof i.productId !== 'string' || !Number.isSafeInteger(i.quantity) || i.quantity < 1 || i.quantity > 10000)) {
      return res.status(400).json({message:'Invalid order items'});
    }
    if (!Number.isFinite(Number(deliveryFee ?? 0)) || Number(deliveryFee) < 0) return res.status(400).json({message:'Invalid delivery fee'});
    const productMap = await validateStockAvailability(items);

    let verifiedSubtotal = 0;
    const verifiedItems = [];

    for (const item of items) {
      const product = productMap.get(item.productId?.toString());
      if (!product || product.storeId !== store.id) return res.status(400).json({message:'Invalid product for store'});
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
    let appliedPromotion;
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

          appliedPromotion = promo;
        }
      }
    }

    // Add delivery fee safely
    const shipping = store.deliverySettings || {};
    const free = shipping.isFreeDeliveryEnabled && shipping.freeDeliveryThreshold > 0 && verifiedSubtotal >= shipping.freeDeliveryThreshold;
    const verifiedDeliveryFee = isPOS ? Number(deliveryFee || 0) : free ? 0 : Number(shipping.standardDeliveryFee || 0);
    if (verifiedDeliveryFee < 0 || !Number.isFinite(verifiedDeliveryFee)) return res.status(400).json({message:'Invalid store delivery settings'});
    finalTotalAmount += verifiedDeliveryFee;

    if (!Number.isFinite(finalTotalAmount) || finalTotalAmount <= 0) return res.status(400).json({message:'Invalid order total'});
    let cashUpdatedProducts = [];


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
      deliveryFee: verifiedDeliveryFee,
      deliveryNote,
      promoCode: appliedPromoCode,
      promoClaimId: appliedPromotion?.id ?? null,
      discountApplied,
      orderSource: isPOS ? 'POS' : 'ONLINE',
      paymentMethod: freePlanOrder ? 'CASH' : paymentMethod || 'KHQR',
      paymentStatus: isInstantCash ? 'PAID' : 'PENDING',
      paymentCurrency: orderCurrency,
      stockDeducted: isInstantCash,
      cashReceived: cashReceived,
      changeGiven: changeGiven,
      cashierId: isPOS ? req.user._id : undefined,
    });
    await Order.db.transaction(async session => {
      if (appliedPromotion) {
        const filter = {_id:appliedPromotion.id,storeId,isActive:true};
        if (appliedPromotion.usageLimit) filter.usedCount = {$lt:appliedPromotion.usageLimit};
        const claimed = await PromoCode.findOneAndUpdate(filter,{$inc:{usedCount:1}},{session});
        if (!claimed) throw Object.assign(Error('Promotion unavailable'),{statusCode:409});
      }
      if (isInstantCash) {
        const inventory = await reserveOrderInventory(verifiedItems, storeId, session);
        cashUpdatedProducts = inventory.products;
        order.inventoryState = 'DEDUCTED';
        order.inventoryDeductions = inventory.deductions;
        order.stockDeducted = true;
      }
      await order.save(session);
    });

    if (isInstantCash) {
      await notifyLowStockIfNeeded(storeId, cashUpdatedProducts);
    }

    if (freePlanOrder) {
      notifyNewOrder(order);
      return res.status(201).json({
        orderId: order._id,
        totalAmount: chargeAmountUsd,
        currency: order.paymentCurrency,
        status: 'PENDING',
        freePlanOrder: true,
      });
    }

    if (isInstantCash) {
      notifyOrder(order, true);
      return res.status(201).json({
        orderId: order._id,
        totalAmount: finalTotalAmount,
        currency: order.paymentCurrency,
        status: 'PAID'
      });
    }

    let paymentData;
    try {
      paymentData = await generateCutLuyPayment(chargeAmountUsd, order._id.toString(), {
        apiKey: cutluyApiKey,
        idempotencyKey: `amatak-order-${order._id}`,
        metadata: {
          order_id: order._id.toString(),
          store_id: store._id.toString(),
        },
      });
    } catch (paymentError) {
      if (order.inventoryState === 'RESERVED') {
        console.error('Reserved payment requires reconciliation:', order._id);
        return res.status(503).json({
          orderId: order._id,
          status: 'PENDING',
          message: 'Payment creation could not be confirmed. Contact the store before retrying.'
        });
      }

      await failPendingPayment(order._id);
      console.error('CutLuy payment creation failed for order:', order._id, paymentError.message);
      const status = paymentError.statusCode === 400 ? 400 : 502;
      const safeMessage = paymentError.statusCode === 400 && /minimum/i.test(paymentError.message || '')
        ? paymentError.message
        : 'Unable to start online payment right now. Please try again or contact the store.';
      return res.status(status).json({ message: safeMessage });
    }

    // This timestamp schedules a status check, never a local payment verdict.
    const expiryMs = Date.parse(paymentData.expires_at);
    order.paymentCheckAt = new Date(Number.isFinite(expiryMs) ? expiryMs + 30000 : Date.now() + 330000);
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
    res.status(error.statusCode || 500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Verify Order Payment
// @route   POST /api/orders/:id/verify
// @access  Public / Private (Customer)
const failPendingPayment = id => failUnpaid(Order, PromoCode, id);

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
        const cutluyApiKey = openKey(store?.paymentSettings?.cutluyApiKey,order.storeId)?.trim() || process.env.CUTLUY_API_KEY;
        const latest = await checkCutLuyPaymentStatus(order.bakongMd5, { apiKey: cutluyApiKey });
        if (String(latest.id) !== String(order.bakongMd5) ||
            String(latest.reference_id) !== String(order._id)) {
          return res.status(409).json({ status: 'PENDING', message: 'Payment reference could not be verified.' });
        }

        // Allow local cancellation of an unpaid active payment.
        // Verified late settlements require merchant reconciliation.
        if (!['pending', 'paid', 'approved', 'expired', 'failed'].includes(latest.status)) {
          return res.status(409).json({ status: 'PENDING', message: 'Could not confirm payment state.' });
        }

        if (latest.status === 'paid' || latest.status === 'approved') {
          return res.status(409).json({ status: 'PAID', message: 'Payment has already completed.' });
        }
      } catch {
        return res.status(503).json({message:'Could not confirm payment state'});
      }
    } else {
      return res.status(400).json({ message: 'This order does not have a KHQR payment to cancel.' });
    }

    if (!await failPendingPayment(order._id)) return res.json({ status: (await Order.findById(order._id)).paymentStatus });

    res.json({ status: 'FAILED' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: 'Request could not be completed', requestId: req.requestId });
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

    // Recheck failed payments to detect verified late settlements.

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
          return res.status(409).json({ status: 'PENDING', message: 'Payment amount or currency does not match this order.' });
        }
      } else if (['expired', 'failed'].includes(verificationResult.status)) {
        if (!await failPendingPayment(order._id)) return res.json({ status: (await Order.findById(order._id)).paymentStatus });
        return res.json({ status: 'FAILED' });
      }
    } else if (md5 || order.bakongMd5) {
      const store = await Store.findById(order.storeId).select('+paymentSettings.cutluyApiKey');
      const cutluyApiKey = openKey(store?.paymentSettings?.cutluyApiKey,order.storeId)?.trim() || process.env.CUTLUY_API_KEY;
      const verificationResult = await checkCutLuyPaymentStatus(md5 || order.bakongMd5, { apiKey: cutluyApiKey });
      if (String(verificationResult.id) !== String(order.bakongMd5) ||
          String(verificationResult.reference_id) !== String(order._id)) {
        return res.status(409).json({
          status: order.paymentStatus,
          message: 'Payment reference could not be verified.'
        });
      }

      isPaid = verificationResult.status === 'paid' || verificationResult.status === 'approved';

      if (isPaid) {
        const paidAmount = Number(verificationResult.amount);
        const amountMatches = Number.isFinite(paidAmount)
          && Math.round(paidAmount * 100) === Math.round(order.totalAmount * 100);
        if (!amountMatches || verificationResult.currency?.toUpperCase() !== order.paymentCurrency ||
            String(verificationResult.id) !== order.bakongMd5 || String(verificationResult.reference_id) !== String(order._id)) {
          return res.status(409).json({ status: 'PENDING', message: 'The payment amount does not match this order.' });
        }
      } else if (['expired', 'failed'].includes(verificationResult.status)) {
        if (!await failPendingPayment(order._id)) return res.json({ status: (await Order.findById(order._id)).paymentStatus });
        return res.json({ status: 'FAILED' });
      }
    }

    if (isPaid) {
      await confirmPaidOrder(order);
      const confirmedOrder = await Order.findById(order._id);

      if (confirmedOrder?.paymentStatus !== 'PAID') {
        return res.status(409).json({
          status: confirmedOrder?.paymentStatus || 'PENDING',
          message: 'Payment requires reconciliation. Please contact the store.'
        });
      }

      return res.json({ status: 'PAID' });
    }

    const currentOrder = await Order.findById(order._id);
    res.json({
      status: currentOrder?.paymentStatus || 'PENDING'
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: 'Request could not be completed', requestId: req.requestId });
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

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    if (!Number.isSafeInteger(page * limit)) return res.status(400).json({ message: 'Invalid page' });

    const { orders, total } = await paidOrderPage(store._id, page, limit);
    await Promise.all([
      Order.populate(orders, { path: 'customerId', select: 'name email phone address' }),
      Order.populate(orders, { path: 'items.productId', select: 'title titleKm imageUrl' }),
      Order.populate(orders, { path: 'storeId', select: 'name contact slug branding' }),
    ]);

    res.json({
      orders,
      page,
      totalPages: Math.ceil(total / limit),
      total
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Get orders for a customer (Customer View)
// @route   GET /api/orders/customer
// @access  Private
const getCustomerOrders = async (req, res) => {
  try {
    const filter = { customerId: req.user._id };
    const requestedStoreId = req.query.storeId;

    if (requestedStoreId !== undefined &&
        (typeof requestedStoreId !== 'string' ||
         !/^[a-f0-9]{24}$/i.test(requestedStoreId))) {
      return res.status(400).json({ message: 'Invalid store ID' });
    }

    if (req.authStoreId) {
      if (requestedStoreId &&
          requestedStoreId.toLowerCase() !== String(req.authStoreId).toLowerCase()) {
        return res.status(403).json({ message: 'Store session mismatch' });
      }
      filter.storeId = req.authStoreId;
    } else if (requestedStoreId) {
      filter.storeId = requestedStoreId.toLowerCase();
    }

    res.set('Cache-Control', 'private, no-store');
    const orders = await Order.find(filter)
      .populate('storeId', 'name slug')
      .populate('items.productId', 'title titleKm imageUrl price')
      .sort({ createdAt: -1 });

    for (const order of orders) delete order.inventoryResolution;
    res.json(orders);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Get order details by ID (Public for tracking)
// @route   GET /api/orders/:id
// @access  Public
const getOrderById = async (req, res) => {
  try {
    let order = await Order.findById(req.params.id)
      .populate('items.productId', 'title imageUrl price')
      .populate('storeId', 'name slug branding ownerId');
      
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    let isOwnerOrAdmin = false;

    // Check authorization manually since this is a public route
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      try {
        const token = req.headers.authorization.split(' ')[1];
        const user = await authenticate(token);
        
        if (user) {
          const scopedStore = tokenStoreId(token);
          const restrictedCustomer = user.role === 'customer'
            && Boolean(await storeTelegramIdentity.getScope(
              String(user._id)
            ));
          const orderStoreId = String(order.storeId?._id || order.storeId);
          if (
            (!restrictedCustomer && order.customerId && order.customerId.toString() === user._id.toString() &&
              (!scopedStore || scopedStore === orderStoreId)) ||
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

    res.set('Cache-Control', 'private, no-store');

    if (!isOwnerOrAdmin) {
      return res.json({
        _id: orderData._id,
        orderStatus: orderData.orderStatus,
        paymentStatus: orderData.paymentStatus,
        paymentMethod: orderData.paymentMethod,
        paymentCurrency: orderData.paymentCurrency,
        orderSource: orderData.orderSource,
        createdAt: orderData.createdAt,
        totalAmount: orderData.totalAmount,
        storeId: {
          _id: orderData.storeId?._id,
          slug: orderData.storeId?.slug,
          name: orderData.storeId?.name
        },
        items: (orderData.items || []).map(item => ({
          quantity: item.quantity,
          price: item.price,
          productId: {
            title: item.productId?.title,
            titleKm: item.productId?.titleKm,
            imageUrl: item.productId?.imageUrl
          }
        }))
      });
    }

    delete orderData.inventoryResolution;
    res.json(orderData);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: 'Request could not be completed', requestId: req.requestId });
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
    if (!orderStatusEnum.enumValues.includes(orderStatus)) return res.sendStatus(400);
    if (oldStatus === orderStatus) return res.json(order);
    if (oldStatus === 'CANCELLED') {
      return res.status(409).json({
        message: 'Cancelled orders cannot be reopened.'
      });
    }

    const blockedInventoryStates = ['REVIEW_REQUIRED', 'RESERVED', 'RELEASED', 'MANUAL_FULFILLED'];

    if (blockedInventoryStates.includes(order.inventoryState)) {
      return res.status(409).json({
        code: 'INVENTORY_REVIEW_REQUIRED',
        message: 'Inventory must be reconciled before changing this order status.'
      });
    }

    const updatedOrder = await Order.db.transaction(async session => {
      const updated = await Order.findOneAndUpdate(
        {
          _id: order._id,
          orderStatus: oldStatus,
          paymentStatus: 'PAID',
          $or: [
            { inventoryState: 'DEDUCTED' },
            { inventoryState: null }
          ]
        },
        { $set: { orderStatus } },
        { new: true, runValidators: true, session }
      );

      if (!updated) return null;

      if (orderStatus === 'CANCELLED') {
        await restoreOrderStock(order._id, session);
        return await Order.findOneAndUpdate(
          { _id: order._id },
          { $set: { orderStatus } },
          { new: true, session }
        );
      }

      return updated;
    });

    if (!updatedOrder) return res.status(409).json({
      message: 'Refresh the order before updating.'
    });

    notifyOrder(updatedOrder, false);
    res.json(updatedOrder);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: 'Request could not be completed', requestId: req.requestId });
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
    res.status(error.statusCode || 500).json({ message: 'Request could not be completed', requestId: req.requestId });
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

    const totalOrders = await Order.countDocuments({ storeId: store._id, paymentStatus: 'PAID', orderStatus: { $ne: 'CANCELLED' } });
    
    const revenueResult = await Order.aggregate([
      { $match: { storeId: store._id, paymentStatus: 'PAID', orderStatus: { $ne: 'CANCELLED' } } },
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
          orderStatus: { $ne: 'CANCELLED' },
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
    res.status(error.statusCode || 500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

export { createOrderAndGenerateQR, cancelOrderPayment, verifyOrderPayment, getOrdersForStore, getCustomerOrders, updateOrderStatus, getOrderById, simulateOrderPayment, getStoreAnalytics };
