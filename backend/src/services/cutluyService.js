const CUTLUY_API_URL = 'https://cutluy.com/v1';

const cutluyRequest = async (path, { method = 'GET', body } = {}) => {
  const apiKey = process.env.CUTLUY_API_KEY;
  if (!apiKey) throw new Error('CUTLUY_API_KEY is not defined in environment variables');

  const headers = {
    'Authorization': `Bearer ${apiKey}`,
  };

  const fetchOptions = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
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
    err.response = { status: response.status, data };
    throw err;
  }

  return data;
};

/**
 * Generate a Payment QR Code via CutLuy API
 * @param {number} amount - The amount to charge
 * @param {string} referenceId - Your internal order ID
 * @returns {Promise<Object>} - Contains qr_string and id
 */
export const generateCutLuyPayment = async (amount, referenceId) => {
  try {
    return await cutluyRequest('/payments', {
      method: 'POST',
      body: {
        amount,
        reference_id: referenceId.toString(),
      },
    }); // Expected { qr_string, id, ... }
  } catch (error) {
    console.error('Error generating CutLuy payment:', error.response?.data || error.message);
    throw error;
  }
};

/**
 * Check Payment Status via CutLuy API (Manual Poll)
 * @param {string} paymentId - The ID returned from generateCutLuyPayment
 * @returns {Promise<Object>} - Contains the payment status
 */
export const checkCutLuyPaymentStatus = async (paymentId) => {
  try {
    return await cutluyRequest(`/payments/${paymentId}`); // Expected to contain status, e.g. "paid"
  } catch (error) {
    console.error('Error checking CutLuy payment status:', error.response?.data || error.message);
    throw error;
  }
};
