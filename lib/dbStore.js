import fs from 'fs';
import path from 'path';
import {
  getGoogleSheetsConfig,
  batchReadSheets,
  replaceSheetValues,
  replaceAllSheetsValues,
} from './googleSheets.js';

export const CANONICAL_SHEET_HEADERS = {
  Settings: ['Kunci', 'Nilai', 'Keterangan'],
  Admins: ['AdminID', 'Username', 'PasswordHash', 'Peran', 'NamaLengkap', 'DibuatPada'],
  Teams: ['TeamID', 'NamaTim', 'Inti1', 'Inti2', 'Inti3', 'Inti4', 'Cadangan1', 'Cadangan2', 'Cadangan3', 'Cadangan4', 'DibuatPada'],
  Matches: ['MatchKe', 'Tanggal', 'DicatatOleh', 'DibuatPada'],
  MatchDetails: ['MatchKe', 'NamaTim', 'Peringkat', 'KeteranganHasil', 'Poin', 'Tanggal'],
  PlayerStats: ['StatID', 'MatchKe', 'Tanggal', 'NamaTim', 'NamaPlayer', 'Kill', 'Assist', 'Damage', 'DicatatOleh', 'DibuatPada'],
  Penalties: ['PenaltyID', 'MatchKe', 'Tanggal', 'NamaTim', 'PoinPengurangan', 'Keterangan', 'DicatatOleh', 'DibuatPada'],
  ActivityLogs: ['LogID', 'Waktu', 'Kategori', 'Aktor', 'Aksi', 'Detail', 'Perangkat', 'Durasi', 'Sumber'],
};

function getNowJakartaStamp() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t)?.value || '00';
    return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
  } catch {
    return new Date().toISOString().slice(0, 19).replace('T', ' ');
  }
}

let _cachedDefaultSeed = null;

function loadDefaultSeed() {
  if (_cachedDefaultSeed) return _cachedDefaultSeed;
  try {
    const seedPath = path.join(process.cwd(), 'lib', 'defaultSeed.json');
    if (fs.existsSync(/*turbopackIgnore: true*/ seedPath)) {
      _cachedDefaultSeed = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ seedPath, 'utf8'));
      return _cachedDefaultSeed;
    }
  } catch {
    // fallback below
  }
  return null;
}

export function getDefaultRowsForSheet(sheetName) {
  const seed = loadDefaultSeed();
  const seededRows = seed?.sheets?.[sheetName]?.rows;
  if (Array.isArray(seededRows) && seededRows.length > 0) {
    return structuredClone(seededRows);
  }
  const nowStamp = getNowJakartaStamp();
  if (sheetName === 'Settings') {
    return [
      ['NAMA_TURNAMEN', 'TURNAMEN PUBG MOBILE #WARSALESROOM', 'Judul utama turnamen (dapat diedit admin)'],
      ['SUB_HEADER', 'BY VINNART ( KEYPUNK )', 'Sub judul turnamen (dapat diedit admin)'],
      ['MY_TEAM_NAME', 'JBR', 'Nama tim utama untuk monitoring khusus di menu My Team'],
      ['POINT_CHICKEN', 3, 'Poin untuk Juara 1 (Chicken Dinner / WWCD)'],
      ['POINT_TOP2', 2, 'Poin untuk Peringkat 2 (Runner Up)'],
      ['POINT_TOP3', 1, 'Poin untuk Peringkat 3'],
      ['POINT_LAINNYA', 0, 'Poin untuk peringkat 4 ke bawah'],
      ['CONTACT_WHATSAPP', 81334023607, 'Nomor WhatsApp admin resmi turnamen'],
      ['CONTACT_TELEGRAM', 81334023607, 'Kontak/Nomor Telegram admin resmi turnamen'],
      ['CONTACT_EMAIL', 'kevinhutomohardjoso@gmail.com', 'Alamat Email resmi penyelenggara turnamen'],
    ];
  }
  if (sheetName === 'Admins') {
    return [['ADM001', 'admin', 'admin123', 'Super Admin', 'Kevin Hutomo Hardjoso', nowStamp]];
  }
  return [];
}

function createInitialLocalDatabase() {
  const seed = loadDefaultSeed();
  const initial = {};
  Object.keys(CANONICAL_SHEET_HEADERS).forEach((sName) => {
    const seededRows = seed?.sheets?.[sName]?.rows;
    initial[sName] = {
      headers: [...CANONICAL_SHEET_HEADERS[sName]],
      rows: Array.isArray(seededRows) ? structuredClone(seededRows) : getDefaultRowsForSheet(sName),
    };
  });
  return initial;
}

