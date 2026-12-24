const production = process.env.NODE_ENV === "production";
const origins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

export function allowedOrigin(origin) {
  if (!origin || origins.includes(origin)) return true;
  return (
    !production &&
    /^http:\/\/(?:[a-z0-9-]+\.)?(?:localhost|127\.0\.0\.1|192\.168\.1\.7(?:\.nip\.io)?)(?::\d+)?$/i.test(
      origin,
    )
  );
}

export function validateConfig() {
  if (!process.env.JWT_SECRET) throw Error("JWT_SECRET required");
  if (!/^\d{1,2}$/.test(process.env.TRUST_PROXY_HOPS || "0"))
    throw Error("Invalid proxy hop count");
  if (!production) return;
  if (Buffer.byteLength(process.env.JWT_SECRET) < 32)
    throw Error("JWT_SECRET requires at least 32 bytes");
  if (
    Buffer.from(process.env.MERCHANT_KEY_BASE64 || "", "base64").length !== 32
  )
    throw Error("Set MERCHANT_KEY_BASE64");
  if (
    !origins.length ||
    origins.some((o) => new URL(o).origin !== o || !o.startsWith("https://"))
  )
    throw Error("Set ALLOWED_ORIGINS to exact HTTPS origins");
  if (!Object.keys(JSON.parse(process.env.MFA_SECRETS || "{}")).length)
    throw Error("Configure MFA_SECRETS");
  if (!process.env.CUTLUY_WEBHOOK_SECRET && process.env.CUTLUY_API_KEY)
    throw Error("Missing payment webhook secret");
}

const privateFields = new Set([
  "password",
  "currentPassword",
  "cutluyApiKey",
  "telegramLinkCode",
  "telegramPending",
  "webhookSecret",
  "botToken",
  "__new",
  "__original",
]);
export function safeResponses(req, res, next) {
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 500) {
      console.error(
        JSON.stringify({
          event: "api_error",
          status: res.statusCode,
          requestId: req.requestId,
          route: req.route?.path,
        }),
      );
      return json({ message: "Request failed", requestId: req.requestId });
    }
    return json(body);
  };
  next();
}
export const redact = (key, value) =>
  privateFields.has(key) ? undefined : value;
