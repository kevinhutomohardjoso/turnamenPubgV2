import { signAdminToken, parseAndVerifyTokenSignature } from './auth.js';
import {
  CANONICAL_SHEET_HEADERS,
  getDefaultRowsForSheet,
  getStorageStatus,
  loadAllSheets,
  saveSingleSheet,
  saveMultipleSheets,
  replaceEntireDatabase,
} from './dbStore.js';

function formatJakartaYmd(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function formatJakartaTimestamp(date = new Date()) {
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
    }).formatToParts(date);
    const get = (t) => parts.find((p) => p.type === t)?.value || '00';
    return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
  } catch {
    return date.toISOString().slice(0, 19).replace('T', ' ');
  }
}

function sheetToObjects(sheetEntry, canonicalHeaders) {
  if (!sheetEntry || !Array.isArray(sheetEntry.rows)) return [];
  const headers = Array.isArray(sheetEntry.headers) && sheetEntry.headers.length > 0
    ? sheetEntry.headers
    : canonicalHeaders;

  return sheetEntry.rows.map((row, idx) => {
    const obj = { _rowIndex: idx + 2 };
    headers.forEach((h, cIdx) => {
      let val = row[cIdx] !== undefined && row[cIdx] !== null ? row[cIdx] : '';
      if (val instanceof Date) {
        val = formatJakartaYmd(val);
      }
      obj[h] = val;
    });
    return obj;
  });
}

export function isAdditionalTeam(teamName) {
  if (!teamName) return false;
  const clean = String(teamName).trim().toLowerCase();
  return (
    /^(?:\(?\s*(?:team|tim)?\s*tambahan\s*[a-z0-9]+\s*\)?)$/i.test(clean) ||
    /\b(?:team|tim)?\s*tambahan\s+[a-z0-9]+\b/i.test(clean)
  );
}

function normalizeTeamKey(name) {
  return String(name || '').trim().toLowerCase();
}

function parseMatchKeNumber(rawVal) {
  if (typeof rawVal === 'number' && !isNaN(rawVal) && isFinite(rawVal) && rawVal > 0) {
    return Math.floor(rawVal);
  }
  const s = String(rawVal || '').trim();
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  const m = s.match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

function parsePlacementRank(rawRank, desc, parsedPoints) {
  const rankStr = String(rawRank !== undefined && rawRank !== null ? rawRank : '').trim();
  if (rankStr !== '') {
    if (/^\d+$/.test(rankStr)) return parseInt(rankStr, 10);
    const numMatch = rankStr.match(/\d+/);
    if (numMatch) return parseInt(numMatch[0], 10);
  }
  const descLower = String(desc || '').toLowerCase();
  if (descLower.includes('pelanggaran') || descLower.includes('sanksi') || parsedPoints < 0) return 0;
  if (descLower.includes('chicken') || descLower.includes('wwcd') || descLower.includes('juara 1')) return 1;
  if (descLower.includes('runner up') || descLower.includes('#2')) return 2;
  if (descLower.includes('#3') || descLower.includes('top 3')) return 3;
  return rankStr === '' ? -1 : 0;
}

function resolveMatchDetailPoints(rawPoints, placement, isPenalty) {
  let pts = NaN;
  if (rawPoints !== undefined && rawPoints !== null && String(rawPoints).trim() !== '') {
    const direct = Number(rawPoints);
    if (!isNaN(direct) && isFinite(direct)) {
      pts = direct;
    } else {
      const numMatch = String(rawPoints).match(/-?\d+(?:\.\d+)?/);
      if (numMatch) pts = parseFloat(numMatch[0]);
    }
  }
  if (isPenalty) {
    return !isNaN(pts) && pts !== 0 ? -Math.abs(pts) : 0;
  }
  const rankDefault = placement === 1 ? 3 : placement === 2 ? 2 : placement === 3 ? 1 : 0;
  if (isNaN(pts)) return rankDefault;
  if (placement >= 1 && placement <= 3 && pts === 0) return rankDefault;
  return pts;
}

export function parseDateParts(rawDate) {
  if (rawDate === undefined || rawDate === null || rawDate === '') return null;
  if (typeof rawDate === 'number' && isFinite(rawDate) && rawDate >= 25569 && rawDate <= 80000) {
    const ms = Math.round((rawDate - 25569) * 86400 * 1000);
    const dObj = new Date(ms);
    const y = dObj.getUTCFullYear();
    const m = dObj.getUTCMonth() + 1;
    const d = dObj.getUTCDate();
    return {
      year: y,
      month: m,
      day: d,
      ymd: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    };
  }
  if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
    const y = rawDate.getFullYear();
    const m = rawDate.getMonth() + 1;
    const d = rawDate.getDate();
    return {
      year: y,
      month: m,
      day: d,
      ymd: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    };
  }
  const s = String(rawDate).trim();
  let m = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (m) {
    const y = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const d = parseInt(m[3], 10);
    return {
      year: y,
      month: mo,
      day: d,
      ymd: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    };
  }
  m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (m) {
    const d = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10);
    const y = parseInt(m[3], 10);
    return {
      year: y,
      month: mo,
      day: d,
      ymd: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    };
  }
  const dObj = new Date(s);
  if (!isNaN(dObj.getTime())) {
    const y = dObj.getFullYear();
    const mo = dObj.getMonth() + 1;
    const d = dObj.getDate();
    return {
      year: y,
      month: mo,
      day: d,
      ymd: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    };
  }
  return null;
}

function isMatchInGlobalFilter(dateStr, globalMode, globalValue) {
  if (!globalMode || globalMode === 'all' || !globalValue) return true;
  if (!dateStr) return false;
  const p = parseDateParts(dateStr);
  const ymd = p ? p.ymd : String(dateStr).substring(0, 10);
  if (globalMode === 'date') {
    const valParts = parseDateParts(globalValue);
    const targetYmd = valParts ? valParts.ymd : String(globalValue).substring(0, 10);
    return ymd === targetYmd;
  }
  if (globalMode === 'month') {
    return ymd.substring(0, 7) === String(globalValue).substring(0, 7);
  }
  if (globalMode === 'year') {
    return ymd.substring(0, 4) === String(globalValue).substring(0, 4);
  }
  return true;
}

function parseDateStr(str) {
  if (str instanceof Date) return str;
  const parts = String(str).substring(0, 10).split('-');
  if (parts.length === 3) {
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }
  return new Date();
}

function isDateInPeriod(dateStr, period, refDateStr) {
  if (period === 'all') return true;
  if (!dateStr) return false;

  const d = parseDateStr(dateStr);
  const ref = parseDateStr(refDateStr);

  if (period === 'daily') return dateStr === refDateStr;
  if (period === 'weekly') {
    const refDay = ref.getDay();
    const startOfWeek = new Date(ref.getTime() - refDay * 24 * 60 * 60 * 1000);
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
    return d >= startOfWeek && d <= endOfWeek;
  }
  if (period === 'monthly') {
    return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
  }
  if (period === 'yearly') {
    return d.getFullYear() === ref.getFullYear();
  }
  return true;
}

function getFormattedMatches(matches, matchDetailsRaw) {
  const sorted = [...matches].sort((a, b) => {
    if (b.date !== a.date) return String(b.date || '').localeCompare(String(a.date || ''));
    return b.matchKe - a.matchKe;
  });
  return sorted.map((m) => {
    const targetKe = parseMatchKeNumber(m.matchKe);
    const targetUid = m.matchUid || (m.date ? `${String(m.date).slice(0, 7)}::${targetKe}` : '');
    const details = matchDetailsRaw.filter((d) =>
      d._matchUid ? d._matchUid === targetUid : parseMatchKeNumber(d.MatchKe) === targetKe
    );
    const nonPenalty = details.filter((d) => {
      const descLower = String(d.KeteranganHasil || '').toLowerCase();
      const rawPts = Number(d.Poin);
      const rawRankStr = String(d.Peringkat !== undefined && d.Peringkat !== null ? d.Peringkat : '').trim();
      return !(
        rawRankStr === '0' ||
        descLower.includes('pelanggaran') ||
        descLower.includes('sanksi') ||
        (!isNaN(rawPts) && rawPts < 0)
      );
    });
    const findRank = (targetRank) =>
      nonPenalty.find((d) => {
        const rawPts = Number(d.Poin);
        return parsePlacementRank(d.Peringkat, d.KeteranganHasil, isNaN(rawPts) ? 0 : rawPts) === targetRank;
      });
    const chicken = findRank(1);
    const top2 = findRank(2);
    const top3 = findRank(3);

    return {
      matchKe: m.matchKe,
      date: m.date,
      chickenTeam: chicken ? String(chicken.NamaTim || '').trim() : '-',
      top2Team: top2 ? String(top2.NamaTim || '').trim() : '-',
      top3Team: top3 ? String(top3.NamaTim || '').trim() : '-',
      totalTeams: nonPenalty.length,
    };
  });
}

function buildMyTeamData(myTeamName, teams, playerStatsRaw) {
  const myTeamInfo =
    teams.find((t) => t.teamName.toLowerCase() === String(myTeamName || '').toLowerCase()) ||
    (teams.length > 0 ? teams[0] : { teamName: myTeamName || '', inti: [], cadangan: [] });

  const currentTeamName = myTeamInfo.teamName || '';
  const intiSet = new Set((myTeamInfo.inti || []).filter((p) => p && p !== '-'));
  const cadSet = new Set((myTeamInfo.cadangan || []).filter((p) => p && p !== '-'));

  const playerSummaries = {};
  const rosterAll = [...(myTeamInfo.inti || []), ...(myTeamInfo.cadangan || [])].filter((p) => p && p !== '-');
  rosterAll.forEach((pName) => {
    playerSummaries[pName] = {
      playerName: pName,
      teamName: currentTeamName,
      role: intiSet.has(pName) ? 'Inti' : 'Cadangan',
      matchesPlayed: 0,
      totalKills: 0,
      avgKills: 0,
      totalAssists: 0,
      avgAssists: 0,
      totalDamage: 0,
      avgDamage: 0,
      highestKills: 0,
      highestDamage: 0,
      killContribution: 0,
      assistContribution: 0,
      damageContribution: 0,
      teamContribution: 0,
      matchHistory: [],
    };
  });

  playerStatsRaw.forEach((ps) => {
    const tName = String(ps.NamaTim || '').trim();
    const pName = String(ps.NamaPlayer || '').trim();
    if (!pName) return;

    if (tName.toLowerCase() === currentTeamName.toLowerCase()) {
      if (!playerSummaries[pName]) {
        playerSummaries[pName] = {
          playerName: pName,
          teamName: currentTeamName,
          role: intiSet.has(pName) ? 'Inti' : cadSet.has(pName) ? 'Cadangan' : 'Anggota',
          matchesPlayed: 0,
          totalKills: 0,
          avgKills: 0,
          totalAssists: 0,
          avgAssists: 0,
          totalDamage: 0,
          avgDamage: 0,
          highestKills: 0,
          highestDamage: 0,
          killContribution: 0,
          assistContribution: 0,
          damageContribution: 0,
          teamContribution: 0,
          matchHistory: [],
        };
      }

      const kill = Number(ps.Kill || 0);
      const assist = Number(ps.Assist || 0);
      const damage = Number(ps.Damage || 0);
      const matchKe = Number(ps.MatchKe || 1);
      const pDate = parseDateParts(ps.Tanggal);
      const dateStr = pDate ? pDate.ymd : ps.Tanggal ? String(ps.Tanggal).substring(0, 10) : '';

      const summary = playerSummaries[pName];
      summary.matchesPlayed += 1;
      summary.totalKills += kill;
      summary.totalAssists += assist;
      summary.totalDamage += damage;
      if (kill > summary.highestKills) summary.highestKills = kill;
      if (damage > summary.highestDamage) summary.highestDamage = damage;

      summary.matchHistory.push({
        statId: ps.StatID,
        matchKe,
        date: dateStr,
        kill,
        assist,
        damage,
      });
    }
  });

  const playersList = Object.values(playerSummaries);
  const teamTotalKills = playersList.reduce((acc, p) => acc + p.totalKills, 0);
  const teamTotalAssists = playersList.reduce((acc, p) => acc + p.totalAssists, 0);
  const teamTotalDamage = playersList.reduce((acc, p) => acc + p.totalDamage, 0);

  playersList.forEach((ps) => {
    if (ps.matchesPlayed > 0) {
      ps.avgKills = Number((ps.totalKills / ps.matchesPlayed).toFixed(2));
      ps.avgAssists = Number((ps.totalAssists / ps.matchesPlayed).toFixed(2));
      ps.avgDamage = Math.round(ps.totalDamage / ps.matchesPlayed);
    }
    ps.killContribution = teamTotalKills > 0 ? Number(((ps.totalKills / teamTotalKills) * 100).toFixed(1)) : 0;
    ps.assistContribution = teamTotalAssists > 0 ? Number(((ps.totalAssists / teamTotalAssists) * 100).toFixed(1)) : 0;
    ps.damageContribution = teamTotalDamage > 0 ? Number(((ps.totalDamage / teamTotalDamage) * 100).toFixed(1)) : 0;

    let activeAspects = 0;
    let sumAspects = 0;
    if (teamTotalKills > 0) { activeAspects++; sumAspects += ps.killContribution; }
    if (teamTotalAssists > 0) { activeAspects++; sumAspects += ps.assistContribution; }
    if (teamTotalDamage > 0) { activeAspects++; sumAspects += ps.damageContribution; }
    ps.teamContribution = activeAspects > 0 ? Number((sumAspects / activeAspects).toFixed(1)) : 0;

    ps.matchHistory.sort((a, b) => a.matchKe - b.matchKe);
  });

  const comparisonTable = [...playersList].sort((a, b) => {
    if (b.totalKills !== a.totalKills) return b.totalKills - a.totalKills;
    return b.totalDamage - a.totalDamage;
  });
  comparisonTable.forEach((p, idx) => { p.rank = idx + 1; });

  return {
    teamName: currentTeamName,
    roster: myTeamInfo,
    players: playersList.map((p) => p.playerName),
    playerSummaries,
    comparisonTable,
    allTeamsList: teams.map((t) => t.teamName),
  };
}

