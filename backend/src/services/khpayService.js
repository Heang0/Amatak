import crypto from 'node:crypto';

const getKhpayApiUrl = () => (process.env.KHPAY_API_URL || 'https://khpay.site/api/v1').replace(/\/+$/, '');
const getKhpayUserAgent = () =>
  process.env.KHPAY_USER_AGENT || 'Amatak-Store-API/1.0 (+https://amatak-backend-sg.onrender.com)';

const khpayRequest = async (path, { method = 'GET', body, idempotencyKey } = {}) => {
  const apiKey = process.env.KHPAY_API_KEY;
  if (!apiKey) {
    const error = new Error('KHPAY_API_KEY is not configured on the backend.');
    error.statusCode = 503;
    throw error;
  }

  const clientRequestId = `amatak_${crypto.randomBytes(8).toString('hex')}`;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/json',
    'User-Agent': getKhpayUserAgent(),
    'X-Request-ID': clientRequestId,
  };

  const options = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  const response = await fetch(`${getKhpayApiUrl()}${path}`, options);
  const responseText = await response.text();
  let responseData;

  try {
    responseData = responseText ? JSON.parse(responseText) : {};
  } catch {
    responseData = {};
  }

  if (!response.ok || responseData.success === false) {
    const errorCode = responseData.error_code || responseData.code;
    const cfRay = response.headers.get('cf-ray');
    const serverHeader = response.headers.get('server');
    const contentType = response.headers.get('content-type');
    const requestId = responseData.request_id || response.headers.get('x-request-id');
    const responseMessage = responseData.error || responseData.message;
    const isCloudflareBlock =
      response.status === 403 &&
      !responseMessage &&
      Boolean(cfRay || serverHeader?.toLowerCase().includes('cloudflare'));

    console.error('[KHPay] Request failed:', {
      utcTimestamp: new Date().toISOString(),
      endpoint: path,
      method,
      status: response.status,
      server: serverHeader,
      contentType,
      cfRay,
      requestId: requestId || clientRequestId,
      errorCode,
      bodyPreview: responseMessage ? undefined : responseText.slice(0, 200),
    });

    const fallbackMessage = isCloudflareBlock
      ? 'KHPay blocked the deployment request at Cloudflare. Ask KHPay support to allowlist your server IP or exempt /api/v1/*.'
      : response.status === 403
      ? 'KHPay denied the request. Check the API key permissions and deployment IP allowlist.'
      : `KHPay request failed (${response.status}).`;
    const details = [
      `endpoint: ${path}`,
      errorCode && `code: ${errorCode}`,
      requestId && `request ID: ${requestId}`,
      !requestId && cfRay && `cf-ray: ${cfRay}`,
    ].filter(Boolean);
    const error = new Error(
      `${responseMessage || fallbackMessage}${details.length ? ` (${details.join('; ')})` : ''}`,
    );
    error.statusCode = response.status;
    error.code = errorCode;
    error.requestId = requestId || cfRay;
    throw error;
  }

  return responseData.data ?? responseData;
};

const normalizePaywayLink = (value) => {
  const url = new URL(value);
  url.hash = '';
  return url.toString().replace(/\/+$/, '');
};

export const getKhpayMerchantForLink = async (paywayLink) => {
  const merchants = await khpayRequest('/merchants');
  if (!Array.isArray(merchants)) {
    throw new Error('KHPay returned an invalid merchant list.');
  }

  const expectedLink = normalizePaywayLink(paywayLink);
  const merchant = merchants.find((entry) => {
    if (!entry?.id || !entry?.payway_link) return false;
    try {
      return normalizePaywayLink(entry.payway_link) === expectedLink;
    } catch {
      return false;
    }
  });

  if (!merchant) {
    const error = new Error('This ABA PayWay link is not added to your KHPay merchant accounts.');
    error.statusCode = 400;
    throw error;
  }

  if (merchant.cache_ready === false) {
    const error = new Error('This KHPay merchant is not connected yet. Connect it from the KHPay dashboard.');
    error.statusCode = 422;
    throw error;
  }

  return merchant;
};

export const generateKhpayPayment = async ({
  amount,
  currency,
  note,
  merchantId,
  metadata,
  idempotencyKey,
}) => {
  const payment = await khpayRequest('/qr/generate', {
    method: 'POST',
    idempotencyKey,
    body: {
      amount: Number(amount.toFixed(2)),
      currency,
      note,
      merchant_id: merchantId,
      metadata,
    },
  });

  if (!payment.transaction_id || !payment.payment_url) {
    throw new Error('KHPay did not return a transaction ID and hosted payment URL.');
  }

  let paymentUrl;
  try {
    paymentUrl = new URL(payment.payment_url);
  } catch {
    throw new Error('KHPay returned an invalid hosted payment URL.');
  }
  if (paymentUrl.protocol !== 'https:') {
    throw new Error('KHPay returned a non-HTTPS hosted payment URL.');
  }

  return payment;
};

export const checkKhpayPaymentStatus = async (transactionId) => {
  return khpayRequest(`/qr/check/${encodeURIComponent(transactionId)}`);
};

export const expireKhpayPayment = async (transactionId) => {
  return khpayRequest(`/qr/expire/${encodeURIComponent(transactionId)}`, {
    method: 'POST',
  });
};