function getLocalDbPath() {
  if (process.env.LOCAL_DB_PATH) return process.env.LOCAL_DB_PATH;
  if (process.env.VERCEL) {
    return '/tmp/vinnart-pubg-db.json';
  }
  return path.join(process.cwd(), '.data', 'db.json');
}

function readLocalDbFile() {
  const dbPath = getLocalDbPath();
  if (!fs.existsSync(/*turbopackIgnore: true*/ dbPath)) {
    const initial = createInitialLocalDatabase();
    fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(/*turbopackIgnore: true*/ dbPath, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(/*turbopackIgnore: true*/ dbPath, 'utf8');
  const parsed = JSON.parse(raw);
  const normalized = {};
  Object.keys(CANONICAL_SHEET_HEADERS).forEach((sName) => {
    const entry = parsed[sName];
    normalized[sName] = {
      headers: [...CANONICAL_SHEET_HEADERS[sName]],
      rows: entry && Array.isArray(entry.rows) ? entry.rows : [],
    };
  });
  return normalized;
}

function writeLocalDbFile(db) {
  const dbPath = getLocalDbPath();
  fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(dbPath), { recursive: true });
  const tmpPath = `${dbPath}.tmp`;
  fs.writeFileSync(/*turbopackIgnore: true*/ tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(/*turbopackIgnore: true*/ tmpPath, /*turbopackIgnore: true*/ dbPath);
}

export function getStorageStatus() {
  const gs = getGoogleSheetsConfig();
  return {
    mode: gs.configured ? 'google-sheets' : 'local-file',
    isVercel: Boolean(process.env.VERCEL),
    googleSheetsConfigured: gs.configured,
    spreadsheetIdMasked: gs.spreadsheetId
      ? `${gs.spreadsheetId.slice(0, 6)}...${gs.spreadsheetId.slice(-4)}`
      : null,
  };
}

export async function loadAllSheets() {
  const gs = getGoogleSheetsConfig();
  if (gs.configured) {
    const sheets = await batchReadSheets(CANONICAL_SHEET_HEADERS, getDefaultRowsForSheet);
    // Pastikan Admins minimal memiliki 1 akun jika sheet Admins masih kosong sama sekali
    if (!sheets.Admins.rows || sheets.Admins.rows.length === 0) {
      const defAdmins = getDefaultRowsForSheet('Admins');
      sheets.Admins.rows = defAdmins;
      await replaceSheetValues('Admins', CANONICAL_SHEET_HEADERS.Admins, defAdmins);
    }
    if (!sheets.Settings.rows || sheets.Settings.rows.length === 0) {
      const defSettings = getDefaultRowsForSheet('Settings');
      sheets.Settings.rows = defSettings;
      await replaceSheetValues('Settings', CANONICAL_SHEET_HEADERS.Settings, defSettings);
    }
    return sheets;
  }
  return readLocalDbFile();
}

export async function saveSingleSheet(sheetName, rows) {
  const headers = CANONICAL_SHEET_HEADERS[sheetName];
  if (!headers) throw new Error(`Sheet tidak dikenal: ${sheetName}`);

  const gs = getGoogleSheetsConfig();
  if (gs.configured) {
    await replaceSheetValues(sheetName, headers, rows);
    return;
  }
  const db = readLocalDbFile();
  db[sheetName] = { headers: [...headers], rows: Array.isArray(rows) ? rows : [] };
  writeLocalDbFile(db);
}

export async function saveMultipleSheets(updatesMap) {
  const gs = getGoogleSheetsConfig();
  if (gs.configured) {
    await Promise.all(
      Object.entries(updatesMap).map(([sName, rows]) => {
        const headers = CANONICAL_SHEET_HEADERS[sName];
        if (!headers) return Promise.resolve();
        return replaceSheetValues(sName, headers, rows);
      })
    );
    return;
  }
  const db = readLocalDbFile();
  Object.entries(updatesMap).forEach(([sName, rows]) => {
    const headers = CANONICAL_SHEET_HEADERS[sName];
    if (headers) {
      db[sName] = { headers: [...headers], rows: Array.isArray(rows) ? rows : [] };
    }
  });
  writeLocalDbFile(db);
}

export async function replaceEntireDatabase(sheetsPayload) {
  const gs = getGoogleSheetsConfig();
  if (gs.configured) {
    await replaceAllSheetsValues(sheetsPayload, CANONICAL_SHEET_HEADERS);
    return;
  }
  const nextDb = {};
  Object.keys(CANONICAL_SHEET_HEADERS).forEach((sName) => {
    const entry = sheetsPayload[sName] || {};
    nextDb[sName] = {
      headers: [...CANONICAL_SHEET_HEADERS[sName]],
      rows: Array.isArray(entry.rows) ? entry.rows : [],
    };
  });
  writeLocalDbFile(nextDb);
}