function buildDailyCalendarMatrix(matches, matchDetailsRaw, teams, reqYear, reqMonth) {
  const now = new Date();
  let year = reqYear ? Number(reqYear) : null;
  let month = reqMonth ? Number(reqMonth) : null;

  if (!year || !month) {
    if (matches && matches.length > 0) {
      for (let i = matches.length - 1; i >= 0; i--) {
        const p = parseDateParts(matches[i].date);
        if (p) {
          year = year || p.year;
          month = month || p.month;
          break;
        }
      }
    }
  }
  year = year || now.getFullYear();
  month = month || now.getMonth() + 1;

  const daysInMonth = new Date(year, month, 0).getDate();
  const dayNamesIndo = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const monthNamesIndo = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  const matchesMap = {};
  const matchesMapByKe = {};
  const datesWithMatch = new Set();

  matches.forEach((m) => {
    const mKe = parseMatchKeNumber(m.matchKe);
    if (!mKe) return;
    const p = parseDateParts(m.date);
    const mUid = m.matchUid || (p ? `${p.ymd.slice(0, 7)}::${mKe}` : String(mKe));
    const entry = { matchKe: mKe, matchUid: mUid, date: m.date, parts: p };
    matchesMap[mUid] = entry;
    matchesMapByKe[mKe] = entry;
    if (p && p.year === year && p.month === month) {
      datesWithMatch.add(p.day);
    }
  });

  const daysHeader = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dateObj = new Date(year, month - 1, day);
    const dayOfWeek = dateObj.getDay();
    const mStr = month < 10 ? '0' + month : '' + month;
    const dStr = day < 10 ? '0' + day : '' + day;
    daysHeader.push({
      dayNumber: day,
      dayName: dayNamesIndo[dayOfWeek],
      isSunday: dayOfWeek === 0,
      dateStr: `${year}-${mStr}-${dStr}`,
      hasMatch: datesWithMatch.has(day),
    });
  }

  const filteredTeams = teams.filter((t) => !isAdditionalTeam(t.teamName));
  const pointsMap = {};
  const playedMap = {};

  filteredTeams.forEach((t) => {
    const k = t.teamName.trim().toLowerCase();
    pointsMap[k] = {};
    playedMap[k] = {};
    for (let day = 1; day <= daysInMonth; day++) {
      pointsMap[k][day] = 0;
      playedMap[k][day] = false;
    }
  });

  matchDetailsRaw.forEach((d) => {
    const tName = String(d.NamaTim || '').trim();
    if (!tName || isAdditionalTeam(tName)) return;

    const k = normalizeTeamKey(tName);
    if (!pointsMap[k]) return;

    const matchKe = d._matchKeNum || parseMatchKeNumber(d.MatchKe);
    const matchInfo = d._matchUid
      ? matchesMap[d._matchUid]
      : matchesMap[`${year}-${String(month).padStart(2, '0')}::${matchKe}`] || matchesMapByKe[matchKe];
    if (!matchInfo || !matchInfo.parts) return;

    if (matchInfo.parts.year === year && matchInfo.parts.month === month) {
      const dayNum = matchInfo.parts.day;
      const rawPts = Number(d.Poin);
      const descStr = String(d.KeteranganHasil || '');
      const rawRankStr = String(d.Peringkat !== undefined && d.Peringkat !== null ? d.Peringkat : '').trim();
      const isPenalty =
        rawRankStr === '0' ||
        descStr.toLowerCase().includes('pelanggaran') ||
        descStr.toLowerCase().includes('sanksi') ||
        (!isNaN(rawPts) && rawPts < 0);
      const placement = parsePlacementRank(d.Peringkat, descStr, isNaN(rawPts) ? 0 : rawPts);
      const pts = resolveMatchDetailPoints(d.Poin, placement, isPenalty);

      pointsMap[k][dayNum] = (pointsMap[k][dayNum] || 0) + pts;
      if (!isPenalty) playedMap[k][dayNum] = true;
    }
  });

  const rows = filteredTeams.map((t) => {
    const k = t.teamName.trim().toLowerCase();
    const tPoints = pointsMap[k] || {};
    const tPlayed = playedMap[k] || {};
    let totalMonthPoints = 0;
    const dayCells = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const pts = tPoints[day] || 0;
      const played = !!tPlayed[day];
      totalMonthPoints += pts;
      const dayInfo = daysHeader[day - 1];
      dayCells.push({
        dayNumber: day,
        points: pts,
        playedOnDay: played,
        hasMatchOnDay: dayInfo.hasMatch,
      });
    }

    return {
      teamName: t.teamName,
      dayCells,
      totalMonthPoints,
    };
  });

  rows.sort((a, b) => b.totalMonthPoints - a.totalMonthPoints);

  return {
    year,
    month,
    monthName: `${monthNamesIndo[month - 1]} ${year}`,
    daysHeader,
    rows,
  };
}

async function verifyAdminSession(token) {
  const parsed = parseAndVerifyTokenSignature(token);
  if (!parsed) return { ok: false, admin: null, message: 'Akses ditolak! Anda harus login sebagai Admin.' };
  const sheets = await loadAllSheets();
  const admins = sheetToObjects(sheets.Admins, CANONICAL_SHEET_HEADERS.Admins);
  const matched = admins.find(
    (a) => String(a.Username || '').trim().toLowerCase() === parsed.username.toLowerCase()
  );
  if (!matched) {
    return { ok: false, admin: null, message: 'Sesi Admin tidak valid atau akun telah dihapus.' };
  }
  return { ok: true, admin: matched, sheets };
}

async function verifyAdminCredentialsForSession(token, username, password) {
  const session = await verifyAdminSession(token);
  if (!session.ok) {
    return { ok: false, message: 'Sesi Admin tidak valid atau telah berakhir. Silakan login ulang.' };
  }
  const inputUser = String(username || '').trim();
  const inputPass = String(password || '').trim();
  if (!inputUser || !inputPass) {
    return { ok: false, message: 'ID Admin dan Password konfirmasi wajib diisi.' };
  }
  if (inputUser.toLowerCase() !== String(session.admin.Username || '').trim().toLowerCase()) {
    return { ok: false, message: 'ID Admin konfirmasi harus sesuai dengan akun Admin yang sedang login.' };
  }
  if (String(session.admin.PasswordHash || '').trim() !== inputPass) {
    return { ok: false, message: 'ID Admin atau Password konfirmasi salah!' };
  }
  return { ok: true, admin: session.admin, sheets: session.sheets };
}

function cascadeTeamRenameInRows(sheets, oldName, newName) {
  const cleanOld = normalizeTeamKey(oldName);
  const cleanNew = String(newName || '').trim();
  const counts = { matchDetails: 0, playerStats: 0, settings: 0, penalties: 0 };

  const mdRows = sheets.MatchDetails.rows.map((r) => {
    const row = [...r];
    if (normalizeTeamKey(row[1]) === cleanOld) {
      row[1] = cleanNew;
      counts.matchDetails++;
    }
    return row;
  });

  const psRows = sheets.PlayerStats.rows.map((r) => {
    const row = [...r];
    if (normalizeTeamKey(row[3]) === cleanOld) {
      row[3] = cleanNew;
      counts.playerStats++;
    }
    return row;
  });

  const penRows = sheets.Penalties.rows.map((r) => {
    const row = [...r];
    if (normalizeTeamKey(row[3]) === cleanOld) {
      row[3] = cleanNew;
      counts.penalties++;
    }
    return row;
  });

  const setRows = sheets.Settings.rows.map((r) => {
    const row = [...r];
    const k = String(row[0] || '').trim().toUpperCase();
    if ((k === 'MY_TEAM_NAME' || k === 'ACTIVETEAM') && normalizeTeamKey(row[1]) === cleanOld) {
      row[1] = cleanNew;
      counts.settings++;
    }
    return row;
  });

  return { mdRows, psRows, penRows, setRows, counts };
}

// ============================================================================
// PUBLIC & ADMIN RPC ACTIONS
// ============================================================================

