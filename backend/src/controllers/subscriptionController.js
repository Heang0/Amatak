import { activePaidPlan } from '../services/storePlan.js';
import { confirmSubscription } from '../services/subscriptionPayment.js';
import SubscriptionPayment from '../models/SubscriptionPayment.js';
import SubscriptionPlan from '../models/SubscriptionPlan.js';
import Store from '../models/Store.js';
import { generateCutLuyPayment, checkCutLuyPaymentStatus } from '../services/cutluyService.js';

// @desc    Create a hosted CutLuy subscription checkout
// @route   POST /api/subscription/generate-qr
// @access  Private (Store Admin)
const generateSubscriptionQR = async (req, res) => {
  const { planId, storeId, billingCycle = 'monthly' } = req.body;

  try {
    const plan = await SubscriptionPlan.findById(planId);
    const store = await Store.findById(storeId);

    if (!plan || !store) {
      return res.status(404).json({ message: 'Plan or Store not found' });
    }

    if (store.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (plan.price <= 0) return res.status(400).json({ message: 'Choose a paid plan' });
    
    // Calculate price
    let amount = plan.price;
    if (billingCycle === 'annually') {
      let discountRate = 1; // Free or other
      if (plan.name === 'Pro') discountRate = 0.8; // 20% discount
      else if (plan.name === 'Premium') discountRate = 0.7; // 30% discount
      amount = Number((plan.price * 12 * discountRate).toFixed(2));
    }

    // Create pending payment record
    const payment = new SubscriptionPayment({
      storeId,
      planId,
      amount,
      currency: 'USD',
      billingCycle,
    });

    // Generate Cut Luy Payment
    const paymentData = await generateCutLuyPayment(
      amount,
      payment._id.toString()
    );

    if (!paymentData.id || !paymentData.checkout_url) {
      return res.status(502).json({ message: 'Checkout is temporarily unavailable.' });
    }
    payment.md5Hash = paymentData.id;
    await payment.save();

    res.json({
      paymentUrl: paymentData.checkout_url,
      paymentId: payment._id,
    });
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// Verify the provider ID stored at checkout, never a client-supplied receipt.
const verifySubscriptionPayment = async (req, res) => {
  try {
    const payment = await SubscriptionPayment.findById(req.body.paymentId);
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    const owned = await Store.exists({ _id: payment.storeId, ownerId: req.user._id });
    if (!owned) return res.status(403).json({ message: 'Not authorized' });
    if (payment.status !== 'PENDING') return res.json({ status: payment.status });

    const receipt = await checkCutLuyPaymentStatus(payment.md5Hash);
    if (['paid', 'approved'].includes(receipt.status)) {
      if (!await confirmSubscription(payment, receipt)) {
        return res.status(409).json({ message: 'The payment receipt does not match this subscription.' });
      }
      return res.json({ status: 'PAID' });
    }
    if (['expired', 'failed', 'cancelled'].includes(receipt.status)) {
      await SubscriptionPayment.updateOne({ _id: payment._id, status: 'PENDING' }, { status: 'FAILED' });
      return res.json({ status: 'FAILED' });
    }
    res.json({ status: 'PENDING' });
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Activate Free Plan directly
// @route   POST /api/subscription/free-plan
// @access  Private (Merchant)
const activateFreePlan = async (req, res) => {
  const { planId } = req.body;
  try {
    const store = await Store.findOne({ ownerId: req.user._id }).populate('plan.planId');
    if (!store) return res.status(404).json({ message: 'Store not found' });

    // Prevent overwriting an active paid plan
    if (activePaidPlan(store.plan, store.plan?.planId)) {
      return res.status(400).json({ message: 'You already have an active paid plan. It will revert to the free plan upon expiration.' });
    }

    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) return res.status(404).json({ message: 'Plan not found' });
    if (plan.price > 0) return res.status(400).json({ message: 'This plan is not free' });

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + plan.durationDays);

    store.plan = {
      planId: plan._id,
      expiresAt: expiryDate,
      isActive: true,
    };
    await store.save();

    res.json({ status: 'SUCCESS', store });
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

export { generateSubscriptionQR, verifySubscriptionPayment, activateFreePlan };
