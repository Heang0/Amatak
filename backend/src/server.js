import { sweepPayments } from "./services/paymentSweep.js";
import { schedulePurchaseAlerts } from "./services/purchaseAlerts.js";
import "dotenv/config";
import { monitorSecurity } from "./middleware/securityAlerts.js";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

import express from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import { randomUUID } from "node:crypto";
import {
  allowedOrigin,
  validateConfig,
  safeResponses,
  redact,
} from "./middleware/httpSecurity.js";
import rateLimit from "express-rate-limit";
import {
  dbOperatorSanitize,
  xssSanitize,
} from "./middleware/securityMiddleware.js";
import connectDB from "./config/db.js";

// Connect to PostgreSQL/Supabase
validateConfig();
await connectDB();

// Init telegram bot AFTER env vars are loaded (dynamic import ensures this)
await import("./services/telegramBot.js");

import { warmGoogleCertificates } from "./controllers/authController.js";
import authRoutes from "./routes/authRoutes.js";
import planRoutes from "./routes/planRoutes.js";
import storeRoutes from "./routes/storeRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import superadminRoutes from "./routes/superadminRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import promoRoutes from "./routes/promoRoutes.js";
import translateRoutes from "./routes/translateRoutes.js";
import merchantTools from "./routes/merchantTools.js";
import searchRoutes from "./routes/searchRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";

const app = express();
app.set("json replacer", redact);
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS || 0));
app.use((req, res, next) => {
  req.requestId = randomUUID();
  res.set("X-Request-ID", req.requestId);
  res.set("Cache-Control", "no-store");
  next();
});
app.use(monitorSecurity);
app.use(safeResponses);

// Middleware
// Set Security HTTP Headers
app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  }),
);
app.use(helmet.crossOriginResourcePolicy({ policy: "cross-origin" }));
app.use(compression({ threshold: 1024 }));

// Configure CORS
app.use((req, res, next) => {
  const origin = req.get("origin");
  if (!allowedOrigin(origin)) {
    console.warn(
      JSON.stringify({
        event: "cors_origin_rejected",
        origin,
        method: req.method,
        requestId: req.requestId,
      }),
    );
    return res
      .status(403)
      .json({
        message: "Request origin is not allowed",
        code: "ORIGIN_NOT_ALLOWED",
        requestId: req.requestId,
      });
  }
  next();
});
app.use(
  cors({
    origin: (origin, cb) => cb(null, allowedOrigin(origin)),
    credentials: true,
  }),
);

// Global Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 mins
  max: 500, // Limit each IP to 500 requests per window
  message: "Too many requests from this IP, please try again later.",
});
// Separate public storefront traffic from protected API traffic.
const publicReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: "Too many storefront requests. Please try again shortly.",
});

const publicImageLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  message: "Too many image requests. Please try again shortly.",
});

app.use("/api", (req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return limiter(req, res, next);
  }

  const pathname = req.path;

  if (/^\/products\/image\/[a-f0-9]{24}\/[a-f0-9]{24}\/?$/i.test(pathname)) {
    return publicImageLimiter(req, res, next);
  }

  const publicRead =
    /^\/stores\/[^/]+\/?$/i.test(pathname) ||
    /^\/stores\/domain\/[^/]+\/?$/i.test(pathname) ||
    /^\/products\/store\/[a-f0-9]{24}\/?$/i.test(pathname) ||
    /^\/products\/[^/]+\/?$/i.test(pathname) ||
    /^\/categories\/store\/[a-f0-9]{24}\/?$/i.test(pathname);

  if (publicRead) {
    return publicReadLimiter(req, res, next);
  }

  return limiter(req, res, next);
});

// Preserve the exact webhook body for CutLuy HMAC signature verification.
app.use("/api/translate", express.json({ limit: "32kb" }));
app.use(
  express.json({
    limit: "10kb",
    verify: (req, res, buf) => {
      if (req.originalUrl.split("?")[0] === "/api/payments/webhook/cutluy") {
        req.rawBody = Buffer.from(buf);
      }
    },
  }),
);

// Reject database operator-like keys in request input.
app.use(dbOperatorSanitize);

// Data Sanitization against XSS
app.use(xssSanitize);

// Serve static uploads folder
const __dirname = path.resolve();
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Routes
app.use("/api/upload", rateLimit({ windowMs: 60000, limit: 30 }));
app.use("/api/users/profile", rateLimit({ windowMs: 900000, limit: 20 }));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/superadmin/plans", planRoutes);
app.use("/api/superadmin", superadminRoutes);
app.use("/api/stores", storeRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/merchant", merchantTools);
app.use("/api/promos", promoRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/translate", translateRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/payments", paymentRoutes);

app.get("/", (req, res) => {
  res.send("Amatak API is running...");
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status =
    error.code === "LIMIT_FILE_SIZE"
      ? 413
      : error.name === "MulterError"
        ? 400
        : [400, 413, 415].includes(error.status)
          ? error.status
          : 500;
  res
    .status(status)
    .json({
      message:
        status === 413 ? "Upload or request too large" : "Request failed",
      requestId: req.requestId,
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  warmGoogleCertificates();
  if (process.env.CUTLUY_PAYMENT_SWEEP === 'true') {
    setInterval(sweepPayments, 60000).unref();
  }
  if (process.env.TELEGRAM_BOT_TOKEN) {
    setInterval(() => schedulePurchaseAlerts(null), 60000).unref();
  }
  console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});
