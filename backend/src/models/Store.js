import mongoose from 'mongoose';

const storeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
    },
    customDomain: {
      type: String,
      unique: true,
      sparse: true,
    },
    category: {
      type: String,
      enum: ['Clothing', 'Food & Beverage', 'Electronics', 'General Retail', 'Other', 'Supplements'],
      default: 'General Retail',
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    plan: {
      planId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SubscriptionPlan',
      },
      expiresAt: {
        type: Date,
      },
      isActive: {
        type: Boolean,
        default: false,
      },
    },
    paymentSettings: {
      bakongId: {
        type: String,
      },
      bakongName: {
        type: String,
      },
      cutluyPaymentLink: {
        type: String,
        trim: true,
        maxlength: 2048,
      },
      cutluyApiKey: {
        type: String,
        trim: true,
        maxlength: 256,
        select: false,
      },
      khpayPaywayLink: {
        type: String,
        trim: true,
        maxlength: 2048,
      },
      khpayMerchantId: {
        type: String,
        trim: true,
        maxlength: 128,
      },
      currency: {
        type: String,
        enum: ['USD', 'KHR'],
        default: 'USD',
      },
    },
    branding: {
      logoUrl: { type: String },
      bannerUrl: { type: String },
      bannerUrls: {
        type: [String],
        default: undefined,
        validate: {
          validator: (urls) => urls.length <= 3,
          message: 'A store can have up to 3 banner images.',
        },
      },
      primaryColor: { type: String, default: '#E84C3D' },
      themeStyle: { 
        type: String, 
        enum: ['default', 'minimalist', 'neo-brutalism', 'fashion-editorial', 'skincare-clean', 'soft-rounded'],
        default: 'fashion-editorial' 
      },
    },
    contact: {
      phone: { type: String },
      address: { type: String },
      telegramUsername: { type: String, trim: true, maxlength: 64 },
    },
    deliverySettings: {
      standardDeliveryFee: { type: Number, default: 0 },
      freeDeliveryThreshold: { type: Number, default: 0 },
      isFreeDeliveryEnabled: { type: Boolean, default: false },
    },
    skuSequence: { type: Number, select: false },
    telegramLinkCode: { type: String, select: false },
    telegramLinkExpiresAt: { type: Date, select: false },
    variantPresets: { type: [{ name: String, variants: [{ name: String, options: [String] }] }], select: false },
    telegramGroupName: { type: String, select: false },
    telegramPending: {
      type: new mongoose.Schema({
        requestId: String, groupId: String, name: String, expiresAt: Date,
      }, { _id: false }),
      select: false,
    },
    telegramGroupId: {
      type: String,
    },
    predefinedVariants: [
      {
        name: { type: String, required: true },
        options: [{ type: String }]
      }
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Store = mongoose.model('Store', storeSchema);

export default Store;
