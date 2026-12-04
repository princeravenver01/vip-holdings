const crypto = require('crypto');

const TTPAY_ERROR_CODES = {
  10001: 'Gateway System Exception',
  10002: 'Business System Exception',
  20001: 'Insufficient Merchant Interface Permissions',
  20002: 'Merchant Does Not Exist',
  20003: 'Insufficient Merchant Balance',
  30001: 'Missing Required Parameters',
  30002: 'Missing Signature Parameters',
  30013: 'Missing Application ID Parameter',
  30014: 'Missing Country/Region Parameter',
  40001: 'Invalid Signature',
  40013: 'Invalid Application ID',
  40014: 'Invalid IP Address',
  50001: 'Order Does Not Exist',
  50002: 'Order Has Been Closed',
  50003: 'Order Has Timed Out',
  60001: 'Country/Region Does Not Exist',
  60002: 'Wallet Not Activated',
  70001: 'No Available Channels',
  70002: 'Channel Does Not Exist',
  80001: 'Order Already Exists',
};

function sortObjectKeys(data) {
  if (data === null || typeof data !== 'object') {
    return data;
  }
  if (Array.isArray(data)) {
    return data.map(sortObjectKeys);
  }
  const sorted = {};
  for (const key of Object.keys(data).sort()) {
    sorted[key] = sortObjectKeys(data[key]);
  }
  return sorted;
}

class TtpayGateway {
  constructor({
    baseUrl = process.env.TTPAY_BASE_URL || 'https://api.ttpay.ph',
    appId = process.env.TTPAY_APP_ID || '0ae697047add9c1f6e1684ad77edd0a9',
    appSecret = process.env.TTPAY_APP_SECRET || 'c3113f679c67b0ac6e79d87ae1e4da21',
    country = process.env.TTPAY_COUNTRY || 'PH',
  } = {}) {
    this.baseUrl = String(baseUrl).replace(/\/+$/, '');
    this.appId = String(appId || '').trim();
    this.appSecret = String(appSecret || '').trim();
    this.country = String(country || 'PH').trim();
  }

  sign(payload) {
    const sorted = sortObjectKeys(payload || {});
    const parts = [];
    for (const key of Object.keys(sorted)) {
      const value = sorted[key];
      let strVal;
      if (value === null || value === undefined) {
        strVal = '';
      } else if (typeof value === 'object') {
        strVal = JSON.stringify(value);
      } else {
        strVal = String(value);
      }
      parts.push(`${key}=${strVal}`);
    }
    const signString = `${parts.join('&')}&app_id=${this.appId}`;
    return crypto.createHmac('sha256', this.appSecret).update(signString, 'utf8').digest('hex');
  }

  verifyCallback(payload, receivedSign) {
    if (!payload || typeof payload !== 'object' || !receivedSign) return false;
    const dataToSign = { ...payload };
    delete dataToSign.sign;
    delete dataToSign.sign_type;
    const expected = this.sign(dataToSign);
    const a = Buffer.from(String(expected).toLowerCase(), 'utf8');
    const b = Buffer.from(String(receivedSign).trim().toLowerCase(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  async post(endpoint, payload) {
    if (!this.appId || !this.appSecret) {
      return { code: -3, message: 'TTpay credentials are not configured.', data: null };
    }
    const sign = this.sign(payload);
    const url = `${this.baseUrl}${endpoint}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'app-id': this.appId,
          country: this.country,
          'sign-type': '2',
          sign,
          'User-Agent': 'VIP Holdings-PH/1.0',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const rawText = await res.text();
      let decoded;
      try {
        decoded = JSON.parse(rawText);
      } catch {
        const msg =
          res.status === 403
            ? `Gateway access blocked (HTTP 403 on ${url}). Please verify IP whitelisting in TTpay Merchant Portal.`
            : `Invalid response from gateway (HTTP ${res.status} on ${url}).`;
        return { code: -2, message: msg, data: null, _raw: rawText.slice(0, 200) };
      }

      if (decoded && typeof decoded.code === 'number' && decoded.code !== 0) {
        if (TTPAY_ERROR_CODES[decoded.code]) {
          decoded.message = `${TTPAY_ERROR_CODES[decoded.code]} (Code ${decoded.code})`;
        }
      }
      return decoded;
    } catch (err) {
      return {
        code: -1,
        message: `Gateway network error: ${err?.message || 'Request failed'}`,
        data: null,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  createPayment(payload) {
    return this.post('/api/payment/create', payload);
  }

  createQrph(payload) {
    return this.post('/api/payment/create/qrcode', payload);
  }

  queryOrder(payload) {
    return this.post('/api/payment/query', payload);
  }

  createPayout(payload) {
    return this.post('/api/transfer/create', payload);
  }

  queryTransfer(payload) {
    return this.post('/api/transfer/query', payload);
  }

  queryWallets(referenceId = crypto.randomUUID()) {
    return this.post('/api/customer/wallets', { reference_id: referenceId });
  }
}

module.exports = {
  TtpayGateway,
  TTPAY_ERROR_CODES,
};