export async function getDashboardData(
  filterPeriod,
  startDateStr,
  endDateStr,
  reqYear,
  reqMonth,
  globalFilterMode,
  globalFilterValue,
  reqCalendarMode
) {
  try {
    const sheets = await loadAllSheets();
    const settingsRaw = sheetToObjects(sheets.Settings, CANONICAL_SHEET_HEADERS.Settings);
    const teamsRaw = sheetToObjects(sheets.Teams, CANONICAL_SHEET_HEADERS.Teams);
    const matchesRaw = sheetToObjects(sheets.Matches, CANONICAL_SHEET_HEADERS.Matches);
    const matchDetailsRaw = sheetToObjects(sheets.MatchDetails, CANONICAL_SHEET_HEADERS.MatchDetails);
    const playerStatsRaw = sheetToObjects(sheets.PlayerStats, CANONICAL_SHEET_HEADERS.PlayerStats);
    const penaltiesRaw = sheetToObjects(sheets.Penalties, CANONICAL_SHEET_HEADERS.Penalties);

    let tournamentTitle = 'PUBG Mobile Indonesia Championship 2026';
    let tournamentSub = 'Rekapitulasi akumulasi poin, perolehan WWCD, dan evaluasi performa turnamen.';
    let myTeamName = '';
    let contactWA = '081334023607';
    let contactTG = '081334023607';
    let contactEmail = 'kevinhutomohardjoso@gmail.com';

    settingsRaw.forEach((s) => {
      const k = String(s.Kunci || s.Key || '').toUpperCase();
      const val = String(s.Nilai || '').trim();
      if (k === 'NAMA_TURNAMEN' && val) tournamentTitle = val;
      if (k === 'SUB_HEADER' && val) tournamentSub = val;
      if (k === 'MY_TEAM_NAME' && val) myTeamName = val;
      if (k === 'CONTACT_WHATSAPP' && val) contactWA = val;
      if (k === 'CONTACT_TELEGRAM' && val) contactTG = val;
      if (k === 'CONTACT_EMAIL' && val) contactEmail = val;
    });

    const today = new Date();
    const todayStr = formatJakartaYmd(today);
    const todayParts = parseDateParts(todayStr);

    const matchesByUid = {};
    const matchOccurrencesByKe = {};
    const monthMaxMatchKe = {};
    let maxMatchKeOverall = 0;

    matchesRaw.forEach((m) => {
      const mKe = parseMatchKeNumber(m.MatchKe);
      if (!mKe) return;
      if (mKe > maxMatchKeOverall) maxMatchKeOverall = mKe;
      const p = parseDateParts(m.Tanggal || m.Date) || todayParts;
      const dateFormatted = p ? p.ymd : todayStr;
      const monthKey = dateFormatted.slice(0, 7);
      const matchUid = `${monthKey}::${mKe}`;
      const isNewUid = !matchesByUid[matchUid];
      matchesByUid[matchUid] = {
        matchKe: mKe,
        monthKey,
        matchUid,
        date: dateFormatted,
        recordedBy: m.DicatatOleh || 'admin',
      };
      if (isNewUid) {
        if (!matchOccurrencesByKe[mKe]) matchOccurrencesByKe[mKe] = [];
        matchOccurrencesByKe[mKe].push(matchUid);
      }
      if (!monthMaxMatchKe[monthKey] || mKe > monthMaxMatchKe[monthKey]) {
        monthMaxMatchKe[monthKey] = mKe;
      }
    });

    const datedUidsInDetails = new Set();
    matchDetailsRaw.forEach((d) => {
      const mKe = parseMatchKeNumber(d.MatchKe);
      if (!mKe) return;
      const dp = d.Tanggal ? parseDateParts(d.Tanggal) : null;
      if (dp) datedUidsInDetails.add(`${dp.ymd.slice(0, 7)}::${mKe}`);
    });

    const undatedOccCursor = {};
    const seenTeamsInLegacyBlock = {};
    let activeLegacyKe = null;

    const matchDetailsNormalized = matchDetailsRaw
      .map((d) => {
        const mKe = parseMatchKeNumber(d.MatchKe);
        if (!mKe) return null;
        if (mKe > maxMatchKeOverall) maxMatchKeOverall = mKe;
        const dp = d.Tanggal ? parseDateParts(d.Tanggal) : null;
        let matchUid = '';
        if (dp) {
          matchUid = `${dp.ymd.slice(0, 7)}::${mKe}`;
        } else {
          const occAll = matchOccurrencesByKe[mKe] || [];
          const occList = occAll.filter((u) => !datedUidsInDetails.has(u));
          const pool = occList.length > 0 ? occList : occAll;
          const tKey = normalizeTeamKey(d.NamaTim);
          const descLower = String(d.KeteranganHasil || '').toLowerCase();
          const rawPts = Number(d.Poin);
          const rawRankStr = String(d.Peringkat !== undefined && d.Peringkat !== null ? d.Peringkat : '').trim();
          const isPenalty =
            rawRankStr === '0' ||
            descLower.includes('pelanggaran') ||
            descLower.includes('sanksi') ||
            (!isNaN(rawPts) && rawPts < 0);

          if (undatedOccCursor[mKe] === undefined) {
            undatedOccCursor[mKe] = 0;
            seenTeamsInLegacyBlock[mKe] = new Set();
          } else if (
            !isPenalty &&
            ((tKey && seenTeamsInLegacyBlock[mKe].has(tKey)) ||
              (activeLegacyKe !== mKe && seenTeamsInLegacyBlock[mKe].size > 0))
          ) {
            if (undatedOccCursor[mKe] + 1 < pool.length) {
              undatedOccCursor[mKe] += 1;
              seenTeamsInLegacyBlock[mKe] = new Set();
            }
          }
          if (!isPenalty && tKey) seenTeamsInLegacyBlock[mKe].add(tKey);
          activeLegacyKe = mKe;
          matchUid = pool[undatedOccCursor[mKe]] || pool[pool.length - 1] || `unknown::${mKe}`;
        }
        return { ...d, _matchKeNum: mKe, _matchUid: matchUid };
      })
      .filter(Boolean);

    const allMatches = Object.values(matchesByUid).sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.matchKe - b.matchKe;
    });

    const gMode = String(globalFilterMode || 'all').trim().toLowerCase();
    const gVal = String(globalFilterValue || '').trim();
    const matches = allMatches.filter((m) => isMatchInGlobalFilter(m.date, gMode, gVal));

    const scopedPlayerStats = playerStatsRaw.filter((ps) => {
      const pDate = parseDateParts(ps.Tanggal);
      const dateStr = pDate ? pDate.ymd : ps.Tanggal ? String(ps.Tanggal).substring(0, 10) : '';
      return isMatchInGlobalFilter(dateStr, gMode, gVal);
    });

    const filteredMatches = matches.filter((m) => {
      if (startDateStr && endDateStr) {
        return m.date >= startDateStr && m.date <= endDateStr;
      }
      return isDateInPeriod(m.date, filterPeriod || 'all', todayStr);
    });
    const filteredMatchUids = new Set(filteredMatches.map((m) => m.matchUid));

    const allUniqueMatchDates = [...new Set(matches.map((m) => m.date).filter(Boolean))].sort();
    const activeMatchDates = [...new Set(filteredMatches.map((m) => m.date).filter(Boolean))].sort();

    const targetMatchDate =
      activeMatchDates.length > 0
        ? activeMatchDates[activeMatchDates.length - 1]
        : allUniqueMatchDates.length > 0
        ? allUniqueMatchDates[allUniqueMatchDates.length - 1]
        : null;

    const targetMatches = targetMatchDate ? matches.filter((m) => m.date === targetMatchDate) : [];
    const targetMatchUids = new Set(targetMatches.map((m) => m.matchUid));

    const priorMatches = targetMatchDate
      ? matches.filter((m) =>
          startDateStr ? m.date >= startDateStr && m.date < targetMatchDate : m.date < targetMatchDate
        )
      : [];
    const priorMatchUids = new Set(priorMatches.map((m) => m.matchUid));

    const allTeams = teamsRaw.map((t) => ({
      teamId: String(t.TeamID || t.NamaTim || '').trim(),
      teamName: String(t.NamaTim || 'Tim PUBG').trim(),
      inti: [t.Inti1 || '-', t.Inti2 || '-', t.Inti3 || '-', t.Inti4 || '-'],
      cadangan: [t.Cadangan1 || '-', t.Cadangan2 || '-', t.Cadangan3 || '-', t.Cadangan4 || '-'],
    }));

    const officialTeams = allTeams.filter((t) => !isAdditionalTeam(t.teamName));

    if (!myTeamName || !officialTeams.some((t) => normalizeTeamKey(t.teamName) === normalizeTeamKey(myTeamName))) {
      myTeamName = officialTeams.length > 0 ? officialTeams[0].teamName : '';
    }

    const teamStats = {};
    officialTeams.forEach((t) => {
      const tKey = normalizeTeamKey(t.teamName);
      if (!tKey || teamStats[tKey]) return;
      teamStats[tKey] = {
        teamId: t.teamId,
        teamName: t.teamName,
        inti: t.inti,
        cadangan: t.cadangan,
        matchesPlayed: 0,
        chickenCount: 0,
        top2Count: 0,
        top3Count: 0,
        totalPoints: 0,
        todayPoints: 0,
        winRate: 0,
        priorPoints: 0,
        priorChickens: 0,
        prevRank: 0,
        rankDiff: 0,
        rankTrend: 'same',
      };
    });

    const nonPenaltyByKey = {};
    const penaltyRows = [];
    matchDetailsNormalized.forEach((d) => {
      const teamName = String(d.NamaTim || '').trim();
      if (!teamName || isAdditionalTeam(teamName)) return;
      const mUid = d._matchUid;
      if (!mUid) return;
      const rawPts = Number(d.Poin);
      const descLower = String(d.KeteranganHasil || '').toLowerCase();
      const rawRankStr = String(d.Peringkat !== undefined && d.Peringkat !== null ? d.Peringkat : '').trim();
      const isPenalty =
        rawRankStr === '0' ||
        descLower.includes('pelanggaran') ||
        descLower.includes('sanksi') ||
        (!isNaN(rawPts) && rawPts < 0);
      if (isPenalty) {
        penaltyRows.push(d);
      } else {
        nonPenaltyByKey[`${mUid}::${normalizeTeamKey(teamName)}`] = d;
      }
    });
    const sanitizedDetails = [...Object.values(nonPenaltyByKey), ...penaltyRows];

    sanitizedDetails.forEach((d) => {
      const teamName = String(d.NamaTim || '').trim();
      const tKey = normalizeTeamKey(teamName);
      if (!tKey || isAdditionalTeam(teamName)) return;

      if (!teamStats[tKey]) {
        const foundT = allTeams.find((x) => normalizeTeamKey(x.teamName) === tKey);
        teamStats[tKey] = {
          teamId: foundT ? foundT.teamId : teamName,
          teamName: foundT ? foundT.teamName : teamName,
          inti: foundT ? foundT.inti : ['-', '-', '-', '-'],
          cadangan: foundT ? foundT.cadangan : ['-', '-', '-', '-'],
          matchesPlayed: 0,
          chickenCount: 0,
          top2Count: 0,
          top3Count: 0,
          totalPoints: 0,
          todayPoints: 0,
          winRate: 0,
          priorPoints: 0,
          priorChickens: 0,
          prevRank: 0,
          rankDiff: 0,
          rankTrend: 'same',
        };
      }

      const stats = teamStats[tKey];
      const mUid = d._matchUid;
      const rawPts = Number(d.Poin);
      const descStr = String(d.KeteranganHasil || '');
      const descLower = descStr.toLowerCase();
      const rawRankStr = String(d.Peringkat !== undefined && d.Peringkat !== null ? d.Peringkat : '').trim();
      const isPenalty =
        rawRankStr === '0' ||
        descLower.includes('pelanggaran') ||
        descLower.includes('sanksi') ||
        (!isNaN(rawPts) && rawPts < 0);
      const placement = parsePlacementRank(d.Peringkat, descStr, isNaN(rawPts) ? 0 : rawPts);
      const points = resolveMatchDetailPoints(d.Poin, placement, isPenalty);

      const isChicken = !isPenalty && placement === 1;
      const isTop2 = !isPenalty && placement === 2;
      const isTop3 = !isPenalty && placement === 3;

      if (filteredMatchUids.has(mUid)) {
        if (!isPenalty) stats.matchesPlayed += 1;
        if (isChicken) stats.chickenCount += 1;
        if (isTop2) stats.top2Count += 1;
        if (isTop3) stats.top3Count += 1;
        stats.totalPoints += points;
        if (isPenalty) {
          stats.penaltyPoints = (stats.penaltyPoints || 0) + Math.abs(points);
        }
      }
      if (targetMatchUids.has(mUid)) stats.todayPoints += points;
      if (priorMatchUids.has(mUid)) {
        stats.priorPoints += points;
        if (isChicken) stats.priorChickens += 1;
      }
    });

    let hasPriorBaseline = priorMatches.length > 0;
    const prevRankMap = {};

    if (hasPriorBaseline) {
      const priorStandings = Object.values(teamStats)
        .filter((t) => !isAdditionalTeam(t.teamName))
        .map((t) => ({
          teamKey: normalizeTeamKey(t.teamName),
          priorPoints: t.priorPoints,
          priorChickens: t.priorChickens,
        }));
      priorStandings.sort((a, b) => {
        if (b.priorPoints !== a.priorPoints) return b.priorPoints - a.priorPoints;
        if (b.priorChickens !== a.priorChickens) return b.priorChickens - a.priorChickens;
        return a.teamKey.localeCompare(b.teamKey);
      });
      priorStandings.forEach((t, idx) => { prevRankMap[t.teamKey] = idx + 1; });
    } else if (targetMatches.length > 1) {
      const maxMatchKe = Math.max(...targetMatches.map((m) => m.matchKe));
      const day1PriorPoints = {};
      const day1PriorChickens = {};
      officialTeams.forEach((t) => {
        const tKey = normalizeTeamKey(t.teamName);
        day1PriorPoints[tKey] = 0;
        day1PriorChickens[tKey] = 0;
      });
      sanitizedDetails.forEach((d) => {
        const tName = String(d.NamaTim || '').trim();
        const tKey = normalizeTeamKey(tName);
        if (!tKey || isAdditionalTeam(tName)) return;
        const mKe = d._matchKeNum || parseMatchKeNumber(d.MatchKe);
        if (targetMatchUids.has(d._matchUid) && mKe < maxMatchKe) {
          const rawPts = Number(d.Poin);
          const descStr = String(d.KeteranganHasil || '');
          const rawRankStr = String(d.Peringkat !== undefined && d.Peringkat !== null ? d.Peringkat : '').trim();
          const isPenalty =
            rawRankStr === '0' ||
            descStr.toLowerCase().includes('pelanggaran') ||
            descStr.toLowerCase().includes('sanksi') ||
            (!isNaN(rawPts) && rawPts < 0);
          const placement = parsePlacementRank(d.Peringkat, descStr, isNaN(rawPts) ? 0 : rawPts);
          const pts = resolveMatchDetailPoints(d.Poin, placement, isPenalty);
          day1PriorPoints[tKey] = (day1PriorPoints[tKey] || 0) + pts;
          if (!isPenalty && placement === 1) day1PriorChickens[tKey] = (day1PriorChickens[tKey] || 0) + 1;
        }
      });
      const day1Standings = officialTeams.map((t) => {
        const tKey = normalizeTeamKey(t.teamName);
        return {
          teamKey: tKey,
          priorPoints: day1PriorPoints[tKey] || 0,
          priorChickens: day1PriorChickens[tKey] || 0,
        };
      });
      day1Standings.sort((a, b) => {
        if (b.priorPoints !== a.priorPoints) return b.priorPoints - a.priorPoints;
        if (b.priorChickens !== a.priorChickens) return b.priorChickens - a.priorChickens;
        return a.teamKey.localeCompare(b.teamKey);
      });
      day1Standings.forEach((t, idx) => { prevRankMap[t.teamKey] = idx + 1; });
      hasPriorBaseline = true;
    }

    const leaderboard = Object.values(teamStats)
      .filter((t) => !isAdditionalTeam(t.teamName))
      .map((t) => {
        t.winRate = t.matchesPlayed > 0 ? Number(((Math.max(0, t.totalPoints) / (t.matchesPlayed * 3)) * 100).toFixed(1)) : 0;
        return t;
      });

    leaderboard.sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.chickenCount !== a.chickenCount) return b.chickenCount - a.chickenCount;
      if (b.top2Count !== a.top2Count) return b.top2Count - a.top2Count;
      if (b.top3Count !== a.top3Count) return b.top3Count - a.top3Count;
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      return String(a.teamName || '').localeCompare(String(b.teamName || ''));
    });

    leaderboard.forEach((t, i) => {
      t.rank = i + 1;
      const tKey = normalizeTeamKey(t.teamName);
      if (hasPriorBaseline && prevRankMap[tKey] !== undefined) {
        t.prevRank = prevRankMap[tKey];
        t.rankDiff = t.prevRank - t.rank;
        t.rankTrend = t.rankDiff > 0 ? 'up' : t.rankDiff < 0 ? 'down' : 'same';
      } else {
        t.prevRank = t.rank;
        t.rankDiff = 0;
        t.rankTrend = 'same';
      }
    });

    const formattedMatches = getFormattedMatches(matches, sanitizedDetails);
    const totalMatchesCount = filteredMatches.length;
    const totalChickensCount = leaderboard.reduce((acc, curr) => acc + curr.chickenCount, 0);
    const avgWinRate =
      leaderboard.length > 0
        ? Number((leaderboard.reduce((acc, curr) => acc + curr.winRate, 0) / leaderboard.length).toFixed(1))
        : 0;

    const myTeamData = buildMyTeamData(myTeamName, officialTeams, scopedPlayerStats);
    const calMode = String(reqCalendarMode || 'sync').trim().toLowerCase();
    const calSourceMatches = calMode === 'custom' ? matches : filteredMatches;
    const calendarMatrix = buildDailyCalendarMatrix(calSourceMatches, sanitizedDetails, officialTeams, reqYear, reqMonth);

    // Bangun data tren perolehan poin masing-masing tim untuk grafik dashboard (Admin & Tamu)
    const matchPointsByTeamUid = {};
    sanitizedDetails.forEach((d) => {
      const teamName = String(d.NamaTim || '').trim();
      const tKey = normalizeTeamKey(teamName);
      const mUid = d._matchUid;
      if (!tKey || !mUid || !filteredMatchUids.has(mUid) || isAdditionalTeam(teamName)) return;
      const rawPts = Number(d.Poin);
      const descStr = String(d.KeteranganHasil || '');
      const descLower = descStr.toLowerCase();
      const rawRankStr = String(d.Peringkat !== undefined && d.Peringkat !== null ? d.Peringkat : '').trim();
      const isPenalty =
        rawRankStr === '0' ||
        descLower.includes('pelanggaran') ||
        descLower.includes('sanksi') ||
        (!isNaN(rawPts) && rawPts < 0);
      const placement = parsePlacementRank(d.Peringkat, descStr, isNaN(rawPts) ? 0 : rawPts);
      const pts = resolveMatchDetailPoints(d.Poin, placement, isPenalty);
      const mapKey = `${tKey}::${mUid}`;
      matchPointsByTeamUid[mapKey] = (matchPointsByTeamUid[mapKey] || 0) + pts;
    });

    const uniqueTrendDates = [...new Set(filteredMatches.map((m) => String(m.date || '-').trim()))];
    const teamPointsTrend = {
      matches: filteredMatches.map((m) => ({
        matchKe: m.matchKe,
        date: m.date,
        label: `Match ${m.matchKe}`,
      })),
      days: uniqueTrendDates.map((d) => ({
        date: d,
        label: d,
      })),
      teams: leaderboard.map((t) => {
        const tKey = normalizeTeamKey(t.teamName);
        let running = 0;
        const matchPoints = [];
        const cumulativePoints = [];
        const pointsByDay = {};
        filteredMatches.forEach((m) => {
          const pts = matchPointsByTeamUid[`${tKey}::${m.matchUid}`] || 0;
          running += pts;
          matchPoints.push(pts);
          cumulativePoints.push(running);
          const dayKey = String(m.date || '-').trim();
          pointsByDay[dayKey] = (pointsByDay[dayKey] || 0) + pts;
        });
        const dailyPoints = uniqueTrendDates.map((d) => pointsByDay[d] || 0);
        return {
          teamName: t.teamName,
          totalPoints: t.totalPoints,
          chickenCount: t.chickenCount,
          matchesPlayed: t.matchesPlayed,
          matchPoints,
          cumulativePoints,
          dailyPoints,
        };
      }),
    };

    const formattedPenalties = penaltiesRaw
      .map((p) => {
        const pDate = parseDateParts(p.Tanggal);
        const dateStr = pDate ? pDate.ymd : p.Tanggal ? String(p.Tanggal).substring(0, 10) : '';
        const rawPts = Number(p.PoinPengurangan || 0);
        return {
          penaltyId: String(p.PenaltyID || '').trim(),
          matchKe: parseMatchKeNumber(p.MatchKe),
          date: dateStr,
          teamName: String(p.NamaTim || '').trim(),
          points: Math.abs(rawPts),
          deductedPoints: -Math.abs(rawPts),
          reason: String(p.Keterangan || '').trim(),
          recordedBy: String(p.DicatatOleh || 'admin').trim(),
          createdAt: String(p.DibuatPada || '').trim(),
        };
      })
      .filter((p) => p.teamName && p.matchKe > 0)
      .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.matchKe - a.matchKe));

    const cleanWA = contactWA.replace(/\D/g, '');
    const waNumber = cleanWA.startsWith('0')
      ? '62' + cleanWA.substring(1)
      : cleanWA.startsWith('62')
      ? cleanWA
      : '62' + cleanWA;
    const waUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent('Halo Admin Turnamen PUBG Mobile, saya ingin bertanya seputar turnamen.')}`;
    const tgUrl = `https://t.me/+${waNumber}`;

    return {
      success: true,
      storage: getStorageStatus(),
      settings: {
        title: tournamentTitle,
        subHeader: tournamentSub,
        myTeamName,
      },
      contacts: {
        whatsapp: contactWA,
        whatsappUrl: waUrl,
        telegram: contactTG,
        telegramUrl: tgUrl,
        email: contactEmail,
      },
      summary: {
        totalMatches: totalMatchesCount,
        totalChickens: totalChickensCount,
        avgWinRate,
        topTeam: leaderboard.length > 0 ? leaderboard[0] : null,
      },
      maxMatchKe: maxMatchKeOverall,
      monthMaxMatchKe,
      leaderboard,
      matches: formattedMatches,
      penalties: formattedPenalties,
      teams: officialTeams,
      allTeamsForMatch: allTeams,
      myTeam: myTeamData,
      calendarMatrix,
      teamPointsTrend,
      todayInfo: {
        targetDate: targetMatchDate,
        matchesToday: targetMatches.length,
        label: targetMatchDate ? 'Pertandingan ' + targetMatchDate : 'Hari Ini',
      },
      growthInfo: {
        targetDate: targetMatchDate,
        label: targetMatchDate ? 'Poin ' + targetMatchDate : 'Hari Ini',
      },
    };
  } catch (err) {
    return {
      success: false,
      error: 'Gagal memproses data: ' + (err?.message || String(err)),
    };
  }
}

