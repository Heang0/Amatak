import SubscriptionPlan from '../models/SubscriptionPlan.js';

// @desc    Get all plans
// @route   GET /api/superadmin/plans
// @access  Public
const getPlans = async (req, res) => {
  try {
    const plans = await SubscriptionPlan.find({});
    res.json(plans);
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Create a plan
// @route   POST /api/superadmin/plans
// @access  Private/Superadmin
const createPlan = async (req, res) => {
  try {
    const plan = new SubscriptionPlan(req.body);
    const createdPlan = await plan.save();
    res.status(201).json(createdPlan);
  } catch (error) {
    res.status(400).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Update a plan
// @route   PUT /api/superadmin/plans/:id
// @access  Private/Superadmin
const updatePlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findById(req.params.id);

    if (plan) {
      const changes = {};
      for (const key of ['maxCategories', 'maxProducts', 'maxOrders', 'durationDays']) {
        if (!(key in req.body)) continue;
        const value = req.body[key];
        if (!Number.isInteger(value) || value < (key === 'durationDays' ? 1 : 0) || value > 2147483647) {
          return res.status(400).json({ message: 'Invalid value for ' + key });
        }
        changes[key] = value;
      }
      if ('price' in req.body) {
        const price = req.body.price;
        if (!Number.isFinite(price) || Number(price.toFixed(2)) !== price ||
            (plan.name === 'Free' ? price !== 0 : price <= 0)) {
          return res.status(400).json({ message: 'Use a positive USD price with up to two decimals. Free must remain $0.' });
        }
        changes.price = price;
      }
      if ('annualDiscountPercentage' in req.body) {
        const discount = req.body.annualDiscountPercentage;
        if (!Number.isFinite(discount) || discount < 0 || discount > 100 ||
            Number(discount.toFixed(2)) !== discount) {
          return res.status(400).json({ message: 'Annual discount must be between 0 and 100 with up to two decimals.' });
        }
        changes.annualDiscountPercentage = discount;
      }
      for (const key of ['hasAnalytics', 'hasCustomDomain', 'hasPrioritySupport']) {
        if (!(key in req.body)) continue;
        if (typeof req.body[key] !== 'boolean') return res.status(400).json({ message: 'Invalid feature setting' });
        changes[key] = req.body[key];
      }
      Object.assign(plan, changes);
      const updatedPlan = await plan.save();
      res.json(updatedPlan);
    } else {
      res.status(404).json({ message: 'Plan not found' });
    }
  } catch (error) {
    res.status(400).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

// @desc    Delete a plan
// @route   DELETE /api/superadmin/plans/:id
// @access  Private/Superadmin
const deletePlan = async (req, res) => {
  try {
    const plan = await SubscriptionPlan.findById(req.params.id);

    if (plan) {
      await plan.deleteOne();
      res.json({ message: 'Plan removed' });
    } else {
      res.status(404).json({ message: 'Plan not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Request could not be completed', requestId: req.requestId });
  }
};

export { getPlans, createPlan, updatePlan, deletePlan };
