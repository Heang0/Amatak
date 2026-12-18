import mongoose from 'mongoose';

const subscriptionPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    nameKm: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    durationDays: {
      type: Number,
      required: true,
    },
    maxCategories: {
      type: Number,
      required: true,
      min: 0,
    },
    maxProducts: {
      type: Number,
      required: true,
      min: 0,
    },
    maxOrders: {
      type: Number,
      required: true,
      min: 0,
    },
    hasAnalytics: {
      type: Boolean,
      default: false,
    },
    hasCustomDomain: {
      type: Boolean,
      default: false,
    },
    hasPrioritySupport: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const SubscriptionPlan = mongoose.model('SubscriptionPlan', subscriptionPlanSchema);

export default SubscriptionPlan;
