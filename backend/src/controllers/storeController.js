import {
  availableSlug,
  createWithSlug,
  slugBase,
} from "../services/storeSlug.js";
import { plansForStores, storePlan } from "../services/storePlan.js";
import { sealKey } from "../utils/merchantKeys.js";
import { randomBytes } from "node:crypto";
import Store from "../models/Store.js";
import PromoCode from "../models/PromoCode.js";
import Order from "../models/Order.js";
import { aggregateStoreCustomers } from "../utils/customerUtils.js";
import { sql } from "../db/index.ts";

const sanitizeStorePaymentSettings = (storeDoc) => {
  const obj = storeDoc?.toObject ? storeDoc.toObject() : { ...storeDoc };
  if (obj?.paymentSettings) {
    const rawKey = obj.paymentSettings.cutluyApiKey;
    delete obj.paymentSettings.cutluyApiKey;
    if (obj.paymentSettings.telegramBot) {
      obj.paymentSettings.telegramBot = {
        connected: Boolean(
          obj.paymentSettings.telegramBot.token &&
          obj.paymentSettings.telegramBot.username,
        ),
        username: obj.paymentSettings.telegramBot.username || null,
      };
    }
    obj.paymentSettings.hasCutluyApiKey = Boolean(rawKey);
    if (rawKey) {
      obj.paymentSettings.cutluyApiKeyPreview = rawKey.startsWith("v1:")
        ? "********"
        : rawKey.length > 12
          ? `${rawKey.slice(0, 8)}...${rawKey.slice(-4)}`
          : "••••••••";
    } else {
      obj.paymentSettings.cutluyApiKeyPreview = "";
    }
  }
  return obj;
};

export const getSitemapData = async (req, res) => {
  try {
    const [storeRows, categoryRows, productRows] = await Promise.all([
      sql`select slug, updated_at as "updatedAt" from public.stores where is_active=true`,
      sql`select s.slug as "storeSlug", c.slug, c.updated_at as "updatedAt"
        from public.categories c join public.stores s on s.id=c.store_id
        where s.is_active=true`,
      sql`select s.slug as "storeSlug", p.slug, p.updated_at as "updatedAt"
        from public.products p join public.stores s on s.id=p.store_id
        where s.is_active=true and p.slug is not null`,
    ]);
    res.json({
      stores: storeRows,
      categories: categoryRows,
      products: productRows,
    });
  } catch (error) {
    console.error("Sitemap data failed", error);
    res.status(500).json({ message: "Sitemap unavailable" });
  }
};

// @desc    Get all stores (Superadmin) or User's stores (Store Admin)
// @route   GET /api/stores
// @access  Private
const getStores = async (req, res) => {
  try {
    let stores;
    if (req.user.role === "superadmin") {
      stores = await Store.find({})
        .select("+paymentSettings.cutluyApiKey +variantPresets")
        .populate("ownerId", "name email")
        .populate("plan.planId");
    } else {
      stores = await Store.find({ ownerId: req.user._id })
        .select("+paymentSettings.cutluyApiKey +variantPresets")
        .populate("ownerId", "name email")
        .populate("plan.planId");
    }
    const plans = await plansForStores(stores);
    stores.forEach((store, index) => {
      const { plan, expiresAt } = plans[index];
      store.plan = { planId: plan, expiresAt, isActive: true };
    });
    res.json(stores.map(sanitizeStorePaymentSettings));
  } catch (error) {
    res
      .status(500)
      .json({
        message: "Request could not be completed",
        requestId: req.requestId,
      });
  }
};

import SubscriptionPlan from "../models/SubscriptionPlan.js";

export async function checkStoreSlug(req, res) {
  const base = slugBase(req.query.slug);
  if (!base) return res.status(400).json({ message: "Enter a store URL" });
  try {
    const current = req.query.storeId
      ? await Store.findById(req.query.storeId)
      : null;
    const ownSlug =
      current && String(current.ownerId) === String(req.user._id)
        ? current.slug
        : undefined;
    const slug = await availableSlug(base, ownSlug);
    res
      .set("Cache-Control", "no-store")
      .json({ slug, available: slug === base });
  } catch {
    res.status(503).json({ message: "Unable to check store URL" });
  }
}