export async function adminLogin(username, password) {
  try {
    const sheets = await loadAllSheets();
    const admins = sheetToObjects(sheets.Admins, CANONICAL_SHEET_HEADERS.Admins);
    const user = admins.find(
      (a) =>
        String(a.Username || '').trim().toLowerCase() === String(username || '').trim().toLowerCase() &&
        String(a.PasswordHash || '').trim() === String(password || '').trim()
    );
    if (!user) {
      return { success: false, message: 'ID Admin atau Password salah. Periksa kembali data Anda!' };
    }
    const token = signAdminToken(user.AdminID, user.Username);
    return {
      success: true,
      token,
      admin: {
        adminId: String(user.AdminID || 'ADM001'),
        username: String(user.Username || ''),
        name: String(user.NamaLengkap || user.Name || user.Username || ''),
        role: String(user.Peran || user.Role || 'Super Admin'),
      },
    };
  } catch (err) {
    return { success: false, message: 'Terjadi kesalahan autentikasi: ' + (err?.message || String(err)) };
  }
}

export async function updateTournamentSettings(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const updates = {
      NAMA_TURNAMEN: payload?.title,
      SUB_HEADER: payload?.subHeader,
      CONTACT_WHATSAPP: payload?.whatsapp,
      CONTACT_TELEGRAM: payload?.telegram,
      CONTACT_EMAIL: payload?.email,
      MY_TEAM_NAME: payload?.myTeamName,
    };
    const keysFound = new Set();
    const nextRows = session.sheets.Settings.rows.map((r) => {
      const row = [...r];
      const key = String(row[0] || '').toUpperCase();
      if (updates[key] !== undefined && updates[key] !== null) {
        row[1] = updates[key];
        keysFound.add(key);
      }
      return row;
    });
    Object.keys(updates).forEach((k) => {
      if (!keysFound.has(k) && updates[k] !== undefined && updates[k] !== null) {
        nextRows.push([k, updates[k], 'Pengaturan turnamen & kontak']);
      }
    });
    await saveSingleSheet('Settings', nextRows);
    return { success: true, message: 'Pengaturan turnamen dan informasi Contact Us berhasil disimpan!' };
  } catch (err) {
    return { success: false, message: 'Gagal memperbarui pengaturan: ' + (err?.message || String(err)) };
  }
}

export async function updateTournamentHeader(token, newTitle, newSub) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const updates = {
      NAMA_TURNAMEN: String(newTitle || '').trim(),
      SUB_HEADER: String(newSub || '').trim(),
    };
    const found = new Set();
    const nextRows = session.sheets.Settings.rows.map((r) => {
      const row = [...r];
      const k = String(row[0] || '').trim().toUpperCase();
      if (updates[k] !== undefined && updates[k] !== '') {
        row[1] = updates[k];
        found.add(k);
      }
      return row;
    });
    Object.keys(updates).forEach((k) => {
      if (!found.has(k) && updates[k]) {
        nextRows.push([k, updates[k], 'Judul turnamen']);
      }
    });
    await saveSingleSheet('Settings', nextRows);
    return { success: true, message: 'Judul turnamen berhasil diperbarui!' };
  } catch (err) {
    return { success: false, message: 'Gagal memperbarui judul: ' + (err?.message || String(err)) };
  }
}

export async function addMatchResult(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const matchKe = parseMatchKeNumber(payload?.matchKe || 1) || 1;
    const now = new Date();
    const matchDate = payload?.date || formatJakartaYmd(now);
    const recordedBy = payload?.recordedBy || session.admin.Username || 'admin';
    const createdAt = formatJakartaTimestamp(now);

    const chickenTeam = String(payload?.chickenTeam || '').trim();
    const runnerUpTeam = String(payload?.runnerUpTeam || '').trim();
    const top3Team = String(payload?.top3Team || '').trim();

    if (!chickenTeam) {
      return { success: false, message: 'Harap tentukan Juara 1 (Chicken Dinner / WWCD)!' };
    }
    if (runnerUpTeam && normalizeTeamKey(runnerUpTeam) === normalizeTeamKey(chickenTeam)) {
      return { success: false, message: 'Tim Juara 2 tidak boleh sama dengan Juara 1!' };
    }
    if (
      top3Team &&
      (normalizeTeamKey(top3Team) === normalizeTeamKey(chickenTeam) ||
        (runnerUpTeam && normalizeTeamKey(top3Team) === normalizeTeamKey(runnerUpTeam)))
    ) {
      return { success: false, message: 'Tim Juara 3 tidak boleh sama dengan Juara 1 atau 2!' };
    }

    const matchDateParts = parseDateParts(matchDate);
    const targetMonthKey = matchDateParts ? matchDateParts.ymd.slice(0, 7) : String(matchDate).slice(0, 7);

    const monthsOwningThisKe = new Set();
    const nextMatches = [];
    session.sheets.Matches.rows.forEach((r) => {
      if (parseMatchKeNumber(r[0]) === matchKe) {
        const rp = parseDateParts(r[1]);
        const rMonth = rp ? rp.ymd.slice(0, 7) : String(r[1] || '').slice(0, 7);
        if (rMonth) monthsOwningThisKe.add(rMonth);
        if (targetMonthKey && rMonth && rMonth !== targetMonthKey) {
          nextMatches.push(r);
        }
      } else {
        nextMatches.push(r);
      }
    });

    const nextDetails = [];
    session.sheets.MatchDetails.rows.forEach((r) => {
      if (parseMatchKeNumber(r[0]) === matchKe) {
        const descStr = String(r[3] || '').toLowerCase();
        const ptsNum = Number(r[4]);
        const isPenaltyRow =
          Number(r[2]) === 0 ||
          descStr.includes('pelanggaran') ||
          descStr.includes('sanksi') ||
          (!isNaN(ptsNum) && ptsNum < 0);
        if (isPenaltyRow) {
          nextDetails.push(r);
        } else {
          const rowDateRaw = r.length >= 6 ? r[5] : '';
          const rowDp = rowDateRaw ? parseDateParts(rowDateRaw) : null;
          const rowMonth = rowDp ? rowDp.ymd.slice(0, 7) : '';
          const isSameMonth = rowMonth
            ? rowMonth === targetMonthKey
            : monthsOwningThisKe.size === 0 || (monthsOwningThisKe.size === 1 && monthsOwningThisKe.has(targetMonthKey));
          if (!isSameMonth) nextDetails.push(r);
        }
      } else {
        nextDetails.push(r);
      }
    });

    nextMatches.push([matchKe, matchDate, recordedBy, createdAt]);

    const allRegisteredTeams = session.sheets.Teams.rows
      .map((r) => String(r[1] || '').trim())
      .filter(Boolean);

    const podiumTeamKeys = new Set();
    nextDetails.push([matchKe, chickenTeam, 1, 'Chicken Dinner (WWCD)', 3, matchDate]);
    podiumTeamKeys.add(normalizeTeamKey(chickenTeam));

    if (runnerUpTeam) {
      nextDetails.push([matchKe, runnerUpTeam, 2, 'Runner Up (#2)', 2, matchDate]);
      podiumTeamKeys.add(normalizeTeamKey(runnerUpTeam));
    }
    if (top3Team) {
      nextDetails.push([matchKe, top3Team, 3, 'Peringkat #3', 1, matchDate]);
      podiumTeamKeys.add(normalizeTeamKey(top3Team));
    }

    let rankOther = 4;
    allRegisteredTeams.forEach((tName) => {
      if (!podiumTeamKeys.has(normalizeTeamKey(tName))) {
        nextDetails.push([matchKe, tName, rankOther++, 'Peringkat #4+', 0, matchDate]);
      }
    });

    await saveMultipleSheets({ Matches: nextMatches, MatchDetails: nextDetails });
    return {
      success: true,
      message: `Match ke-${matchKe} berhasil disimpan! Tim lain otomatis tercatat dengan 0 poin.`,
    };
  } catch (err) {
    return { success: false, message: 'Gagal menyimpan match: ' + (err?.message || String(err)) };
  }
}

export async function reviseMatchResult(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const origMatchKe = parseMatchKeNumber(payload?.origMatchKe);
    const origParts = parseDateParts(payload?.origDate);
    const origMonthKey = origParts ? origParts.ymd.slice(0, 7) : String(payload?.origDate || '').slice(0, 7);

    const newMatchKe = parseMatchKeNumber(payload?.matchKe || origMatchKe) || origMatchKe;
    const newParts = parseDateParts(payload?.date || payload?.origDate);
    const newDate = newParts ? newParts.ymd : String(payload?.date || payload?.origDate || '').slice(0, 10);
    const newMonthKey = newDate.slice(0, 7);

    const chickenTeam = String(payload?.chickenTeam || '').trim();
    const runnerUpTeam = String(payload?.runnerUpTeam || '').trim();
    const top3Team = String(payload?.top3Team || '').trim();
    const recordedBy = String(payload?.recordedBy || session.admin.Username || 'admin').trim();
    const updatedAt = formatJakartaTimestamp(new Date());

    if (!origMatchKe || !origMonthKey) {
      return { success: false, message: 'Match asal yang akan direvisi tidak valid.' };
    }
    if (!chickenTeam) {
      return { success: false, message: 'Harap tentukan Juara 1 (Chicken Dinner / WWCD)!' };
    }
    if (runnerUpTeam && normalizeTeamKey(runnerUpTeam) === normalizeTeamKey(chickenTeam)) {
      return { success: false, message: 'Tim Juara 2 tidak boleh sama dengan Juara 1!' };
    }
    if (
      top3Team &&
      (normalizeTeamKey(top3Team) === normalizeTeamKey(chickenTeam) ||
        (runnerUpTeam && normalizeTeamKey(top3Team) === normalizeTeamKey(runnerUpTeam)))
    ) {
      return { success: false, message: 'Tim Juara 3 tidak boleh sama dengan Juara 1 atau 2!' };
    }

    const oldMatches = session.sheets.Matches.rows;
    const isSameIdentity = origMatchKe === newMatchKe && origMonthKey === newMonthKey;
    if (!isSameIdentity) {
      const clash = oldMatches.some((r) => {
        if (parseMatchKeNumber(r[0]) !== newMatchKe) return false;
        const rp = parseDateParts(r[1]);
        const rMonth = rp ? rp.ymd.slice(0, 7) : String(r[1] || '').slice(0, 7);
        return rMonth === newMonthKey;
      });
      if (clash) {
        return {
          success: false,
          message: `Match ke-${newMatchKe} pada bulan ${newMonthKey} sudah ada! Pilih nomor/bulan lain atau revisi match tersebut.`,
        };
      }
    }

    const monthsOwningOrigKe = new Set();
    let foundMatchRow = false;
    const nextMatches = [];
    oldMatches.forEach((r) => {
      if (parseMatchKeNumber(r[0]) === origMatchKe) {
        const rp = parseDateParts(r[1]);
        const rMonth = rp ? rp.ymd.slice(0, 7) : String(r[1] || '').slice(0, 7);
        if (rMonth) monthsOwningOrigKe.add(rMonth);
        if (rMonth === origMonthKey) {
          foundMatchRow = true;
          return;
        }
      }
      nextMatches.push(r);
    });
    if (!foundMatchRow) {
      return { success: false, message: `Match ke-${origMatchKe} (${origMonthKey}) tidak ditemukan di database.` };
    }

    const nextDetails = [];
    session.sheets.MatchDetails.rows.forEach((r) => {
      if (parseMatchKeNumber(r[0]) === origMatchKe) {
        const descStr = String(r[3] || '').toLowerCase();
        const ptsNum = Number(r[4]);
        const isPenaltyRow =
          Number(r[2]) === 0 ||
          descStr.includes('pelanggaran') ||
          descStr.includes('sanksi') ||
          (!isNaN(ptsNum) && ptsNum < 0);
        const rowDateRaw = r.length >= 6 ? r[5] : '';
        const rowDp = rowDateRaw ? parseDateParts(rowDateRaw) : null;
        const rowMonth = rowDp ? rowDp.ymd.slice(0, 7) : '';
        const isSameMonth = rowMonth
          ? rowMonth === origMonthKey
          : monthsOwningOrigKe.size === 0 || (monthsOwningOrigKe.size === 1 && monthsOwningOrigKe.has(origMonthKey));
        if (isSameMonth) {
          if (isPenaltyRow) {
            const copy = [...r];
            copy[0] = newMatchKe;
            copy[5] = newDate;
            nextDetails.push(copy);
          }
          return;
        }
      }
      nextDetails.push(r);
    });

    const nextPenalties = session.sheets.Penalties.rows.map((r) => {
      const row = [...r];
      if (parseMatchKeNumber(row[1]) === origMatchKe) {
        const pdp = parseDateParts(row[2]);
        const pMonth = pdp ? pdp.ymd.slice(0, 7) : String(row[2] || '').slice(0, 7);
        if (!pMonth || pMonth === origMonthKey) {
          row[1] = newMatchKe;
          row[2] = newDate;
        }
      }
      return row;
    });

    nextMatches.push([newMatchKe, newDate, recordedBy, updatedAt]);

    const allRegisteredTeams = session.sheets.Teams.rows
      .map((r) => String(r[1] || '').trim())
      .filter(Boolean);
    const podiumTeamKeys = new Set();

    nextDetails.push([newMatchKe, chickenTeam, 1, 'Chicken Dinner (WWCD)', 3, newDate]);
    podiumTeamKeys.add(normalizeTeamKey(chickenTeam));
    if (runnerUpTeam) {
      nextDetails.push([newMatchKe, runnerUpTeam, 2, 'Runner Up (#2)', 2, newDate]);
      podiumTeamKeys.add(normalizeTeamKey(runnerUpTeam));
    }
    if (top3Team) {
      nextDetails.push([newMatchKe, top3Team, 3, 'Peringkat #3', 1, newDate]);
      podiumTeamKeys.add(normalizeTeamKey(top3Team));
    }
    let rankOther = 4;
    allRegisteredTeams.forEach((tName) => {
      if (!podiumTeamKeys.has(normalizeTeamKey(tName))) {
        nextDetails.push([newMatchKe, tName, rankOther++, 'Peringkat #4+', 0, newDate]);
      }
    });

    await saveMultipleSheets({
      Matches: nextMatches,
      MatchDetails: nextDetails,
      Penalties: nextPenalties,
    });

    return {
      success: true,
      message: `Revisi Match ke-${newMatchKe} (${newDate}) berhasil disimpan dan klasemen diperbarui!`,
    };
  } catch (err) {
    return { success: false, message: 'Gagal merevisi hasil match: ' + (err?.message || String(err)) };
  }
}

