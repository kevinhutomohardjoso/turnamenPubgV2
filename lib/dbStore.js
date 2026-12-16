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

export function getDefaultRowsForSheet(sheetName) {
  const nowStamp = getNowJakartaStamp();
  if (sheetName === 'Settings') {
    return [
      ['NAMA_TURNAMEN', 'PUBG Mobile Indonesia Championship 2026', 'Judul utama turnamen'],
      ['SUB_HEADER', 'Rekapitulasi akumulasi poin, perolehan WWCD, dan evaluasi performa turnamen.', 'Sub judul turnamen'],
      ['MY_TEAM_NAME', 'Bigetron Red Aliens', 'Tim utama untuk monitoring khusus My Team'],
      ['POINT_CHICKEN', '3', 'Poin Juara 1 (WWCD)'],
      ['POINT_TOP2', '2', 'Poin Juara 2'],
      ['POINT_TOP3', '1', 'Poin Juara 3'],
      ['POINT_LAINNYA', '0', 'Poin #4+'],
      ['CONTACT_WHATSAPP', '081334023607', 'WhatsApp Admin'],
      ['CONTACT_TELEGRAM', '081334023607', 'Telegram Admin'],
      ['CONTACT_EMAIL', 'kevinhutomohardjoso@gmail.com', 'Email Penyelenggara'],
    ];
  }
  if (sheetName === 'Admins') {
    return [['ADM001', 'admin', 'admin123', 'Super Admin', 'Kevin Hutomo Hardjoso', nowStamp]];
  }
  return [];
}