// @desc    Create a store (Store Admin setup)
// @route   POST /api/stores
// @access  Private
const createStore = async (req, res) => {
  const { name, slug, branding, category } = req.body;

  try {
    if (typeof name !== "string" || !name.trim())
      return res.status(400).json({ message: "Enter a store name" });
    const base = slugBase(slug) || slugBase(name) || "shop";

    // Automatically assign the Free Plan if it exists
    const freePlan = await SubscriptionPlan.findOne({ price: 0 });
    let planData = undefined;

    if (freePlan) {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + freePlan.durationDays);
      planData = {
        planId: freePlan._id,
        expiresAt: expiryDate,
        isActive: true,
      };
    }

    const createdStore = await createWithSlug(base, (candidate) =>
      Store.create({
        name,
        slug: candidate,
        paymentSettings: {
          currency: req.body.currency === "KHR" ? "KHR" : "USD",
        },
        category: category || "General Retail",
        ownerId: req.user._id,
        branding,
        plan: planData,
      }),
    );
    res.status(201).json(createdStore);
  } catch (error) {
    res
      .status(400)
      .json({
        message: "Request could not be completed",
        requestId: req.requestId,
      });
  }
};

// @desc    Update store payment settings
// @route   PUT /api/stores/:id/payment-settings
// @access  Private (Store owner)
const updatePaymentSettings = async (req, res) => {
  const {
    bakongId,
    bakongName,
    currency,
    cutluyPaymentLink,
    cutluyApiKey,
    clearCutluyApiKey,
    khpayPaywayLink,
    khpayMerchantId,
  } = req.body;

  try {
    const store = await Store.findById(req.params.id)
      .select("+paymentSettings.cutluyApiKey +variantPresets")
      .populate("plan.planId");

    if (store) {
      if (
        store.ownerId.toString() !== req.user._id.toString() &&
        req.user.role !== "superadmin"
      ) {
        return res
          .status(403)
          .json({ message: "Not authorized to update this store" });
      }

      // Check if store is on Free plan and restrict payment settings (Superadmin can override)
      const isFreePlan =
        !store.plan?.isActive ||
        !store.plan?.planId?.name ||
        store.plan.planId.name === "Free" ||
        (store.plan.expiresAt && new Date(store.plan.expiresAt) <= new Date());
      if (
        req.user.role !== "superadmin" &&
        (bakongId ||
          cutluyPaymentLink ||
          cutluyApiKey ||
          khpayPaywayLink ||
          khpayMerchantId) &&
        isFreePlan
      ) {
        return res
          .status(403)
          .json({
            message:
              "Payment links are only available on Pro and Premium plans.",
          });
      }

      // Validation for Bakong ID ending with @bkrt or @wing
      if (
        bakongId &&
        !bakongId.endsWith("@bkrt") &&
        !bakongId.endsWith("@wing")
      ) {
        return res
          .status(400)
          .json({ message: "Bakong ID must end with @bkrt or @wing" });
      }

      const existingPaymentSettings = store.paymentSettings || {};
      let normalizedCutluyPaymentLink =
        existingPaymentSettings.cutluyPaymentLink;
      let normalizedCutluyApiKey = existingPaymentSettings.cutluyApiKey;
      let normalizedKhpayPaywayLink = existingPaymentSettings.khpayPaywayLink;
      let normalizedKhpayMerchantId = existingPaymentSettings.khpayMerchantId;
      if (cutluyPaymentLink !== undefined) {
        if (typeof cutluyPaymentLink !== "string") {
          return res
            .status(400)
            .json({ message: "Payment link must be a URL." });
        }
        normalizedCutluyPaymentLink = cutluyPaymentLink.trim();
        if (normalizedCutluyPaymentLink.length > 2048) {
          return res
            .status(400)
            .json({
              message: "Payment link must be 2048 characters or fewer.",
            });
        }
        if (normalizedCutluyPaymentLink) {
          try {
            const paymentLink = new URL(normalizedCutluyPaymentLink);
            if (
              paymentLink.protocol !== "https:" ||
              paymentLink.username ||
              paymentLink.password
            ) {
              return res
                .status(400)
                .json({ message: "Payment link must be a valid HTTPS URL." });
            }
          } catch {
            return res
              .status(400)
              .json({ message: "Payment link must be a valid HTTPS URL." });
          }
        }
      }
      if (khpayPaywayLink !== undefined) {
        if (typeof khpayPaywayLink !== "string") {
          return res
            .status(400)
            .json({ message: "Merchant payment link must be a URL." });
        }
        normalizedKhpayPaywayLink = khpayPaywayLink.trim();
        if (normalizedKhpayPaywayLink.length > 2048) {
          return res
            .status(400)
            .json({
              message:
                "Merchant payment link must be 2048 characters or fewer.",
            });
        }
        if (normalizedKhpayPaywayLink) {
          try {
            const paywayLink = new URL(normalizedKhpayPaywayLink);
            if (
              paywayLink.protocol !== "https:" ||
              paywayLink.username ||
              paywayLink.password
            ) {
              return res
                .status(400)
                .json({
                  message: "Merchant payment link must be a valid HTTPS URL.",
                });
            }
          } catch {
            return res
              .status(400)
              .json({
                message: "Merchant payment link must be a valid HTTPS URL.",
              });
          }
        }
      }
      if (khpayMerchantId !== undefined) {
        if (typeof khpayMerchantId !== "string") {
          return res
            .status(400)
            .json({ message: "Merchant ID must be a string." });
        }
        normalizedKhpayMerchantId = khpayMerchantId.trim();
        if (normalizedKhpayMerchantId.length > 128) {
          return res
            .status(400)
            .json({ message: "Merchant ID must be 128 characters or fewer." });
        }
        if (
          normalizedKhpayMerchantId &&
          !/^[a-zA-Z0-9_-]+$/.test(normalizedKhpayMerchantId)
        ) {
          return res
            .status(400)
            .json({
              message:
                "Merchant ID format is invalid (e.g. mch_3cb927431d7d1b62).",
            });
        }
      }

      if (clearCutluyApiKey) {
        normalizedCutluyApiKey = "";
      } else if (cutluyApiKey !== undefined && cutluyApiKey !== "") {
        if (typeof cutluyApiKey !== "string") {
          return res
            .status(400)
            .json({ message: "Payment API key must be a string." });
        }
        normalizedCutluyApiKey = cutluyApiKey.trim();
        if (normalizedCutluyApiKey.length > 256) {
          return res
            .status(400)
            .json({
              message: "Payment API key must be 256 characters or fewer.",
            });
        }
        if (!/^ck_[a-zA-Z0-9_-]+$/.test(normalizedCutluyApiKey)) {
          return res
            .status(400)
            .json({
              message:
                "Payment API key must start with ck_ (e.g. ck_live_...).",
            });
        }
      }

      store.paymentSettings = {
        ...existingPaymentSettings,
        bakongId: bakongId || existingPaymentSettings.bakongId,
        bakongName: bakongName || existingPaymentSettings.bakongName,
        currency: currency || existingPaymentSettings.currency || "USD",
        cutluyPaymentLink: normalizedCutluyPaymentLink,
        cutluyApiKey: sealKey(normalizedCutluyApiKey, store._id),
        khpayPaywayLink: normalizedKhpayPaywayLink,
        khpayMerchantId: normalizedKhpayMerchantId,
      };

      const updatedStore = await store.save();
      res.json(sanitizeStorePaymentSettings(updatedStore));
    } else {
      res.status(404).json({ message: "Store not found" });
    }
  } catch (error) {
    res
      .status(400)
      .json({
        message: "Request could not be completed",
        requestId: req.requestId,
      });
  }
};

