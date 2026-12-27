const CUTLUY_API_URL = (process.env.CUTLUY_API_URL || 'https://cutluy.com/v1').replace(/\/+$/, '');

const cutluyRequest = async (path, { method = 'GET', body, apiKey, idempotencyKey, signal } = {}) => {
  const resolvedKey = (apiKey || process.env.CUTLUY_API_KEY || '').trim();
  if (!resolvedKey) {
    const err = new Error('CUTLUY_API_KEY is not configured for this store or backend.');
    err.statusCode = 400;
    throw err;
  }

  const headers = {
    'Authorization': `Bearer ${resolvedKey}`,
    'Accept': 'application/json',
  };

  const fetchOptions = { method, headers };
  if (signal) fetchOptions.signal = signal;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
  }
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  const response = await fetch(`${CUTLUY_API_URL}${path}`, fetchOptions);
  const rawText = await response.text();
  let data = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText;
    }
  }

  if (!response.ok) {
    const err = new Error(data?.message || `CutLuy API responded with status ${response.status}`);
    err.statusCode = response.status;
    err.code = data?.error;
    err.response = { status: response.status, data };
    throw err;
  }

  return data;
};

/**
 * Generate a Payment QR Code via CutLuy API
 * @param {number} amount - The amount to charge (USD, min 0.01)
 * @param {string} referenceId - Your internal order ID
 * @param {Object} [options] - Optional apiKey, idempotencyKey, and metadata
 * @returns {Promise<Object>} - Contains id, qr_string, checkout_url, status, expires_at
 */
export const generateCutLuyPayment = async (amount, referenceId, options = {}) => {
  const { apiKey, idempotencyKey, metadata } = options;
  const roundedAmount = Number(Number(amount).toFixed(2));
  if (!Number.isFinite(roundedAmount) || roundedAmount < 0.01) {
    const err = new Error('Minimum CutLuy payment amount is $0.01 USD.');
    err.statusCode = 400;
    throw err;
  }

  try {
    const body = {
      amount: roundedAmount,
      reference_id: referenceId.toString(),
    };
    if (metadata !== undefined) body.metadata = metadata;
    if (idempotencyKey) body.idempotency_key = idempotencyKey;

    return await cutluyRequest('/payments', {
      method: 'POST',
      apiKey,
      idempotencyKey,
      body,
    });
  } catch (error) {
    console.error('Error generating CutLuy payment:', error.response?.data || error.message);
    throw error;
  }
};

/**
 * Check Payment Status via CutLuy API (Manual Poll)
 * @param {string} paymentId - The ID returned from generateCutLuyPayment
 * @param {Object} [options] - Optional apiKey matching the store that created the payment
 * @returns {Promise<Object>} - Contains the payment status
 */
export const checkCutLuyPaymentStatus = async (paymentId, options = {}) => {
  const { apiKey } = options;
  try {
    return await cutluyRequest(`/payments/${encodeURIComponent(paymentId)}`, { apiKey, signal: options.signal });
  } catch (error) {
    console.error('Error checking CutLuy payment status:', error.response?.data || error.message);
    throw error;
  }
};

/**
 * Check CutLuy Account Usage / Quota
 * @param {Object} [options] - Optional apiKey
 * @returns {Promise<Object>}
 */
export const getCutLuyUsage = async (options = {}) => {
  return cutluyRequest('/usage', { apiKey: options.apiKey });
};