export async function deleteMatchResult(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const targetKe = parseMatchKeNumber(payload?.matchKe);
    const targetDp = parseDateParts(payload?.date);
    const targetMonth = targetDp ? targetDp.ymd.slice(0, 7) : String(payload?.date || '').slice(0, 7);

    if (!targetKe || !targetMonth) {
      return { success: false, message: 'Data match yang akan dihapus tidak valid.' };
    }

    const monthsOwningKe = new Set();
    let deleted = false;
    const nextMatches = [];
    session.sheets.Matches.rows.forEach((r) => {
      if (parseMatchKeNumber(r[0]) === targetKe) {
        const rp = parseDateParts(r[1]);
        const rMonth = rp ? rp.ymd.slice(0, 7) : String(r[1] || '').slice(0, 7);
        if (rMonth) monthsOwningKe.add(rMonth);
        if (rMonth === targetMonth) {
          deleted = true;
          return;
        }
      }
      nextMatches.push(r);
    });

    if (!deleted) {
      return { success: false, message: `Match ke-${targetKe} (${targetMonth}) tidak ditemukan.` };
    }

    const nextDetails = [];
    session.sheets.MatchDetails.rows.forEach((r) => {
      if (parseMatchKeNumber(r[0]) === targetKe) {
        const descStr = String(r[3] || '').toLowerCase();
        const ptsNum = Number(r[4]);
        const isPenaltyRow =
          Number(r[2]) === 0 ||
          descStr.includes('pelanggaran') ||
          descStr.includes('sanksi') ||
          (!isNaN(ptsNum) && ptsNum < 0);
        if (!isPenaltyRow) {
          const rowDateRaw = r.length >= 6 ? r[5] : '';
          const rowDp = rowDateRaw ? parseDateParts(rowDateRaw) : null;
          const rowMonth = rowDp ? rowDp.ymd.slice(0, 7) : '';
          const isSameMonth = rowMonth
            ? rowMonth === targetMonth
            : monthsOwningKe.size === 0 || (monthsOwningKe.size === 1 && monthsOwningKe.has(targetMonth));
          if (isSameMonth) return;
        }
      }
      nextDetails.push(r);
    });

    await saveMultipleSheets({ Matches: nextMatches, MatchDetails: nextDetails });
    return { success: true, message: `Match ke-${targetKe} (${targetMonth}) berhasil dihapus dari rekap!` };
  } catch (err) {
    return { success: false, message: 'Gagal menghapus match: ' + (err?.message || String(err)) };
  }
}

export async function addPlayerStat(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const matchKe = Number(payload?.matchKe || 1);
    const now = new Date();
    const matchDate = payload?.date || formatJakartaYmd(now);
    const teamName = String(payload?.teamName || '').trim();
    const playerName = String(payload?.playerName || '').trim();
    const kill = Number(payload?.kill || 0);
    const assist = Number(payload?.assist || 0);
    const damage = Number(payload?.damage || 0);
    const recordedBy = payload?.recordedBy || session.admin.Username || 'admin';
    const createdAt = formatJakartaTimestamp(now);

    if (!playerName) return { success: false, message: 'Nama pemain wajib diisi!' };
    if (!teamName) return { success: false, message: 'Nama tim wajib ditentukan!' };

    const statId = 'PS' + now.getTime().toString().slice(-6);
    const nextStats = [
      ...session.sheets.PlayerStats.rows,
      [statId, matchKe, matchDate, teamName, playerName, kill, assist, damage, recordedBy, createdAt],
    ];

    let teamsModified = false;
    const nextTeams = session.sheets.Teams.rows.map((r) => {
      const row = [...r];
      if (!teamsModified && normalizeTeamKey(row[1]) === normalizeTeamKey(teamName)) {
        const existingRoster = row.slice(2, 10);
        if (!existingRoster.some((p) => normalizeTeamKey(p) === normalizeTeamKey(playerName))) {
          for (let idx = 6; idx <= 9; idx++) {
            if (!row[idx] || row[idx] === '-') {
              row[idx] = playerName;
              teamsModified = true;
              break;
            }
          }
        }
      }
      return row;
    });

    const updates = { PlayerStats: nextStats };
    if (teamsModified) updates.Teams = nextTeams;
    await saveMultipleSheets(updates);

    return {
      success: true,
      message: `Statistik pemain ${playerName} (${teamName}) Match ${matchKe} berhasil disimpan! (${kill} Kills, ${assist} Assists, ${damage} DMG)`,
    };
  } catch (err) {
    return { success: false, message: 'Gagal menyimpan statistik pemain: ' + (err?.message || String(err)) };
  }
}

function findPlayerStatRowIndex(rows, payload) {
  const statId = String(payload?.statId || '').trim();
  if (statId) {
    for (let r = rows.length - 1; r >= 0; r--) {
      if (String(rows[r][0] || '').trim() === statId) return r;
    }
  }
  const origKe = parseMatchKeNumber(payload?.origMatchKe || payload?.matchKe);
  const origTeam = normalizeTeamKey(payload?.origTeamName || payload?.teamName);
  const origPlayer = normalizeTeamKey(payload?.origPlayerName || payload?.playerName);
  const origDp = parseDateParts(payload?.origDate || payload?.date);
  const origYmd = origDp ? origDp.ymd : '';

  for (let r = rows.length - 1; r >= 0; r--) {
    if (parseMatchKeNumber(rows[r][1]) !== origKe) continue;
    if (normalizeTeamKey(rows[r][3]) !== origTeam) continue;
    if (normalizeTeamKey(rows[r][4]) !== origPlayer) continue;
    if (origYmd) {
      const rDp = parseDateParts(rows[r][2]);
      if (rDp && rDp.ymd !== origYmd) continue;
    }
    return r;
  }
  return -1;
}

export async function revisePlayerStat(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const matchKe = parseMatchKeNumber(payload?.matchKe || 1) || 1;
    const dp = parseDateParts(payload?.date);
    const matchDate = dp ? dp.ymd : formatJakartaYmd(new Date());
    const teamName = String(payload?.teamName || '').trim();
    const playerName = String(payload?.playerName || '').trim();
    const kill = Math.max(0, Number(payload?.kill || 0));
    const assist = Math.max(0, Number(payload?.assist || 0));
    const damage = Math.max(0, Number(payload?.damage || 0));
    const recordedBy = String(payload?.recordedBy || session.admin.Username || 'admin').trim();

    if (!playerName || !teamName) {
      return { success: false, message: 'Nama tim dan nama pemain wajib diisi!' };
    }

    const nextStats = [...session.sheets.PlayerStats.rows];
    const rowIndex = findPlayerStatRowIndex(nextStats, payload);
    if (rowIndex === -1) {
      return { success: false, message: 'Log statistik pemain yang akan direvisi tidak ditemukan.' };
    }

    const existing = [...nextStats[rowIndex]];
    existing[1] = matchKe;
    existing[2] = matchDate;
    existing[3] = teamName;
    existing[4] = playerName;
    existing[5] = kill;
    existing[6] = assist;
    existing[7] = damage;
    existing[8] = recordedBy;
    nextStats[rowIndex] = existing;

    let teamsModified = false;
    const nextTeams = session.sheets.Teams.rows.map((r) => {
      const row = [...r];
      if (!teamsModified && normalizeTeamKey(row[1]) === normalizeTeamKey(teamName)) {
        const existingRoster = row.slice(2, 10);
        if (!existingRoster.some((p) => normalizeTeamKey(p) === normalizeTeamKey(playerName))) {
          for (let idx = 6; idx <= 9; idx++) {
            if (!row[idx] || row[idx] === '-') {
              row[idx] = playerName;
              teamsModified = true;
              break;
            }
          }
        }
      }
      return row;
    });

    const updates = { PlayerStats: nextStats };
    if (teamsModified) updates.Teams = nextTeams;
    await saveMultipleSheets(updates);

    return {
      success: true,
      message: `Revisi statistik ${playerName} Match ${matchKe} berhasil disimpan! (${kill} K, ${assist} A, ${damage} DMG)`,
    };
  } catch (err) {
    return { success: false, message: 'Gagal merevisi statistik pemain: ' + (err?.message || String(err)) };
  }
}

export async function deletePlayerStat(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const nextStats = [...session.sheets.PlayerStats.rows];
    const rowIndex = findPlayerStatRowIndex(nextStats, payload);
    if (rowIndex === -1) {
      return { success: false, message: 'Log statistik pemain tidak ditemukan.' };
    }
    nextStats.splice(rowIndex, 1);
    await saveSingleSheet('PlayerStats', nextStats);
    return { success: true, message: 'Log statistik pemain berhasil dihapus!' };
  } catch (err) {
    return { success: false, message: 'Gagal menghapus log pemain: ' + (err?.message || String(err)) };
  }
}

export async function setMyTeam(token, newTeamName) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    let found = false;
    const nextRows = session.sheets.Settings.rows.map((r) => {
      const row = [...r];
      if (String(row[0] || '').toUpperCase() === 'MY_TEAM_NAME') {
        row[1] = newTeamName;
        found = true;
      }
      return row;
    });
    if (!found) {
      nextRows.push(['MY_TEAM_NAME', newTeamName, 'Nama tim utama untuk monitoring khusus di menu My Team']);
    }
    await saveSingleSheet('Settings', nextRows);
    return { success: true, message: `Tim utama My Team berhasil diatur ke: "${newTeamName}"` };
  } catch (err) {
    return { success: false, message: 'Gagal mengubah tim utama: ' + (err?.message || String(err)) };
  }
}

export async function updateTeamRoster(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const nextTeams = [...session.sheets.Teams.rows];
    const foundIdx = nextTeams.findIndex(
      (r) =>
        r[0] === payload?.teamId ||
        normalizeTeamKey(r[1]) === normalizeTeamKey(payload?.teamNameOld)
    );
    if (foundIdx === -1) return { success: false, message: 'Tim tidak ditemukan.' };

    const inti = payload?.inti || ['-', '-', '-', '-'];
    const cadangan = payload?.cadangan || ['-', '-', '-', '-'];
    const row = [...nextTeams[foundIdx]];
    row[1] = payload.teamName;
    row[2] = inti[0] || '-';
    row[3] = inti[1] || '-';
    row[4] = inti[2] || '-';
    row[5] = inti[3] || '-';
    row[6] = cadangan[0] || '-';
    row[7] = cadangan[1] || '-';
    row[8] = cadangan[2] || '-';
    row[9] = cadangan[3] || '-';
    nextTeams[foundIdx] = row;

    const oldName = String(payload?.teamNameOld || '').trim();
    const newName = String(payload?.teamName || '').trim();
    const updates = { Teams: nextTeams };

    if (oldName && newName && oldName.toLowerCase() !== newName.toLowerCase()) {
      const cas = cascadeTeamRenameInRows(session.sheets, oldName, newName);
      updates.MatchDetails = cas.mdRows;
      updates.PlayerStats = cas.psRows;
      updates.Penalties = cas.penRows;
      updates.Settings = cas.setRows;
    }

    await saveMultipleSheets(updates);
    return { success: true, message: `Roster tim "${payload.teamName}" berhasil diperbarui!` };
  } catch (err) {
    return { success: false, message: 'Gagal memperbarui roster: ' + (err?.message || String(err)) };
  }
}