// @desc    Update store basic info
// @route   PUT /api/stores/:id
// @access  Private (Store owner)
const updateStore = async (req, res) => {
  const {
    name,
    slug,
    category,
    branding,
    contact,
    customDomain,
    predefinedVariants,
  } = req.body;

  try {
    const store = await Store.findById(req.params.id);

    if (store) {
      if (store.ownerId.toString() !== req.user._id.toString()) {
        return res
          .status(403)
          .json({ message: "Not authorized to update this store" });
      }

      if (slug !== undefined && slug !== store.slug) {
        return res
          .status(409)
          .json({ message: "The URL is generated from the store name." });
      }
      if (
        name !== undefined &&
        (typeof name !== "string" || !name.trim() || name.trim().length > 120)
      ) {
        return res
          .status(400)
          .json({ message: "Enter a store name of up to 120 characters." });
      }
      const nextName = name?.trim() ?? store.name;
      const base = slugBase(nextName) || "shop";
      const renameUrl =
        nextName !== store.name && base !== (slugBase(store.name) || "shop");
      store.name = nextName;

      if (customDomain !== undefined && customDomain !== store.customDomain) {
        if (customDomain && !(await storePlan(store)).plan.hasCustomDomain) {
          return res
            .status(403)
            .json({
              code: "PLAN_DOMAIN",
              message: "Your plan does not include custom domains.",
            });
        }
        if (customDomain !== "") {
          const domainExists = await Store.findOne({ customDomain });
          if (domainExists)
            return res
              .status(400)
              .json({ message: "Custom domain already taken" });
          store.customDomain = customDomain;
        } else {
          store.customDomain = undefined; // unset the domain
        }
      }

      store.category = category || store.category;
      if (branding) {
        if (branding.bannerUrls !== undefined) {
          if (
            !Array.isArray(branding.bannerUrls) ||
            branding.bannerUrls.length > 3 ||
            branding.bannerUrls.some((url) => typeof url !== "string")
          ) {
            return res
              .status(400)
              .json({ message: "A store can have up to 3 banner images." });
          }

          const bannerUrls = branding.bannerUrls
            .map((url) => url.trim())
            .filter(Boolean);
          store.branding = {
            ...(store.branding?.toObject
              ? store.branding.toObject()
              : store.branding),
            ...branding,
            bannerUrls,
            bannerUrl:
              branding.bannerUrl !== undefined
                ? branding.bannerUrl
                : bannerUrls[0] || "",
          };
        } else {
          store.branding = {
            ...(store.branding?.toObject
              ? store.branding.toObject()
              : store.branding),
            ...branding,
          };
        }
      }
      if (contact) {
        for (const [key, domain] of [
          ["facebookUrl", "facebook.com"],
          ["tiktokUrl", "tiktok.com"],
        ]) {
          if (contact[key] === undefined || contact[key] === "") continue;
          const value = contact[key];
          const url =
            typeof value === "string" &&
            value.length <= 512 &&
            URL.canParse(value)
              ? new URL(value)
              : null;
          if (
            !url ||
            url.protocol !== "https:" ||
            url.username ||
            url.password ||
            url.port ||
            url.pathname === "/" ||
            ![domain, "www." + domain, "m." + domain].includes(url.hostname)
          ) {
            return res
              .status(400)
              .json({
                message: `Enter a valid HTTPS profile link for ${domain}.`,
              });
          }
        }
        store.contact = {
          ...(store.contact?.toObject
            ? store.contact.toObject()
            : store.contact),
          ...contact,
        };
      }
      if (req.body.deliverySettings) {
        store.deliverySettings = {
          ...(store.deliverySettings?.toObject
            ? store.deliverySettings.toObject()
            : store.deliverySettings),
          ...req.body.deliverySettings,
        };
      }
      if (predefinedVariants) {
        store.predefinedVariants = predefinedVariants;
      }

      const updatedStore = renameUrl
        ? await createWithSlug(
            base,
            (candidate) => {
              store.slug = candidate;
              return store.save();
            },
            store.slug,
          )
        : await store.save();
      res.json(sanitizeStorePaymentSettings(updatedStore));
    } else {
      res.status(404).json({ message: "Store not found" });
    }
  } catch (error) {
    res
      .status(400)
      .json({
        message: "Request could not be completed",
        requestId: req.requestId,
      });
  }
};

