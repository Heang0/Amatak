import { randomBytes } from 'node:crypto';
import {
  type AnyPgColumn,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

const id = () => text('id').primaryKey().$defaultFn(() => randomBytes(12).toString('hex'));
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

export const userRoleEnum = pgEnum('user_role', ['superadmin', 'store_admin', 'customer']);
export const storeCategoryEnum = pgEnum('store_category', ['Clothing', 'Food & Beverage', 'Electronics', 'General Retail', 'Other', 'Supplements']);
export const themeStyleEnum = pgEnum('theme_style', ['default', 'minimalist', 'neo-brutalism', 'fashion-editorial', 'skincare-clean', 'soft-rounded', 'tech-minimal']);
export const currencyEnum = pgEnum('currency', ['USD', 'KHR']);
export const billingCycleEnum = pgEnum('billing_cycle', ['monthly', 'annually']);
export const paymentStatusEnum = pgEnum('payment_status', ['PENDING', 'PAID', 'FAILED']);
export const orderStatusEnum = pgEnum('order_status', ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED']);
export const deliveryPartnerEnum = pgEnum('delivery_partner', ['J&T Express', 'VET Express', 'Grab', 'Jalat Logistics', 'Chat 1', 'Other']);
export const orderSourceEnum = pgEnum('order_source', ['ONLINE', 'POS']);
export const paymentMethodEnum = pgEnum('payment_method', ['KHQR', 'CASH', 'bakong_app']);
export const promoDiscountTypeEnum = pgEnum('promo_discount_type', ['PERCENTAGE', 'FIXED']);
export const telegramSessionStatusEnum = pgEnum('telegram_session_status', ['pending', 'authenticated']);

export const users = pgTable('users', {
  id: id(),
  name: text('name').notNull(),
  email: text('email'),
  password: text('password'),
  telegramId: text('telegram_id'),
  googleId: text('google_id'),
  role: userRoleEnum('role').notNull().default('customer'),
  profilePic: text('profile_pic').notNull().default(''),
  phone: text('phone').notNull().default(''),
  address: text('address').notNull().default(''),
  addresses: jsonb('addresses').$type<Array<{ recipientName?: string; phoneNumber?: string; addressString?: string; isDefault?: boolean }>>().notNull().default([]),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => ({
  telegramIdUnique: uniqueIndex('users_telegram_id_unique').on(table.telegramId).where(sql`telegram_id IS NOT NULL`),
  emailRoleUnique: uniqueIndex('users_email_role_unique').on(table.email, table.role).where(sql`email IS NOT NULL`),
  googleRoleUnique: uniqueIndex('users_google_role_unique').on(table.googleId, table.role).where(sql`google_id IS NOT NULL`),
}));

export const subscriptionPlans = pgTable('subscription_plans', {
  id: id(),
  name: text('name').notNull(),
  nameKm: text('name_km').notNull(),
  price: doublePrecision('price').notNull(),
  annualDiscountPercentage: doublePrecision('annual_discount_percentage').notNull().default(0),
  durationDays: integer('duration_days').notNull(),
  maxCategories: integer('max_categories').notNull(),
  maxProducts: integer('max_products').notNull(),
  maxOrders: integer('max_orders').notNull(),
  hasAnalytics: boolean('has_analytics').notNull().default(false),
  hasCustomDomain: boolean('has_custom_domain').notNull().default(false),
  hasPrioritySupport: boolean('has_priority_support').notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const stores = pgTable('stores', {
  id: id(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  customDomain: text('custom_domain'),
  category: storeCategoryEnum('category').notNull().default('General Retail'),
  ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  planId: text('plan_id').references(() => subscriptionPlans.id, { onDelete: 'set null' }),
  plan: jsonb('plan').$type<{ planId?: string; expiresAt?: string; isActive?: boolean }>(),
  paymentSettings: jsonb('payment_settings').$type<Record<string, unknown>>().notNull().default({}),
  branding: jsonb('branding').$type<Record<string, unknown>>().notNull().default({}),
  contact: jsonb('contact').$type<{ phone?: string; address?: string; telegramUsername?: string; facebookUrl?: string; tiktokUrl?: string }>().notNull().default({}),
  deliverySettings: jsonb('delivery_settings').$type<Record<string, unknown>>().notNull().default({}),
  skuSequence: integer('sku_sequence'),
  telegramLinkCode: text('telegram_link_code'),
  telegramLinkExpiresAt: timestamp('telegram_link_expires_at', { withTimezone: true }),
  telegramGroupName: text('telegram_group_name'),
  telegramPending: jsonb('telegram_pending').$type<{ requestId?: string; groupId?: string; name?: string; expiresAt?: string }>(),
  telegramGroupId: text('telegram_group_id'),
  variantPresets: jsonb('variant_presets').$type<Array<{ name: string; variants: Array<{ name: string; options: string[] }> }>>(),
  predefinedVariants: jsonb('predefined_variants').$type<Array<{ name: string; options: string[] }>>().notNull().default([]),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => ({
  customDomainUnique: uniqueIndex('stores_custom_domain_unique').on(table.customDomain).where(sql`custom_domain IS NOT NULL`),
}));

export const categories = pgTable('categories', {
  position: integer('position').notNull().default(0),
  id: id(),
  name: text('name').notNull(),
  nameKm: text('name_km'),
  slug: text('slug').notNull(),
  storeId: text('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  parentCategoryId: text('parent_category_id').references((): AnyPgColumn => categories.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => ({
  storeSlugUnique: uniqueIndex('categories_store_slug_unique').on(table.storeId, table.slug),
  storeIndex: index('categories_store_idx').on(table.storeId),
  parentIndex: index('categories_parent_idx').on(table.parentCategoryId),
}));

export const products = pgTable('products', {
  id: id(),
  storeId: text('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  categoryId: text('category_id').references(() => categories.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  titleKm: text('title_km'),
  slug: text('slug'),
  description: text('description'),
  descriptionKm: text('description_km'),
  price: doublePrecision('price').notNull(),
  discountPercentage: doublePrecision('discount_percentage').notNull().default(0),
  imageUrl: text('image_url'),
  images: jsonb('images').$type<string[]>().notNull().default([]),
  stock: integer('stock').notNull().default(0),
  barcode: text('barcode'),
  sku: text('sku'),
  variants: jsonb('variants').$type<Array<{ name: string; options: string[] }>>().notNull().default([]),
  isBestSeller: boolean('is_best_seller').notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => ({
  slugUnique: uniqueIndex('products_slug_unique').on(table.slug).where(sql`slug IS NOT NULL`),
  barcodeUnique: uniqueIndex('products_barcode_unique').on(table.barcode).where(sql`barcode IS NOT NULL`),
  storeCreatedIndex: index('products_store_created_idx').on(table.storeId, table.createdAt),
  storeCategoryIndex: index('products_store_category_idx').on(table.storeId, table.categoryId),
}));

export const subscriptionPayments = pgTable('subscription_payments', {
  id: id(),
  storeId: text('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  planId: text('plan_id').notNull().references(() => subscriptionPlans.id, { onDelete: 'restrict' }),
  amount: doublePrecision('amount').notNull(),
  currency: currencyEnum('currency').notNull().default('USD'),
  billingCycle: billingCycleEnum('billing_cycle').notNull().default('monthly'),
  md5Hash: text('md5_hash').notNull(),
  status: paymentStatusEnum('status').notNull().default('PENDING'),
  paidAt: timestamp('paid_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const orders = pgTable('orders', {
  id: id(),
  storeId: text('store_id').notNull().references(() => stores.id, { onDelete: 'restrict' }),
  customerId: text('customer_id').references(() => users.id, { onDelete: 'set null' }),
  isGuest: boolean('is_guest').notNull().default(false),
  guestInfo: jsonb('guest_info').$type<{ name?: string; phone?: string; address?: string }>().notNull().default({}),
  deliveryPartner: deliveryPartnerEnum('delivery_partner').notNull().default('J&T Express'),
  deliveryFee: doublePrecision('delivery_fee').notNull().default(0),
  deliveryNote: text('delivery_note'),
  subtotal: doublePrecision('subtotal').notNull().default(0),
  promoCode: text('promo_code'),
  discountApplied: doublePrecision('discount_applied').notNull().default(0),
  totalAmount: doublePrecision('total_amount').notNull(),
  bakongMd5: text('bakong_md5'),
  khpayTransactionId: text('khpay_transaction_id'),
  khpayMerchantId: text('khpay_merchant_id'),
  paymentCurrency: currencyEnum('payment_currency').notNull().default('USD'),
  paymentUrl: text('payment_url'),
  qrString: text('qr_string'),
  orderSource: orderSourceEnum('order_source').notNull().default('ONLINE'),
  paymentMethod: paymentMethodEnum('payment_method').notNull().default('KHQR'),
  cashReceived: doublePrecision('cash_received'),
  changeGiven: doublePrecision('change_given'),
  cashierId: text('cashier_id').references(() => users.id, { onDelete: 'set null' }),
  paymentStatus: paymentStatusEnum('payment_status').notNull().default('PENDING'),
  orderStatus: orderStatusEnum('order_status').notNull().default('PENDING'),
  stockDeducted: boolean('stock_deducted').notNull().default(false),
  inventoryState: text('inventory_state').$type<'RESERVED' | 'DEDUCTED' | 'RELEASED' | 'REVIEW_REQUIRED' | 'MANUAL_FULFILLED'>(),
  inventoryResolution: jsonb('inventory_resolution').$type<{ actor: string; action: 'retry' | 'fulfilled'; at: string; missing: Record<string, number> }>(),
  inventoryDeductions: jsonb('inventory_deductions').$type<Record<string, number>>(),
  reservationExpiresAt: timestamp('reservation_expires_at', { withTimezone: true }),
  inventoryReservedAt: timestamp('inventory_reserved_at', { withTimezone: true }),
  promoClaimId: text('promo_claim_id'),
  paymentCheckAt: timestamp('payment_check_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => ({
  paymentCheckIndex: index('orders_payment_check_idx').on(table.paymentStatus, table.paymentCheckAt),
  storePaymentCreatedIndex: index('orders_store_payment_created_idx').on(table.storeId, table.paymentStatus, table.createdAt),
  storeCreatedIndex: index('orders_store_created_idx').on(table.storeId, table.createdAt),
  customerIndex: index('orders_customer_idx').on(table.customerId),
}));

export const orderItems = pgTable('order_items', {
  id: id(),
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'restrict' }),
  quantity: integer('quantity').notNull(),
  price: doublePrecision('price').notNull(),
  selectedVariants: jsonb('selected_variants').$type<Record<string, string>>().notNull().default({}),
}, (table) => ({
  orderIndex: index('order_items_order_idx').on(table.orderId),
  productIndex: index('order_items_product_idx').on(table.productId),
}));

export const promoCodes = pgTable('promo_codes', {
  id: id(),
  storeId: text('store_id').notNull().references(() => stores.id, { onDelete: 'cascade' }),
  code: text('code').notNull(),
  discountType: promoDiscountTypeEnum('discount_type').notNull().default('PERCENTAGE'),
  discountValue: doublePrecision('discount_value').notNull(),
  minPurchase: doublePrecision('min_purchase').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  usageLimit: integer('usage_limit'),
  usedCount: integer('used_count').notNull().default(0),
  validUntil: timestamp('valid_until', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => ({
  storeCodeUnique: uniqueIndex('promo_codes_store_code_unique').on(table.storeId, table.code),
}));

export const userAddresses = pgTable('user_addresses', {
  id: id(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  recipientName: text('recipient_name'),
  phoneNumber: text('phone_number'),
  addressString: text('address_string'),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (table) => ({
  userIndex: index('user_addresses_user_idx').on(table.userId),
  userDefaultUnique: uniqueIndex('user_addresses_user_default_unique').on(table.userId).where(sql`is_default`),
}));

export const userFavorites = pgTable('user_favorites', {
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (table) => ({
  pk: primaryKey({ columns: [table.userId, table.productId] }),
  productIndex: index('user_favorites_product_idx').on(table.productId),
}));

export const telegramSessions = pgTable('telegram_sessions', {
  id: id(),
  sessionId: text('session_id').notNull().unique(),
  status: telegramSessionStatusEnum('status').notNull().default('pending'),
  user: jsonb('user').$type<Record<string, unknown> | null>(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, (table) => ({
  expiresIndex: index('telegram_sessions_expires_idx').on(table.expiresAt),
}));
