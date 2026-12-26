import { storePlan } from '../services/storePlan.js';
import SubscriptionPayment from '../models/SubscriptionPayment.js';
import { confirmSubscription } from '../services/subscriptionPayment.js';
import Order from '../models/Order.js';
import Store from '../models/Store.js';
import { openKey } from '../utils/merchantKeys.js';
import { generateCutLuyPayment, checkCutLuyPaymentStatus } from '../services/cutluyService.js';
import { confirmPaidOrder } from '../services/orderNotifications.js';
import { isValidCutLuyWebhookSignature } from '../utils/cutluyWebhookSignature.js';

// @desc    Generate a CutLuy Payment QR Code
// @route   POST /api/payments/generate
// @access  Public (requires an existing pending order reference)
export const generatePayment = async (req, res) => {
  try {
    const { reference_id } = req.body;

    if (!reference_id || typeof reference_id !== 'string') {
      return res.status(400).json({ message: 'Valid reference_id is required' });
    }

    const order = await Order.findById(reference_id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    if (order.paymentStatus !== 'PENDING') {
      return res.status(409).json({ message: 'Order is no longer pending payment' });
    }
    if (order.bakongMd5 && order.qrString) {
      return res.status(200).json({
        id: order.bakongMd5,
        qr_string: order.qrString,
        checkout_url: order.paymentUrl,
      });
    }

    const store = await Store.findById(order.storeId)
      .select('+paymentSettings.cutluyApiKey')
      .populate('plan.planId');
    if (!store || !store.isActive) {
      return res.status(404).json({ message: 'Store not found or inactive' });
    }
    const { plan } = await storePlan(store);
    if (!(plan.price > 0)) {
      return res.status(400).json({ message: 'Online payments are not enabled for this store plan.' });
    }
    const storeKey = openKey(store?.paymentSettings?.cutluyApiKey, order.storeId)?.trim();
    const apiKey = storeKey || process.env.CUTLUY_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ message: 'This store has not set up online payments yet.' });
    }

    const paymentData = await generateCutLuyPayment(order.totalAmount, order._id.toString(), {
      apiKey,
      idempotencyKey: `amatak-order-${order._id}`,
      metadata: {
        order_id: order._id.toString(),
        store_id: String(order.storeId),
      },
    });

    order.bakongMd5 = paymentData.id;
    order.qrString = paymentData.qr_string;
    order.paymentUrl = paymentData.checkout_url;
    await order.save();

    res.status(200).json(paymentData);
  } catch (error) {
    console.error('Payment generation failed:', error);
    res.status(500).json({ message: 'Failed to generate payment QR code' });
  }
};

// @desc    Check CutLuy Payment Status
// @route   GET /api/payments/status/:id
// @access  Public
export const checkPaymentStatus = async (req, res) => {
  try {
    const paymentId = req.params.id;

    if (!paymentId) {
      return res.status(400).json({ message: 'Payment ID is required' });
    }

    const order = await Order.findOne({ bakongMd5: paymentId });
    if (!order) {
      const subscription = await SubscriptionPayment.findOne({ md5Hash: paymentId });
      if (!subscription) {
        return res.status(404).json({ message: 'Payment not found' });
      }
      const statusData = await checkCutLuyPaymentStatus(paymentId);
      if (statusData.status === 'paid' || statusData.status === 'approved') {
        await confirmSubscription(subscription, statusData);
      }
      return res.status(200).json(statusData);
    }

    const store = await Store.findById(order.storeId).select('+paymentSettings.cutluyApiKey');
    const apiKey = openKey(store?.paymentSettings?.cutluyApiKey, order.storeId)?.trim() || process.env.CUTLUY_API_KEY;
    const statusData = await checkCutLuyPaymentStatus(paymentId, { apiKey });

    if (['paid', 'approved'].includes(statusData.status)) {
      const amount = Number(statusData.amount);
      const receiptMatches = Number.isFinite(amount) &&
        Math.round(amount * 100) === Math.round(order.totalAmount * 100) &&
        statusData.currency?.toUpperCase() === order.paymentCurrency &&
        String(statusData.id) === String(paymentId) &&
        String(statusData.reference_id) === String(order._id);

      if (!receiptMatches) {
        return res.status(409).json({
          status: 'pending',
          message: 'Payment receipt does not match this order.'
        });
      }
    }

    // If status equals "paid", update order and deduct stock idempotently
    if ((statusData.status === 'paid' || statusData.status === 'approved') && statusData.reference_id) {
      if (String(statusData.reference_id) === String(order._id) &&
          String(statusData.id) === String(paymentId) &&
          statusData.currency?.toUpperCase() === order.paymentCurrency &&
          Math.round(Number(statusData.amount) * 100) === Math.round(order.totalAmount * 100) &&
          order.paymentStatus !== 'PAID') {
        await confirmPaidOrder(order);
        const confirmedOrder = await Order.findById(order._id);
        if (confirmedOrder?.paymentStatus !== 'PAID') {
          return res.status(409).json({
            status: 'pending',
            message: 'Payment requires reconciliation.'
          });
        }
      }
    }

    res.status(200).json(statusData);
  } catch (error) {
    console.error('Payment status check failed:', error);
    res.status(500).json({ message: 'Failed to check payment status' });
  }
};