// @desc    Get store details by slug (Public storefront)
// @route   GET /api/stores/:slug
// @access  Public
const getStoreBySlug = async (req, res) => {
  try {
    const store = await Store.findOne({ slug: req.params.slug })
      .select("-paymentSettings -telegramGroupId")
      .populate("plan.planId");
    if (store) {
      const { plan, expiresAt } = await storePlan(store);
      store.plan = { planId: plan, expiresAt, isActive: true };
      // Only a merchant-selected offer may be advertised publicly.
      const id = store.branding?.bannerPromoId;
      if (typeof id === "string" && /^[a-f0-9]{24}$/i.test(id)) {
        try {
          const promo = await PromoCode.findOne({ _id: id, storeId: store._id });
          if (promo?.isActive && (!promo.validUntil || new Date(promo.validUntil) > new Date()) &&
              (!promo.usageLimit || Number(promo.usedCount) < Number(promo.usageLimit))) {
            const { code, discountType, discountValue, minPurchase, validUntil } = promo;
            store.bannerPromo = { code, discountType, discountValue, minPurchase, validUntil };
          }
        } catch (error) {
          console.error("Banner promo unavailable", error.message);
        }
      }
      res.set(
        "Cache-Control",
        "no-store",
      );
      res.json(store);
    } else {
      res.status(404).json({ message: "Store not found" });
    }
  } catch (error) {
    res
      .status(500)
      .json({
        message: "Request could not be completed",
        requestId: req.requestId,
      });
  }
};

