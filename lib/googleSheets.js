import crypto from 'crypto';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

let cachedAccessToken = null;
let cachedTokenExpiry = 0;

function extractSpreadsheetId(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const match = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : s;
}

export function getGoogleSheetsConfig() {
  const spreadsheetId = extractSpreadsheetId(process.env.GOOGLE_SPREADSHEET_ID);
  let clientEmail = String(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim();
  let privateKey = String(process.env.GOOGLE_PRIVATE_KEY || '').trim();

  if ((!clientEmail || !privateKey) && process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
      if (parsed.client_email) clientEmail = String(parsed.client_email).trim();
      if (parsed.private_key) privateKey = String(parsed.private_key).trim();
    } catch {
      // Abaikan jika JSON env invalid
    }
  }

  if (privateKey) {
    privateKey = privateKey.replace(/\\n/g, '\n');
  }

  const configured = Boolean(spreadsheetId && clientEmail && privateKey);
  return { configured, spreadsheetId, clientEmail, privateKey };
}

function base64UrlEncode(data) {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function getAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && now < cachedTokenExpiry - 60) {
    return cachedAccessToken;
  }

  const { configured, clientEmail, privateKey } = getGoogleSheetsConfig();
  if (!configured) {
    throw new Error('Konfigurasi Google Sheets Service Account belum lengkap.');
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: SHEETS_SCOPE,
      aud: OAUTH_TOKEN_URL,
      exp: now + 3600,
      iat: now,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const res = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal autentikasi Google OAuth (${res.status}): ${errText}`);
  }

  const json = await res.json();
  cachedAccessToken = json.access_token;
  cachedTokenExpiry = now + (Number(json.expires_in) || 3500);
  return cachedAccessToken;
}

async function sheetsFetch(path, options = {}) {
  const { spreadsheetId } = getGoogleSheetsConfig();
  const token = await getAccessToken();
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}${path}`;

  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Sheets API Error (${res.status}): ${errText}`);
  }
  return res.json();
}

let ensuredSheetsCacheKey = '';

export async function ensureSheetsExist(canonicalMap, defaultRowsProvider) {
  const { spreadsheetId } = getGoogleSheetsConfig();
  const cacheKey = `${spreadsheetId}::${Object.keys(canonicalMap).join(',')}`;
  if (ensuredSheetsCacheKey === cacheKey) return;

  const meta = await sheetsFetch('?fields=sheets.properties(sheetId,title)');
  const existingTitles = new Set((meta.sheets || []).map((s) => s.properties?.title).filter(Boolean));
  const missingNames = Object.keys(canonicalMap).filter((name) => !existingTitles.has(name));

  if (missingNames.length > 0) {
    await sheetsFetch(':batchUpdate', {
      method: 'POST',
      body: JSON.stringify({
        requests: missingNames.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    });

    for (const sName of missingNames) {
      const headers = canonicalMap[sName];
      const seedRows = typeof defaultRowsProvider === 'function' ? defaultRowsProvider(sName) : [];
      const values = [headers, ...(Array.isArray(seedRows) ? seedRows : [])];
      await sheetsFetch(`/values/${encodeURIComponent(`${sName}!A1`)}?valueInputOption=RAW`, {
        method: 'PUT',
        body: JSON.stringify({ values }),
      });
    }
  }
  ensuredSheetsCacheKey = cacheKey;
}

export async function batchReadSheets(canonicalMap, defaultRowsProvider) {
  await ensureSheetsExist(canonicalMap, defaultRowsProvider);

  const sheetNames = Object.keys(canonicalMap);
  const rangesQuery = sheetNames
    .map((name) => `ranges=${encodeURIComponent(`${name}!A:Z`)}`)
    .join('&');

  const data = await sheetsFetch(
    `/values:batchGet?${rangesQuery}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`
  );

  const result = {};
  const valueRanges = data.valueRanges || [];
  sheetNames.forEach((sName, idx) => {
    const vr = valueRanges[idx] || {};
    const values = Array.isArray(vr.values) ? vr.values : [];
    const canonicalHeaders = canonicalMap[sName];
    if (values.length === 0) {
      result[sName] = { headers: [...canonicalHeaders], rows: [] };
    } else {
      const rawHeaders = values[0].map((h) => String(h || '').trim());
      const headers = rawHeaders.length >= canonicalHeaders.length ? rawHeaders : canonicalHeaders;
      const rows = values.slice(1).filter((r) =>
        Array.isArray(r) && r.some((cell) => cell !== '' && cell !== null && cell !== undefined)
      );
      result[sName] = { headers, rows };
    }
  });

  return result;
}

export async function replaceSheetValues(sheetName, headers, rows) {
  const rangeClear = encodeURIComponent(`${sheetName}!A:Z`);
  await sheetsFetch(`/values/${rangeClear}:clear`, {
    method: 'POST',
    body: JSON.stringify({}),
  });

  const cleanRows = Array.isArray(rows) ? rows : [];
  const allValues = [headers, ...cleanRows];
  const rangeStart = encodeURIComponent(`${sheetName}!A1`);
  await sheetsFetch(`/values/${rangeStart}?valueInputOption=RAW`, {
    method: 'PUT',
    body: JSON.stringify({ values: allValues }),
  });
}

export async function replaceAllSheetsValues(sheetsPayload, canonicalMap) {
  const sheetNames = Object.keys(canonicalMap);
  await ensureSheetsExist(canonicalMap);

  const clearRanges = sheetNames.map((s) => `${s}!A:Z`);
  await sheetsFetch('/values:batchClear', {
    method: 'POST',
    body: JSON.stringify({ ranges: clearRanges }),
  });

  const data = sheetNames.map((sName) => {
    const headers = canonicalMap[sName];
    const entry = sheetsPayload[sName] || { headers, rows: [] };
    const rows = Array.isArray(entry.rows) ? entry.rows : [];
    return {
      range: `${sName}!A1`,
      values: [headers, ...rows],
    };
  });

  await sheetsFetch('/values:batchUpdate', {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data,
    }),
  });
}
