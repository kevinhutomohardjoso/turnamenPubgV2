import crypto from 'crypto';

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam

function getSessionSecret() {
  if (process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.trim().length >= 8) {
    return process.env.ADMIN_SESSION_SECRET.trim();
  }
  const seed =
    process.env.GOOGLE_PRIVATE_KEY ||
    process.env.GOOGLE_SERVICE_ACCOUNT_JSON ||
    process.env.GOOGLE_SPREADSHEET_ID ||
    'vinnart-pubg-turnamen-default-session-key-2026';
  return crypto.createHash('sha256').update(seed).digest('hex');
}

function toBase64Url(input) {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(b64u) {
  let str = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4 !== 0) str += '=';
  return Buffer.from(str, 'base64').toString('utf8');
}

export function signAdminToken(adminId, username) {
  const payload = `${String(adminId || 'ADM001')}:${String(username || '').trim()}:${Date.now()}`;
  const payloadB64 = toBase64Url(payload);
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return `${payloadB64}.${sig}`;
}

export function parseAndVerifyTokenSignature(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigProvided] = parts;
  if (!payloadB64 || !sigProvided) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

  const bufProvided = Buffer.from(sigProvided, 'utf8');
  const bufExpected = Buffer.from(expectedSig, 'utf8');
  if (bufProvided.length !== bufExpected.length) return null;
  if (!crypto.timingSafeEqual(bufProvided, bufExpected)) return null;

  try {
    const decoded = fromBase64Url(payloadB64);
    const segs = decoded.split(':');
    if (segs.length < 3) return null;
    const adminId = String(segs[0] || '').trim();
    const username = String(segs[1] || '').trim();
    const issuedAt = Number(segs[2] || 0);
    if (!username || !Number.isFinite(issuedAt)) return null;
    if (Date.now() - issuedAt > TOKEN_TTL_MS) return null;
    return { adminId, username, issuedAt };
  } catch {
    return null;
  }
}