function createInitialLocalDatabase() {
  const nowStamp = getNowJakartaStamp();
  const teams = [
    ['T01', 'Bigetron Red Aliens', 'Zuxxy', 'Luxxy', 'Ryzen', 'Genfos', 'UHigh', 'Misery', '-', '-', '2026-11-21'],
    ['T02', 'Alter Ego Ares', 'Rosemary', 'Okta', 'Alva', 'Hans4you', 'Badru', 'Zasbe', '-', '-', '2026-11-21'],
    ['T03', 'RRQ Ryu', 'Nerpehko', 'Asaa', 'Noerc2', 'Hexaz', 'Valdemort', '-', '-', '-', '2026-11-21'],
    ['T04', 'Morph Team', 'Boboho', 'Frenzzy', 'Rocky', 'Yummy', 'Mabro', '-', '-', '-', '2026-11-21'],
    ['T05', 'BOOM Esports', 'Reizy', 'Ponbit', 'Flyboy', 'Kent', 'Keymine', '-', '-', '-', '2026-11-21'],
    ['T06', 'EVOS Reborn', 'Microboy', 'RedFace', 'Linxx', 'Lapar', 'S1nyo', '-', '-', '-', '2026-11-21'],
    ['T07', 'Genesis Dogma', 'Satar', 'Nicesss', 'Daybot', 'Booms', 'Bangky', '-', '-', '-', '2026-11-21'],
    ['T08', 'Dewa United', 'Ucup', 'Spade', 'Steve', '2you', 'Jo', '-', '-', '-', '2026-11-21'],
    ['T09', '(Team Tambahan A)', '-', '-', '-', '-', '-', '-', '-', '-', '2026-11-21'],
    ['T10', '(Team Tambahan B)', '-', '-', '-', '-', '-', '-', '-', '-', '2026-11-21'],
    ['T11', '(Team Tambahan C)', '-', '-', '-', '-', '-', '-', '-', '-', '2026-11-21'],
    ['T12', '(Team Tambahan D)', '-', '-', '-', '-', '-', '-', '-', '-', '2026-11-21'],
    ['T13', '(Team Tambahan E)', '-', '-', '-', '-', '-', '-', '-', '-', '2026-11-21'],
    ['T14', '(Team Tambahan F)', '-', '-', '-', '-', '-', '-', '-', '-', '2026-11-21'],
    ['T15', '(Team Tambahan G)', '-', '-', '-', '-', '-', '-', '-', '-', '2026-11-21'],
    ['T16', '(Team Tambahan H)', '-', '-', '-', '-', '-', '-', '-', '-', '2026-11-21'],
  ];

  const matchesSeed = [
    [1, '2026-11-21', 'Morph Team', 'Bigetron Red Aliens', 'BOOM Esports'],
    [2, '2026-11-21', 'Alter Ego Ares', 'Bigetron Red Aliens', 'RRQ Ryu'],
    [3, '2026-11-22', 'Alter Ego Ares', 'Bigetron Red Aliens', 'Genesis Dogma'],
    [4, '2026-11-22', 'Bigetron Red Aliens', 'Alter Ego Ares', 'RRQ Ryu'],
    [5, '2026-11-22', 'EVOS Reborn', 'Alter Ego Ares', 'Bigetron Red Aliens'],
    [6, '2026-11-23', 'Bigetron Red Aliens', 'Alter Ego Ares', 'BOOM Esports'],
    [7, '2026-11-23', 'Bigetron Red Aliens', 'BOOM Esports', 'RRQ Ryu'],
    [8, '2026-11-23', 'RRQ Ryu', 'Bigetron Red Aliens', 'Alter Ego Ares'],
  ];

  const matches = matchesSeed.map(([mKe, date]) => [mKe, date, 'admin', nowStamp]);
  const matchDetails = [];
  const allTeamNames = teams.map((t) => t[1]);

  matchesSeed.forEach(([mKe, date, r1, r2, r3]) => {
    const podium = new Set([r1.toLowerCase(), r2.toLowerCase(), r3.toLowerCase()]);
    matchDetails.push([mKe, r1, 1, 'Chicken Dinner (WWCD)', 3, date]);
    matchDetails.push([mKe, r2, 2, 'Runner Up (#2)', 2, date]);
    matchDetails.push([mKe, r3, 3, 'Peringkat #3', 1, date]);
    let rank = 4;
    allTeamNames.forEach((tName) => {
      if (!podium.has(tName.toLowerCase())) {
        matchDetails.push([mKe, tName, rank++, 'Peringkat #4+', 0, date]);
      }
    });
  });

  const playerStats = [];
  const rawStats = {
    Zuxxy: [
      [1, '2026-11-21', 4, 2, 620],
      [2, '2026-11-21', 2, 1, 390],
      [3, '2026-11-22', 3, 3, 520],
      [4, '2026-11-22', 5, 2, 710],
      [5, '2026-11-22', 1, 2, 280],
      [6, '2026-11-23', 6, 3, 810],
      [7, '2026-11-23', 4, 2, 590],
      [8, '2026-11-23', 3, 2, 470],
    ],
    Luxxy: [
      [1, '2026-11-21', 3, 3, 510],
      [2, '2026-11-21', 4, 2, 580],
      [3, '2026-11-22', 2, 1, 340],
      [4, '2026-11-22', 4, 4, 630],
      [5, '2026-11-22', 2, 1, 310],
      [6, '2026-11-23', 3, 2, 480],
      [7, '2026-11-23', 5, 3, 690],
      [8, '2026-11-23', 3, 2, 440],
    ],
    Ryzen: [
      [1, '2026-11-21', 5, 1, 740],
      [2, '2026-11-21', 3, 2, 490],
      [3, '2026-11-22', 6, 2, 850],
      [4, '2026-11-22', 7, 1, 920],
      [5, '2026-11-22', 3, 2, 460],
      [6, '2026-11-23', 5, 3, 760],
      [7, '2026-11-23', 6, 2, 830],
      [8, '2026-11-23', 4, 1, 580],
    ],
    Genfos: [
      [1, '2026-11-21', 2, 4, 380],
      [2, '2026-11-21', 1, 3, 260],
      [3, '2026-11-22', 2, 3, 410],
      [4, '2026-11-22', 3, 2, 450],
      [5, '2026-11-22', 1, 1, 210],
      [6, '2026-11-23', 4, 1, 520],
      [7, '2026-11-23', 2, 4, 390],
      [8, '2026-11-23', 2, 3, 360],
    ],
  };
  let psCount = 1;
  Object.entries(rawStats).forEach(([pName, list]) => {
    list.forEach(([mKe, date, kill, assist, dmg]) => {
      playerStats.push([
        'PS' + String(psCount++).padStart(3, '0'),
        mKe,
        date,
        'Bigetron Red Aliens',
        pName,
        kill,
        assist,
        dmg,
        'admin',
        nowStamp,
      ]);
    });
  });

  return {
    Settings: { headers: [...CANONICAL_SHEET_HEADERS.Settings], rows: getDefaultRowsForSheet('Settings') },
    Admins: { headers: [...CANONICAL_SHEET_HEADERS.Admins], rows: getDefaultRowsForSheet('Admins') },
    Teams: { headers: [...CANONICAL_SHEET_HEADERS.Teams], rows: teams },
    Matches: { headers: [...CANONICAL_SHEET_HEADERS.Matches], rows: matches },
    MatchDetails: { headers: [...CANONICAL_SHEET_HEADERS.MatchDetails], rows: matchDetails },
    PlayerStats: { headers: [...CANONICAL_SHEET_HEADERS.PlayerStats], rows: playerStats },
    Penalties: { headers: [...CANONICAL_SHEET_HEADERS.Penalties], rows: [] },
    ActivityLogs: { headers: [...CANONICAL_SHEET_HEADERS.ActivityLogs], rows: [] },
  };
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