// @desc    Get store customers based on orders
// @route   GET /api/stores/:id/customers
// @access  Private (Admin)
const getStoreCustomers = async (req, res) => {
  try {
    const store = await Store.findById(req.params.id);
    if (
      !store ||
      (store.ownerId.toString() !== req.user._id.toString() &&
        req.user.role !== "superadmin")
    ) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const customers = await aggregateStoreCustomers(req.params.id);
    res.json(customers);
  } catch (error) {
    res
      .status(500)
      .json({
        message: "Request could not be completed",
        requestId: req.requestId,
      });
  }
};

// @desc    Get store slug by custom domain
// @route   GET /api/stores/domain/:domain
// @access  Public
const getStoreSlugByDomain = async (req, res) => {
  try {
    const store = await Store.findOne({
      customDomain: req.params.domain,
    }).select("slug plan");
    if (store && (await storePlan(store)).plan.hasCustomDomain) {
      res.json({ slug: store.slug });
    } else {
      res.status(404).json({ message: "Store domain not found" });
    }
  } catch (error) {
    res
      .status(500)
      .json({
        message: "Request could not be completed",
        requestId: req.requestId,
      });
  }
};

export {
  getStores,
  createStore,
  updateStore,
  updatePaymentSettings,
  getStoreBySlug,
  getStoreCustomers,
  getStoreSlugByDomain,
};

export async function pairTelegram(req, res) {
  const code = randomBytes(9).toString("base64url");
  const expiresAt = new Date(Date.now() + 600000);
  const store = await Store.findOneAndUpdate(
    { _id: req.params.id, ownerId: req.user._id },
    {
      $set: { telegramLinkCode: code, telegramLinkExpiresAt: expiresAt },
      $unset: { telegramPending: 1 },
    },
  );
  if (!store) return res.sendStatus(404);
  res.set("Cache-Control", "no-store").json({ code, expiresAt });
}

export async function savePresets(req, res) {
  const presets = req.body.presets;
  const valid = (value) =>
    typeof value === "string" && value.trim() && value.length <= 100;
  const unique = (rows) =>
    Array.isArray(rows) &&
    rows.length <= 50 &&
    rows.every((row) => valid(row?.name)) &&
    new Set(rows.map((row) => row.name.trim().toLowerCase())).size ===
      rows.length;
  if (
    !unique(presets) ||
    !presets.every(
      (p) =>
        unique(p.variants) &&
        p.variants.length &&
        p.variants.every(
          (v) =>
            Array.isArray(v.options) &&
            v.options.length &&
            v.options.length <= 100 &&
            v.options.every((o) => valid(o) && !o.includes(",")),
        ),
    )
  ) {
    return res.status(400).json({ message: "Check preset names and options." });
  }
  const variantPresets = presets.map((p) => ({
    name: p.name.trim(),
    variants: p.variants.map((v) => ({
      name: v.name.trim(),
      options: [...new Set(v.options.map((o) => o.trim()))],
    })),
  }));
  const store = await Store.findOneAndUpdate(
    { _id: req.params.id, ownerId: req.user._id },
    { $set: { variantPresets } },
    { new: true },
  ).select("+variantPresets");
  if (!store) return res.sendStatus(404);
  res.json(store.variantPresets);
}
