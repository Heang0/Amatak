import SubscriptionPayment from '../models/SubscriptionPayment.js';
import { confirmSubscription } from '../services/subscriptionPayment.js';
import Order from '../models/Order.js';
import { generateCutLuyPayment, checkCutLuyPaymentStatus } from '../services/cutluyService.js';
import { confirmPaidOrder } from '../services/orderNotifications.js';
import { isValidCutLuyWebhookSignature } from '../utils/cutluyWebhookSignature.js';

// @desc    Generate a CutLuy Payment QR Code
// @route   POST /api/payments/generate
// @access  Public
export const generatePayment = async (req, res) => {
  try {
    const { amount, reference_id } = req.body;

    if (!amount || !reference_id) {
      return res.status(400).json({ message: 'Amount and reference_id are required' });
    }

    const paymentData = await generateCutLuyPayment(amount, reference_id);
    
    // The paymentData should contain qr_string and id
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

    const statusData = await checkCutLuyPaymentStatus(paymentId);
    
    // If status equals "paid", update order and deduct stock idempotently
    if ((statusData.status === 'paid' || statusData.status === 'approved') && statusData.reference_id) {
      const order = await Order.findById(statusData.reference_id);
      if (order && order.bakongMd5 === paymentId &&
          statusData.currency?.toUpperCase() === order.paymentCurrency &&
          Math.round(Number(statusData.amount) * 100) === Math.round(order.totalAmount * 100) &&
          order.paymentStatus !== 'PAID') {
        await confirmPaidOrder(order);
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
      console.log(`Order ${referenceId} marked as PAID via CutLuy webhook`);
    }

    return res.sendStatus(200);
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).send('Webhook processing failed');
  }
};
