function luhnValid(digits) {
  if (!/^\d{13,19}$/.test(digits)) return false;
  let total = 0;
  for (let i = digits.length - 1, idx = 0; i >= 0; i--, idx++) {
    let n = Number(digits[i]);
    if (idx % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    total += n;
  }
  return total % 10 === 0;
}

const SECRET_RE = /\b(?:sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,}|Bearer\s+[A-Za-z0-9._-]{16,})\b/g;
const UPI_RE = /\b[a-zA-Z0-9._-]{2,}@(?:okicici|okaxis|oksbi|okhdfcbank|ybl|ibl|axl|paytm|upi|apl|waicici)\b/gi;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g;
const CARD_RE = /\b(?:\d[ -]*?){13,19}\b/g;
const PHONE_RE = /(?<!\d)(?:\+91[\s-]?|0)?[6-9][0-9]{9}(?!\d)|\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{4}/g;
const AADHAAR_RE = /(?<![+\d])[2-9][0-9]{3}[\s-]?[0-9]{4}[\s-]?[0-9]{4}(?!\d)/g;
const OTP_RE = /(?:otp|pin|verification\s*code|passcode)\s*(?:is|:|=)?\s*(\d{4,8})\b/gi;

export function redactPiiLocal(text) {
  if (!text) return { sanitized_text: '', redactions: [], total_redacted: 0 };

  let sanitized = text;
  const counts = {};

  const sub = (regex, label, replacement) => {
    sanitized = sanitized.replace(regex, () => {
      counts[label] = (counts[label] || 0) + 1;
      return replacement;
    });
  };

  sub(SECRET_RE, 'API_SECRET', '[REDACTED_SECRET]');
  sub(UPI_RE, 'UPI_ID', '[REDACTED_UPI]');
  sub(EMAIL_RE, 'EMAIL', '[REDACTED_EMAIL]');
  sub(PAN_RE, 'PAN_ID', '[REDACTED_PAN]');

  sanitized = sanitized.replace(CARD_RE, (raw) => {
    const digits = raw.replace(/\D/g, '');
    if (luhnValid(digits)) {
      counts.PAYMENT_CARD = (counts.PAYMENT_CARD || 0) + 1;
      return '[REDACTED_CARD]';
    }
    return raw;
  });

  sub(PHONE_RE, 'PHONE', '[REDACTED_PHONE]');
  sub(AADHAAR_RE, 'AADHAAR_ID', '[REDACTED_AADHAAR]');

  sanitized = sanitized.replace(OTP_RE, (full, code) => {
    counts.OTP_CODE = (counts.OTP_CODE || 0) + 1;
    return full.replace(code, '[REDACTED_OTP]');
  });

  const redactions = Object.entries(counts).map(([type, count]) => ({ type, count }));
  const total_redacted = redactions.reduce((acc, r) => acc + r.count, 0);
  return { sanitized_text: sanitized, redactions, total_redacted };
}