export async function addTeamWithRoster(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const teamName = String(payload?.teamName || '').trim();
    if (!teamName) return { success: false, message: 'Nama tim wajib diisi!' };

    const existing = session.sheets.Teams.rows;
    if (existing.some((r) => normalizeTeamKey(r[1]) === normalizeTeamKey(teamName))) {
      return { success: false, message: `Tim "${teamName}" sudah terdaftar!` };
    }

    const nextIdNum = existing.length + 1;
    const teamId = 'T' + (nextIdNum < 10 ? '0' + nextIdNum : nextIdNum);
    const inti = payload?.inti || ['-', '-', '-', '-'];
    const cadangan = payload?.cadangan || ['-', '-', '-', '-'];
    const createdAt = formatJakartaYmd(new Date());

    const nextTeams = [
      ...existing,
      [
        teamId,
        teamName,
        inti[0] || '-',
        inti[1] || '-',
        inti[2] || '-',
        inti[3] || '-',
        cadangan[0] || '-',
        cadangan[1] || '-',
        cadangan[2] || '-',
        cadangan[3] || '-',
        createdAt,
      ],
    ];
    await saveSingleSheet('Teams', nextTeams);
    return { success: true, message: `Tim "${teamName}" berhasil didaftarkan!`, teamId };
  } catch (err) {
    return { success: false, message: 'Gagal menambah tim: ' + (err?.message || String(err)) };
  }
}

export async function renameTeam(token, oldNameOrPayload, maybeNewName) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };

  let oldName = '';
  let newName = '';
  if (typeof oldNameOrPayload === 'object' && oldNameOrPayload !== null) {
    oldName = oldNameOrPayload.oldName || oldNameOrPayload.teamNameOld || '';
    newName = oldNameOrPayload.newName || oldNameOrPayload.teamName || '';
  } else {
    oldName = oldNameOrPayload;
    newName = maybeNewName;
  }
  oldName = String(oldName || '').trim();
  newName = String(newName || '').trim();

  if (!oldName || !newName) return { success: false, message: 'Nama tim lama dan nama tim baru wajib diisi.' };
  if (oldName.toLowerCase() === newName.toLowerCase()) {
    return { success: false, message: 'Nama tim baru sama dengan nama saat ini.' };
  }

  try {
    const nextTeams = [...session.sheets.Teams.rows];
    let targetIdx = -1;
    for (let i = 0; i < nextTeams.length; i++) {
      const cur = String(nextTeams[i][1] || '').trim();
      if (cur.toLowerCase() === oldName.toLowerCase()) targetIdx = i;
      else if (cur.toLowerCase() === newName.toLowerCase()) {
        return { success: false, message: `Nama tim "${newName}" sudah terdaftar di database!` };
      }
    }
    if (targetIdx === -1) return { success: false, message: `Tim "${oldName}" tidak ditemukan di database.` };

    const row = [...nextTeams[targetIdx]];
    row[1] = newName;
    nextTeams[targetIdx] = row;

    const cas = cascadeTeamRenameInRows(session.sheets, oldName, newName);
    await saveMultipleSheets({
      Teams: nextTeams,
      MatchDetails: cas.mdRows,
      PlayerStats: cas.psRows,
      Penalties: cas.penRows,
      Settings: cas.setRows,
    });

    return {
      success: true,
      message: `Nama tim "${oldName}" berhasil diubah menjadi "${newName}"! (Diperbarui di Teams, ${cas.counts.matchDetails} data match, dan ${cas.counts.playerStats} statistik pemain)`,
      oldName,
      newName,
    };
  } catch (err) {
    return { success: false, message: 'Gagal mengubah nama tim: ' + (err?.message || String(err)) };
  }
}

export async function addPenalty(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const matchKe = Number(payload?.matchKe || 1);
    const teamName = String(payload?.teamName || '').trim();
    const rawPts = Math.abs(Number(payload?.points || payload?.penaltyPoints || 5));
    const reason = String(payload?.reason || 'Pelanggaran Turnamen').trim();
    const recordedBy = payload?.recordedBy || session.admin.Username || 'admin';
    const now = new Date();
    const dateStr = payload?.date || formatJakartaYmd(now);
    const createdAt = formatJakartaTimestamp(now);

    if (!teamName) return { success: false, message: 'Harap pilih tim yang melakukan pelanggaran!' };
    if (isNaN(rawPts) || rawPts <= 0) {
      return { success: false, message: 'Nilai pengurangan poin harus berupa angka positif lebih dari 0!' };
    }

    const deductedPoints = -rawPts;
    const penaltyDesc = `Sanksi Pelanggaran: ${reason} (-${rawPts} Poin)`;
    const penaltyId = 'PEN' + Date.now();

    const nextDetails = [
      ...session.sheets.MatchDetails.rows,
      [matchKe, teamName, 0, penaltyDesc, deductedPoints, dateStr],
    ];
    const nextPenalties = [
      ...session.sheets.Penalties.rows,
      [penaltyId, matchKe, dateStr, teamName, deductedPoints, reason, recordedBy, createdAt],
    ];

    await saveMultipleSheets({ MatchDetails: nextDetails, Penalties: nextPenalties });
    return {
      success: true,
      message: `Sanksi pelanggaran tim "${teamName}" pada Match ${matchKe} (-${rawPts} poin) berhasil disimpan!`,
      teamName,
      matchKe,
      deductedPoints,
      reason,
    };
  } catch (err) {
    return { success: false, message: 'Gagal menyimpan sanksi pelanggaran: ' + (err?.message || String(err)) };
  }
}

function findPenaltyDetailRowIndex(detailsRows, matchKe, teamName, pointsMag, dateStr) {
  const targetTeam = normalizeTeamKey(teamName);
  const targetPts = -Math.abs(Number(pointsMag || 0));
  const targetMonth = dateStr ? String(dateStr).slice(0, 7) : '';
  for (let r = detailsRows.length - 1; r >= 0; r--) {
    if (parseMatchKeNumber(detailsRows[r][0]) !== matchKe) continue;
    if (normalizeTeamKey(detailsRows[r][1]) !== targetTeam) continue;
    const descStr = String(detailsRows[r][3] || '').toLowerCase();
    const ptsNum = Number(detailsRows[r][4]);
    const isPen =
      Number(detailsRows[r][2]) === 0 ||
      descStr.includes('pelanggaran') ||
      descStr.includes('sanksi') ||
      (!isNaN(ptsNum) && ptsNum < 0);
    if (!isPen) continue;
    if (targetPts !== 0 && ptsNum !== targetPts) continue;
    const rowDp = detailsRows[r].length >= 6 && detailsRows[r][5] ? parseDateParts(detailsRows[r][5]) : null;
    if (targetMonth && rowDp && rowDp.ymd.slice(0, 7) !== targetMonth) continue;
    return r;
  }
  return -1;
}

export async function revisePenalty(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const penaltyId = String(payload?.penaltyId || '').trim();
    const origMatchKe = parseMatchKeNumber(payload?.origMatchKe || payload?.matchKe);
    const origTeamName = String(payload?.origTeamName || payload?.teamName || '').trim();
    const origPoints = Math.abs(Number(payload?.origPoints || payload?.points || 0));
    const origDp = parseDateParts(payload?.origDate || payload?.date);
    const origDate = origDp ? origDp.ymd : String(payload?.origDate || '').slice(0, 10);

    const matchKe = parseMatchKeNumber(payload?.matchKe || 1) || 1;
    const dp = parseDateParts(payload?.date || origDate);
    const dateStr = dp ? dp.ymd : formatJakartaYmd(new Date());
    const teamName = String(payload?.teamName || '').trim();
    const rawPts = Math.abs(Number(payload?.points || 0));
    const reason = String(payload?.reason || 'Pelanggaran Turnamen').trim();
    const recordedBy = String(payload?.recordedBy || session.admin.Username || 'admin').trim();

    if (!teamName) return { success: false, message: 'Harap pilih tim pelanggar!' };
    if (isNaN(rawPts) || rawPts <= 0) return { success: false, message: 'Nilai pengurangan poin harus lebih dari 0!' };

    const deductedPoints = -rawPts;
    const penaltyDesc = `Sanksi Pelanggaran: ${reason} (-${rawPts} Poin)`;

    const nextPenalties = [...session.sheets.Penalties.rows];
    let penIdx = -1;
    for (let r = nextPenalties.length - 1; r >= 0; r--) {
      if (penaltyId && String(nextPenalties[r][0] || '').trim() === penaltyId) {
        penIdx = r;
        break;
      }
      if (
        !penaltyId &&
        parseMatchKeNumber(nextPenalties[r][1]) === origMatchKe &&
        normalizeTeamKey(nextPenalties[r][3]) === normalizeTeamKey(origTeamName) &&
        Math.abs(Number(nextPenalties[r][4] || 0)) === origPoints
      ) {
        penIdx = r;
        break;
      }
    }
    if (penIdx === -1) return { success: false, message: 'Data pelanggaran yang akan direvisi tidak ditemukan.' };

    const penRow = [...nextPenalties[penIdx]];
    penRow[1] = matchKe;
    penRow[2] = dateStr;
    penRow[3] = teamName;
    penRow[4] = deductedPoints;
    penRow[5] = reason;
    penRow[6] = recordedBy;
    nextPenalties[penIdx] = penRow;

    const nextDetails = [...session.sheets.MatchDetails.rows];
    const detIdx = findPenaltyDetailRowIndex(nextDetails, origMatchKe, origTeamName, origPoints, origDate);
    if (detIdx !== -1) {
      nextDetails[detIdx] = [matchKe, teamName, 0, penaltyDesc, deductedPoints, dateStr];
    } else {
      nextDetails.push([matchKe, teamName, 0, penaltyDesc, deductedPoints, dateStr]);
    }

    await saveMultipleSheets({ Penalties: nextPenalties, MatchDetails: nextDetails });
    return {
      success: true,
      message: `Revisi sanksi tim "${teamName}" Match ${matchKe} (-${rawPts} poin) berhasil disimpan!`,
    };
  } catch (err) {
    return { success: false, message: 'Gagal merevisi pelanggaran: ' + (err?.message || String(err)) };
  }
}

export async function deletePenalty(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const penaltyId = String(payload?.penaltyId || '').trim();
    const origMatchKe = parseMatchKeNumber(payload?.matchKe);
    const origTeamName = String(payload?.teamName || '').trim();
    const origPoints = Math.abs(Number(payload?.points || 0));
    const origDp = parseDateParts(payload?.date);
    const origDate = origDp ? origDp.ymd : String(payload?.date || '').slice(0, 10);

    const nextPenalties = [...session.sheets.Penalties.rows];
    let deleted = false;
    for (let r = nextPenalties.length - 1; r >= 0; r--) {
      const idMatch = penaltyId && String(nextPenalties[r][0] || '').trim() === penaltyId;
      const fallbackMatch =
        !penaltyId &&
        parseMatchKeNumber(nextPenalties[r][1]) === origMatchKe &&
        normalizeTeamKey(nextPenalties[r][3]) === normalizeTeamKey(origTeamName) &&
        Math.abs(Number(nextPenalties[r][4] || 0)) === origPoints;
      if (idMatch || fallbackMatch) {
        nextPenalties.splice(r, 1);
        deleted = true;
        break;
      }
    }
    if (!deleted) return { success: false, message: 'Data pelanggaran tidak ditemukan.' };

    const nextDetails = [...session.sheets.MatchDetails.rows];
    const detIdx = findPenaltyDetailRowIndex(nextDetails, origMatchKe, origTeamName, origPoints, origDate);
    if (detIdx !== -1) nextDetails.splice(detIdx, 1);

    await saveMultipleSheets({ Penalties: nextPenalties, MatchDetails: nextDetails });
    return {
      success: true,
      message: `Pelanggaran tim "${origTeamName}" pada Match ${origMatchKe} berhasil dihapus!`,
    };
  } catch (err) {
    return { success: false, message: 'Gagal menghapus pelanggaran: ' + (err?.message || String(err)) };
  }
}

export async function convertBackupTeam(token, payload) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const mode = String(payload?.mode || '').trim();
    const sourceName = String(payload?.sourceTeamName || '').trim();
    let targetName = String(payload?.targetTeamName || '').trim();
    const carryHistory = !!payload?.carryHistory;
    const inti = Array.isArray(payload?.inti) ? payload.inti : ['-', '-', '-', '-'];
    const cadangan = Array.isArray(payload?.cadangan) ? payload.cadangan : ['-', '-', '-', '-'];

    if (!sourceName) return { success: false, message: 'Harap pilih tim asal terlebih dahulu.' };

    const nextTeams = [...session.sheets.Teams.rows];
    let sourceIdx = -1;
    const existingKeys = new Set();
    for (let i = 0; i < nextTeams.length; i++) {
      const name = String(nextTeams[i][1] || '').trim();
      const key = normalizeTeamKey(name);
      if (key === normalizeTeamKey(sourceName)) sourceIdx = i;
      else if (key) existingKeys.add(key);
    }
    if (sourceIdx === -1) return { success: false, message: `Tim "${sourceName}" tidak ditemukan di database.` };

    if (mode === 'to_active') {
      if (!isAdditionalTeam(sourceName)) return { success: false, message: `"${sourceName}" sudah merupakan tim aktif.` };
      if (!targetName) return { success: false, message: 'Nama tim baru wajib diisi!' };
      if (isAdditionalTeam(targetName)) {
        return { success: false, message: "Nama tim aktif baru tidak boleh memakai pola 'Team Tambahan'." };
      }
      if (existingKeys.has(normalizeTeamKey(targetName))) {
        return { success: false, message: `Nama tim "${targetName}" sudah terdaftar di database!` };
      }

      const row = [...nextTeams[sourceIdx]];
      row[1] = targetName;
      for (let i = 0; i < 4; i++) row[2 + i] = String(inti[i] || '-').trim() || '-';
      for (let i = 0; i < 4; i++) row[6 + i] = String(cadangan[i] || '-').trim() || '-';
      nextTeams[sourceIdx] = row;

      const updates = { Teams: nextTeams };
      if (carryHistory) {
        const cas = cascadeTeamRenameInRows(session.sheets, sourceName, targetName);
        updates.MatchDetails = cas.mdRows;
        updates.PlayerStats = cas.psRows;
        updates.Penalties = cas.penRows;
        updates.Settings = cas.setRows;
      }
      await saveMultipleSheets(updates);
      return {
        success: true,
        message: `Backup team "${sourceName}" berhasil diaktifkan menjadi "${targetName}"!`,
      };
    }

    if (mode === 'to_backup') {
      if (isAdditionalTeam(sourceName)) {
        return { success: false, message: `"${sourceName}" sudah berstatus Team Tambahan.` };
      }
      if (!targetName || !isAdditionalTeam(targetName)) {
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        let picked = '';
        for (let idx = 0; idx < alphabet.length; idx++) {
          const candidate = `(Team Tambahan ${alphabet[idx]})`;
          if (!existingKeys.has(normalizeTeamKey(candidate))) {
            picked = candidate;
            break;
          }
        }
        targetName = picked || `(Team Tambahan ${Date.now().toString().slice(-3)})`;
      } else if (existingKeys.has(normalizeTeamKey(targetName))) {
        return { success: false, message: `Slot "${targetName}" sudah digunakan tim lain.` };
      }

      const row = [...nextTeams[sourceIdx]];
      row[1] = targetName;
      if (payload?.clearRoster) {
        for (let c = 2; c <= 9; c++) row[c] = '-';
      }
      nextTeams[sourceIdx] = row;

      const cas = cascadeTeamRenameInRows(session.sheets, sourceName, targetName);
      const firstOfficial = nextTeams.find((t) => !isAdditionalTeam(t[1]));
      const fallbackName = firstOfficial ? String(firstOfficial[1] || '').trim() : '';
      const setRows = cas.setRows.map((sr) => {
        const copy = [...sr];
        if (
          String(copy[0] || '').trim().toUpperCase() === 'MY_TEAM_NAME' &&
          normalizeTeamKey(copy[1]) === normalizeTeamKey(targetName)
        ) {
          copy[1] = fallbackName;
        }
        return copy;
      });

      await saveMultipleSheets({
        Teams: nextTeams,
        MatchDetails: cas.mdRows,
        PlayerStats: cas.psRows,
        Penalties: cas.penRows,
        Settings: setRows,
      });
      return {
        success: true,
        message: `Tim "${sourceName}" berhasil dipindahkan menjadi "${targetName}" (tersembunyi dari publik)!`,
      };
    }

    return { success: false, message: 'Mode perubahan backup team tidak dikenali.' };
  } catch (err) {
    return { success: false, message: 'Gagal mengubah status backup team: ' + (err?.message || String(err)) };
  }
}