// @desc    CutLuy Webhook for Auto-Confirmation
// @route   POST /api/payments/webhook/cutluy
// @access  Public
export const cutluyWebhook = async (req, res) => {
  try {
    const secret = process.env.CUTLUY_WEBHOOK_SECRET;
    if (!secret) {
      console.error('CUTLUY_WEBHOOK_SECRET is not configured.');
      return res.status(503).send('Webhook is not configured');
    }

    const rawBody = req.rawBody;
    if (!Buffer.isBuffer(rawBody)) {
      console.error('CutLuy webhook raw body was not captured.');
      return res.status(400).send('Invalid webhook body');
    }

    if (!isValidCutLuyWebhookSignature(req.get('X-CutLuy-Signature'), rawBody, secret)) {
      return res.status(400).send('Invalid webhook signature');
    }

    let event;
    try {
      event = JSON.parse(rawBody.toString('utf8'));
    } catch (error) {
      return res.status(400).send('Invalid webhook JSON');
    }

    const eventHeader = req.get('X-CutLuy-Event');
    if (!event?.type || eventHeader !== event.type) {
      return res.status(400).send('Webhook event type mismatch');
    }

    if (event.type !== 'payment.completed') {
      return res.sendStatus(200);
    }

    const payment = event.data?.payment;
    const referenceId = payment?.reference_id;
    if (typeof referenceId !== 'string' || !/^[a-f0-9]{24}$/i.test(referenceId) || !payment?.id) {
      console.warn('CutLuy payment.completed event has no valid order reference or payment ID.');
      return res.status(200).send('Event ignored');
    }

    const order = await Order.findById(referenceId);
    if (!order) {
      const subscription = await SubscriptionPayment.findById(referenceId);
      if (subscription && await confirmSubscription(subscription, payment)) {
        return res.sendStatus(200);
      }
      return res.status(200).send('Event ignored');
    }

    if (!order.bakongMd5) {
      console.warn(`Payment reference not yet recorded for order ${referenceId}.`);
      return res.status(503).send('Payment reference not ready');
    }

    if (order.bakongMd5 !== payment.id) {
      console.error(`CutLuy payment ID did not match order ${referenceId}.`);
      return res.status(200).send('Payment mismatch');
    }

    const paidAmount = Number(payment.amount);
    const amountMatches = Number.isFinite(paidAmount)
      && Math.round(paidAmount * 100) === Math.round(order.totalAmount * 100);
    const currencyMatches = payment.currency?.toUpperCase() === order.paymentCurrency;
    if (!amountMatches || !currencyMatches) {
      console.error(`CutLuy payment amount or currency did not match order ${referenceId}.`);
      return res.status(200).send('Payment mismatch');
    }

    if (order.paymentStatus !== 'PAID') {
      await confirmPaidOrder(order);
      const confirmedOrder = await Order.findById(order._id);

      if (confirmedOrder?.paymentStatus !== 'PAID') {
        console.error(`Payment requires reconciliation for order ${referenceId}`);
        return res.status(503).send('Payment confirmation incomplete');
      }

      console.log(`Order ${referenceId} marked as PAID via CutLuy webhook`);
    }

    return res.sendStatus(200);
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).send('Webhook processing failed');
  }
};