export async function getAdminAccounts(token) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const admins = sheetToObjects(session.sheets.Admins, CANONICAL_SHEET_HEADERS.Admins);
    return {
      success: true,
      admins: admins.map((a) => ({
        adminId: String(a.AdminID || ''),
        username: String(a.Username || ''),
        role: String(a.Peran || 'Admin'),
        name: String(a.NamaLengkap || a.Username || ''),
        createdAt: String(a.DibuatPada || ''),
      })),
    };
  } catch (err) {
    return { success: false, message: 'Gagal memuat daftar admin: ' + (err?.message || String(err)) };
  }
}

export async function changeAdminCredentials(token, payload) {
  const auth = await verifyAdminCredentialsForSession(
    token,
    payload ? payload.currentUsername : '',
    payload ? payload.currentPassword : ''
  );
  if (!auth.ok) return { success: false, message: auth.message };

  try {
    const newUsername = String(payload.newUsername || '').trim();
    const newPassword = String(payload.newPassword || '').trim();
    const newName = String(payload.newName || '').trim();

    if (!newUsername || newUsername.length < 3 || newUsername.includes(':')) {
      return { success: false, message: "ID Admin baru minimal 3 karakter dan tidak boleh mengandung karakter ':'." };
    }
    if (!newPassword || newPassword.length < 4) {
      return { success: false, message: 'Password baru minimal 4 karakter.' };
    }

    const nextAdmins = [...auth.sheets.Admins.rows];
    const targetIdx = auth.admin._rowIndex - 2;

    for (let i = 0; i < nextAdmins.length; i++) {
      if (i !== targetIdx && String(nextAdmins[i][1] || '').trim().toLowerCase() === newUsername.toLowerCase()) {
        return { success: false, message: `ID Admin "${newUsername}" sudah digunakan oleh admin lain.` };
      }
    }

    const row = [...nextAdmins[targetIdx]];
    row[1] = newUsername;
    row[2] = newPassword;
    if (newName) row[4] = newName;
    nextAdmins[targetIdx] = row;

    await saveSingleSheet('Admins', nextAdmins);

    const adminId = String(auth.admin.AdminID || 'ADM001');
    const finalName = newName || String(auth.admin.NamaLengkap || newUsername);
    const role = String(auth.admin.Peran || 'Super Admin');
    const newToken = signAdminToken(adminId, newUsername);

    return {
      success: true,
      token: newToken,
      admin: { adminId, username: newUsername, name: finalName, role },
      message: `ID & Password Admin berhasil diperbarui menjadi "${newUsername}"!`,
    };
  } catch (err) {
    return { success: false, message: 'Gagal mengubah kredensial admin: ' + (err?.message || String(err)) };
  }
}

export async function addAdminAccount(token, payload) {
  const parsed = parseAndVerifyTokenSignature(token);
  const auth = await verifyAdminCredentialsForSession(
    token,
    parsed ? parsed.username : '',
    payload ? payload.authPassword : ''
  );
  if (!auth.ok) return { success: false, message: auth.message };

  try {
    const newUsername = String(payload.newUsername || '').trim();
    const newPassword = String(payload.newPassword || '').trim();
    const newName = String(payload.newName || '').trim() || newUsername;
    const newRole = String(payload.newRole || 'Admin').trim() || 'Admin';

    if (!newUsername || newUsername.length < 3 || newUsername.includes(':')) {
      return { success: false, message: "ID Admin baru minimal 3 karakter dan tidak boleh mengandung karakter ':'." };
    }
    if (!newPassword || newPassword.length < 4) {
      return { success: false, message: 'Password admin baru minimal 4 karakter.' };
    }

    const nextAdmins = [...auth.sheets.Admins.rows];
    if (nextAdmins.some((a) => String(a[1] || '').trim().toLowerCase() === newUsername.toLowerCase())) {
      return { success: false, message: `ID Admin "${newUsername}" sudah terdaftar!` };
    }

    let maxNum = 0;
    nextAdmins.forEach((a) => {
      const m = String(a[0] || '').match(/\d+/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[0], 10));
    });
    const newAdminId = 'ADM' + String(maxNum + 1).padStart(3, '0');
    const createdAt = formatJakartaTimestamp(new Date());

    nextAdmins.push([newAdminId, newUsername, newPassword, newRole, newName, createdAt]);
    await saveSingleSheet('Admins', nextAdmins);

    const updated = nextAdmins.map((a) => ({
      adminId: String(a[0] || ''),
      username: String(a[1] || ''),
      role: String(a[3] || 'Admin'),
      name: String(a[4] || a[1] || ''),
      createdAt: String(a[5] || ''),
    }));

    return {
      success: true,
      message: `Admin baru "${newUsername}" (${newRole}) berhasil ditambahkan!`,
      admins: updated,
    };
  } catch (err) {
    return { success: false, message: 'Gagal menambah admin baru: ' + (err?.message || String(err)) };
  }
}

export async function resetAllDatabase(token, confirmUsername, confirmPassword) {
  const auth = await verifyAdminCredentialsForSession(token, confirmUsername, confirmPassword);
  if (!auth.ok) return { success: false, message: auth.message };

  try {
    const activeAdmin = auth.admin;
    const adminRow = [
      String(activeAdmin.AdminID || 'ADM001'),
      String(activeAdmin.Username || '').trim(),
      String(activeAdmin.PasswordHash || '').trim(),
      String(activeAdmin.Peran || 'Super Admin'),
      String(activeAdmin.NamaLengkap || activeAdmin.Username || 'Admin Utama'),
      String(activeAdmin.DibuatPada || formatJakartaTimestamp(new Date())),
    ];

    const settingsDefault = getDefaultRowsForSheet('Settings').map((r) =>
      r[0] === 'MY_TEAM_NAME' ? ['MY_TEAM_NAME', '', 'Tim utama'] : r
    );

    await replaceEntireDatabase({
      Settings: { headers: CANONICAL_SHEET_HEADERS.Settings, rows: settingsDefault },
      Admins: { headers: CANONICAL_SHEET_HEADERS.Admins, rows: [adminRow] },
      Teams: { headers: CANONICAL_SHEET_HEADERS.Teams, rows: [] },
      Matches: { headers: CANONICAL_SHEET_HEADERS.Matches, rows: [] },
      MatchDetails: { headers: CANONICAL_SHEET_HEADERS.MatchDetails, rows: [] },
      PlayerStats: { headers: CANONICAL_SHEET_HEADERS.PlayerStats, rows: [] },
      Penalties: { headers: CANONICAL_SHEET_HEADERS.Penalties, rows: [] },
    });

    return {
      success: true,
      message:
        'Seluruh database (Tim, Match, Statistik Pemain, Pelanggaran, dan Pengaturan) berhasil direset! Akun Admin aktif tetap dipertahankan.',
    };
  } catch (err) {
    return { success: false, message: 'Gagal mereset database: ' + (err?.message || String(err)) };
  }
}

export async function exportFullBackupSnapshot(token) {
  const session = await verifyAdminSession(token);
  if (!session.ok) return { success: false, message: session.message };
  try {
    const sheetsPayload = {};
    const summaryCounts = {};
    Object.keys(CANONICAL_SHEET_HEADERS).forEach((sName) => {
      const canonicalHeaders = CANONICAL_SHEET_HEADERS[sName];
      const entry = session.sheets[sName] || { headers: canonicalHeaders, rows: [] };
      const rawHeaders = Array.isArray(entry.headers) ? entry.headers.map((h) => String(h || '').trim()) : canonicalHeaders;
      const rows = (entry.rows || [])
        .filter((r) => Array.isArray(r) && r.some((cell) => cell !== '' && cell !== null && cell !== undefined))
        .map((rawRow) =>
          canonicalHeaders.map((ch, idx) => {
            const foundIdx = rawHeaders.findIndex((rh) => rh.toLowerCase() === ch.toLowerCase());
            const rawVal = foundIdx !== -1 ? rawRow[foundIdx] : idx < rawRow.length ? rawRow[idx] : '';
            if (rawVal === undefined || rawVal === null) return '';
            if (rawVal instanceof Date) {
              const h = ch.toLowerCase();
              return h === 'dibuatpada' || h === 'createdat' ? formatJakartaTimestamp(rawVal) : formatJakartaYmd(rawVal);
            }
            return rawVal;
          })
        );
      sheetsPayload[sName] = { headers: canonicalHeaders, rows };
      summaryCounts[sName] = rows.length;
    });

    return {
      success: true,
      backup: {
        schema: 'pubg-rekap-backup-v1',
        version: '1.0',
        exportedAt: new Date().toISOString().slice(0, 19),
        exportedBy: String(session.admin.Username || 'admin'),
        source: getStorageStatus().mode,
        sheets: sheetsPayload,
      },
      counts: summaryCounts,
    };
  } catch (err) {
    return { success: false, message: 'Gagal mengambil snapshot backup: ' + (err?.message || String(err)) };
  }
}

function normalizeBackupRowsForSheet(sheetEntry, canonicalHeaders) {
  if (!sheetEntry || !Array.isArray(sheetEntry.rows)) return [];
  const srcHeaders = Array.isArray(sheetEntry.headers)
    ? sheetEntry.headers.map((h) => String(h || '').trim())
    : canonicalHeaders;
  return sheetEntry.rows
    .map((row) => {
      if (Array.isArray(row)) {
        return canonicalHeaders.map((ch, idx) => {
          const hIdx = srcHeaders.findIndex((sh) => sh.toLowerCase() === ch.toLowerCase());
          const val = hIdx !== -1 ? row[hIdx] : idx < row.length ? row[idx] : '';
          return val === undefined || val === null ? '' : val;
        });
      }
      if (row && typeof row === 'object') {
        return canonicalHeaders.map((ch) => {
          const key = Object.keys(row).find((k) => k.toLowerCase() === ch.toLowerCase());
          const val = key ? row[key] : '';
          return val === undefined || val === null ? '' : val;
        });
      }
      return null;
    })
    .filter((r) => Array.isArray(r) && r.some((cell) => cell !== '' && cell !== null && cell !== undefined));
}

export async function restoreDatabaseFromBackup(token, confirmUsername, confirmPassword, backupPayload) {
  const auth = await verifyAdminCredentialsForSession(token, confirmUsername, confirmPassword);
  if (!auth.ok) return { success: false, message: auth.message };

  try {
    if (
      !backupPayload ||
      typeof backupPayload !== 'object' ||
      !backupPayload.sheets ||
      typeof backupPayload.sheets !== 'object'
    ) {
      return {
        success: false,
        message: 'Format file backup tidak valid! Pastikan menggunakan file backup_universal.json atau arsip backup resmi.',
      };
    }

    const activeAdmin = auth.admin;
    const activeAdminRow = [
      String(activeAdmin.AdminID || 'ADM001'),
      String(activeAdmin.Username || '').trim(),
      String(activeAdmin.PasswordHash || '').trim(),
      String(activeAdmin.Peran || 'Super Admin'),
      String(activeAdmin.NamaLengkap || activeAdmin.Username || 'Admin Utama'),
      String(activeAdmin.DibuatPada || formatJakartaTimestamp(new Date())),
    ];

    const restoredSheets = {};
    const restoredCounts = {};

    Object.keys(CANONICAL_SHEET_HEADERS).forEach((sName) => {
      const canonicalHeaders = CANONICAL_SHEET_HEADERS[sName];
      const sheetEntry = backupPayload.sheets[sName];
      let rows = normalizeBackupRowsForSheet(sheetEntry, canonicalHeaders);

      if (sName === 'Admins') {
        rows = rows.filter((r) => String(r[1] || '').trim() !== '' && String(r[2] || '').trim() !== '');
        const hasActive = rows.some(
          (r) => String(r[1] || '').trim().toLowerCase() === activeAdminRow[1].toLowerCase()
        );
        if (!hasActive) rows.unshift(activeAdminRow);
      }

      if (sName === 'Settings' && rows.length === 0) {
        rows = [
          ['NAMA_TURNAMEN', 'PUBG Mobile Indonesia Championship 2026', 'Judul turnamen'],
          ['SUB_HEADER', 'Rekapitulasi akumulasi poin, perolehan WWCD, dan evaluasi performa turnamen.', 'Sub judul'],
          ['MY_TEAM_NAME', '', 'Tim utama'],
        ];
      }

      restoredSheets[sName] = { headers: canonicalHeaders, rows };
      restoredCounts[sName] = rows.length;
    });

    await replaceEntireDatabase(restoredSheets);

    return {
      success: true,
      message: `Restore berhasil! Database lama telah dihapus & diganti penuh (${restoredCounts.Teams || 0} tim, ${restoredCounts.Matches || 0} match, ${restoredCounts.PlayerStats || 0} statistik pemain, ${restoredCounts.Penalties || 0} pelanggaran dipulihkan).`,
      counts: restoredCounts,
    };
  } catch (err) {
    return { success: false, message: 'Gagal merestore backup: ' + (err?.message || String(err)) };
  }
}

const MAX_ACTIVITY_LOGS = 500;

const MUTATION_LOG_ACTIONS = {
  updateTournamentSettings: 'Ubah Pengaturan Turnamen',
  updateTournamentHeader: 'Ubah Header Turnamen',
  addMatchResult: 'Tambah Hasil Match',
  reviseMatchResult: 'Revisi Hasil Match',
  deleteMatchResult: 'Hapus Hasil Match',
  addPlayerStat: 'Tambah Statistik Pemain',
  revisePlayerStat: 'Revisi Statistik Pemain',
  deletePlayerStat: 'Hapus Statistik Pemain',
  setMyTeam: 'Ubah Tim Utama (My Team)',
  updateTeamRoster: 'Ubah Roster Tim',
  addTeamWithRoster: 'Tambah Tim Baru',
  renameTeam: 'Ubah Nama Tim',
  addPenalty: 'Tambah Sanksi Pelanggaran',
  revisePenalty: 'Revisi Sanksi Pelanggaran',
  deletePenalty: 'Hapus Sanksi Pelanggaran',
  convertBackupTeam: 'Konversi Tim Cadangan',
  changeAdminCredentials: 'Ubah Kredensial Admin',
  addAdminAccount: 'Tambah Akun Admin',
  resetAllDatabase: 'Reset Seluruh Database',
  restoreDatabaseFromBackup: 'Restore Database Backup',
};

function sanitizeLogCell(value, maxLen = 220) {
  let s = String(value === undefined || value === null ? '' : value)
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
  if (!s || s === '-') return '-';
  if (/^[=+\-@]/.test(s)) {
    s = "'" + s;
  }
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function formatLogSource(meta = {}) {
  const ip = sanitizeLogCell(meta.ip || '-', 64);
  const ua = sanitizeLogCell(meta.userAgent || '-', 120);
  if (ip === '-' && ua === '-') return 'Web';
  return `${ip} | ${ua}`;
}

function parseDeviceType(uaStr = '', hint = '') {
  const ua = String(uaStr || '');
  const h = String(hint || '').trim();
  let kind = h || 'Laptop';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    kind = 'Tablet';
  } else if (/Mobile|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)) {
    kind = 'HP';
  } else if (h === 'Tablet' && /Macintosh/i.test(ua)) {
    kind = 'Tablet';
  } else if (/Windows|Macintosh|Linux|CrOS/i.test(ua)) {
    kind = 'Laptop';
  }

  let os = '';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = '';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  const parts = [os, browser].filter(Boolean);
  return parts.length > 0 ? `${kind} (${parts.join(' • ')})` : kind;
}

function formatDurationLabel(sec) {
  const n = Math.max(0, Math.round(Number(sec) || 0));
  if (n <= 0) return '-';
  if (n < 60) return `${n} dtk`;
  const m = Math.floor(n / 60);
  const s = n % 60;
  if (m < 60) return s > 0 ? `${m}m ${s}d` : `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return remM > 0 ? `${h}j ${remM}m` : `${h}j`;
}

let activityLogWriteChain = Promise.resolve();

function enqueueActivityLogWrite(taskFn) {
  const next = activityLogWriteChain.then(taskFn, taskFn);
  activityLogWriteChain = next.catch(() => {});
  return next;
}

async function appendActivityLogSafe(category, actor, action, detail, meta = {}, options = {}) {
  return enqueueActivityLogWrite(async () => {
    try {
      const sheets = await loadAllSheets();
      const existingRows = Array.isArray(sheets.ActivityLogs?.rows) ? [...sheets.ActivityLogs.rows] : [];
      const logId = options.logId
        ? sanitizeLogCell(options.logId, 60)
        : `LOG${Date.now()}${Math.floor(Math.random() * 90 + 10)}`;
      const deviceLabel = sanitizeLogCell(
        options.device || parseDeviceType(meta.userAgent, options.deviceHint),
        60
      );
      const durationLabel = sanitizeLogCell(options.duration || '-', 30);
      const newRow = [
        logId,
        formatJakartaTimestamp(),
        sanitizeLogCell(category, 20),
        sanitizeLogCell(actor, 60),
        sanitizeLogCell(action, 80),
        sanitizeLogCell(detail, 260),
        deviceLabel,
        durationLabel,
        formatLogSource(meta),
      ];
      existingRows.push(newRow);
      const trimmed = existingRows.length > MAX_ACTIVITY_LOGS
        ? existingRows.slice(existingRows.length - MAX_ACTIVITY_LOGS)
        : existingRows;
      await saveSingleSheet('ActivityLogs', trimmed);
    } catch {
      // Logging tidak boleh menggagalkan operasi utama
    }
  });
}

async function updateAccessLogDurationSafe(sessionId, durationSec, meta = {}, deviceHint = '') {
  return enqueueActivityLogWrite(async () => {
    try {
      const cleanSid = String(sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
      if (!cleanSid) return;
      const targetId = `ACC_${cleanSid}`;
      const sheets = await loadAllSheets();
      const existingRows = Array.isArray(sheets.ActivityLogs?.rows) ? [...sheets.ActivityLogs.rows] : [];
      const idx = existingRows.findIndex((r) => String(r[0] || '').trim() === targetId);
      if (idx === -1) return;
      const row = [...existingRows[idx]];
      while (row.length < 9) row.push('-');
      if ((!row[6] || row[6] === '-') && (meta.userAgent || deviceHint)) {
        row[6] = sanitizeLogCell(parseDeviceType(meta.userAgent, deviceHint), 60);
      }
      row[7] = sanitizeLogCell(formatDurationLabel(durationSec), 30);
      existingRows[idx] = row;
      await saveSingleSheet('ActivityLogs', existingRows);
    } catch {
      // Abaikan error update durasi agar tidak mengganggu unload
    }
  });
}

export async function recordClientLog(eventType, payload = {}, meta = {}) {
  const type = String(eventType || '').trim().toUpperCase();
  if (type === 'WEB_ACCESS') {
    const modeRaw = String(payload?.mode || 'pengunjung').trim().toLowerCase();
    const modeLabel = modeRaw === 'admin' ? 'Admin' : modeRaw === 'guest' ? 'Tamu' : 'Pengunjung';
    const actor = modeRaw === 'admin' ? String(payload?.actor || 'Admin') : 'Tamu';
    const cleanSid = String(payload?.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    await appendActivityLogSafe(
      'ACCESS',
      actor,
      'Akses Web',
      `Membuka portal dalam mode ${modeLabel}`,
      meta,
      {
        logId: cleanSid ? `ACC_${cleanSid}` : undefined,
        deviceHint: payload?.deviceHint || '',
        duration: 'Aktif',
      }
    );
    return { success: true };
  }
  if (type === 'WEB_ACCESS_END') {
    await updateAccessLogDurationSafe(payload?.sessionId, payload?.durationSec, meta, payload?.deviceHint || '');
    return { success: true };
  }
  if (type === 'DONATION_OPEN') {
    const actor = String(payload?.actor || 'Pengunjung').trim() || 'Pengunjung';
    await appendActivityLogSafe(
      'DONATION',
      actor,
      'Buka Modal Donasi QRIS',
      'Pengunjung membuka modal dukungan / QRIS',
      meta,
      { deviceHint: payload?.deviceHint || '', duration: '-' }
    );
    return { success: true };
  }
  return { success: false, message: 'Tipe log klien tidak valid.' };
}

export async function getActivityLogs(token, categoryFilter = 'ALL', limit = 150) {
  const session = await verifyAdminSession(token);
  if (!session.ok) {
    return { success: false, message: session.message || 'Akses ditolak! Hanya Admin yang dapat melihat log.' };
  }
  const rows = sheetToObjects(session.sheets.ActivityLogs, CANONICAL_SHEET_HEADERS.ActivityLogs);
  const allLogs = rows
    .map((r) => {
      const rawDevice = String(r.Perangkat || '-').trim();
      const deviceClean =
        !rawDevice || rawDevice === '-' || rawDevice === "'-"
          ? '-'
          : rawDevice.includes('Mozilla/') || rawDevice.includes('|')
          ? parseDeviceType(rawDevice)
          : rawDevice;
      const rawDur = String(r.Durasi || '-').trim();
      const durClean = !rawDur || rawDur === "'-" ? '-' : rawDur;
      const rawSource = String(r.Sumber || '-').trim();
      const rawIp = rawSource.includes('|')
        ? rawSource.split('|')[0].trim()
        : rawSource !== 'Web' && !rawSource.includes('Mozilla/')
        ? rawSource
        : '-';
      const ipClean = !rawIp || rawIp === "'-" ? '-' : rawIp;
      return {
        logId: String(r.LogID || '').trim(),
        time: String(r.Waktu || '').trim(),
        category: String(r.Kategori || '').trim().toUpperCase(),
        actor: String(r.Aktor || '-').trim(),
        action: String(r.Aksi || '-').trim(),
        detail: String(r.Detail || '-').trim(),
        device: deviceClean,
        duration: durClean,
        ip: ipClean,
        source: rawSource,
      };
    })
    .reverse();

  const counts = {
    total: allLogs.length,
    access: allLogs.filter((l) => l.category === 'ACCESS').length,
    donation: allLogs.filter((l) => l.category === 'DONATION').length,
    change: allLogs.filter((l) => l.category === 'CHANGE').length,
  };

  const filterUpper = String(categoryFilter || 'ALL').trim().toUpperCase();
  const filtered = filterUpper === 'ALL'
    ? allLogs
    : allLogs.filter((l) => l.category === filterUpper);
  const safeLimit = Math.max(1, Math.min(500, Number(limit) || 150));

  return {
    success: true,
    logs: filtered.slice(0, safeLimit),
    counts,
  };
}

export async function dispatchRpc(method, args = [], meta = {}) {
  const safeArgs = Array.isArray(args) ? args : [];
  let result;
  switch (method) {
    case 'getDashboardData':
      return getDashboardData(...safeArgs);
    case 'recordClientLog':
      return recordClientLog(safeArgs[0], safeArgs[1], meta);
    case 'getActivityLogs':
      return getActivityLogs(safeArgs[0], safeArgs[1], safeArgs[2]);
    case 'adminLogin':
      result = await adminLogin(safeArgs[0], safeArgs[1]);
      if (result && result.success) {
        await appendActivityLogSafe(
          'ACCESS',
          result.admin?.username || safeArgs[0] || 'admin',
          'Login Admin',
          `Berhasil login sebagai ${result.admin?.role || 'Admin'}`,
          meta
        );
      }
      return result;
    case 'updateTournamentSettings':
      result = await updateTournamentSettings(safeArgs[0], safeArgs[1]);
      break;
    case 'updateTournamentHeader':
      result = await updateTournamentHeader(safeArgs[0], safeArgs[1], safeArgs[2]);
      break;
    case 'addMatchResult':
      result = await addMatchResult(safeArgs[0], safeArgs[1]);
      break;
    case 'reviseMatchResult':
      result = await reviseMatchResult(safeArgs[0], safeArgs[1]);
      break;
    case 'deleteMatchResult':
      result = await deleteMatchResult(safeArgs[0], safeArgs[1]);
      break;
    case 'addPlayerStat':
      result = await addPlayerStat(safeArgs[0], safeArgs[1]);
      break;
    case 'revisePlayerStat':
      result = await revisePlayerStat(safeArgs[0], safeArgs[1]);
      break;
    case 'deletePlayerStat':
      result = await deletePlayerStat(safeArgs[0], safeArgs[1]);
      break;
    case 'setMyTeam':
      result = await setMyTeam(safeArgs[0], safeArgs[1]);
      break;
    case 'updateTeamRoster':
      result = await updateTeamRoster(safeArgs[0], safeArgs[1]);
      break;
    case 'addTeamWithRoster':
      result = await addTeamWithRoster(safeArgs[0], safeArgs[1]);
      break;
    case 'renameTeam':
      result = await renameTeam(safeArgs[0], safeArgs[1], safeArgs[2]);
      break;
    case 'addPenalty':
      result = await addPenalty(safeArgs[0], safeArgs[1]);
      break;
    case 'revisePenalty':
      result = await revisePenalty(safeArgs[0], safeArgs[1]);
      break;
    case 'deletePenalty':
      result = await deletePenalty(safeArgs[0], safeArgs[1]);
      break;
    case 'convertBackupTeam':
      result = await convertBackupTeam(safeArgs[0], safeArgs[1]);
      break;
    case 'getAdminAccounts':
      return getAdminAccounts(safeArgs[0]);
    case 'changeAdminCredentials':
      result = await changeAdminCredentials(safeArgs[0], safeArgs[1]);
      break;
    case 'addAdminAccount':
      result = await addAdminAccount(safeArgs[0], safeArgs[1]);
      break;
    case 'resetAllDatabase':
      result = await resetAllDatabase(safeArgs[0], safeArgs[1], safeArgs[2]);
      break;
    case 'exportFullBackupSnapshot':
      return exportFullBackupSnapshot(safeArgs[0]);
    case 'restoreDatabaseFromBackup':
      result = await restoreDatabaseFromBackup(safeArgs[0], safeArgs[1], safeArgs[2], safeArgs[3]);
      break;
    default:
      return { success: false, message: `Method RPC tidak dikenali: ${String(method)}` };
  }

  if (result && result.success && MUTATION_LOG_ACTIONS[method]) {
    const parsedToken = parseAndVerifyTokenSignature(safeArgs[0]);
    const actor = parsedToken?.username || 'admin';
    await appendActivityLogSafe(
      'CHANGE',
      actor,
      MUTATION_LOG_ACTIONS[method],
      result.message || MUTATION_LOG_ACTIONS[method],
      meta
    );
  }
  return result;
}
