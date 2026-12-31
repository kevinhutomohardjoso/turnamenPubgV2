import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tempDbPath = path.join(os.tmpdir(), `vinnart-pubg-test-${Date.now()}.json`);
process.env.LOCAL_DB_PATH = tempDbPath;
process.env.ADMIN_SESSION_SECRET = 'test-secret-for-unit-verification-2026';

const engine = await import('../lib/tournamentEngine.js');

async function run() {
  console.log('=== VERIFIKASI ENGINE PORTAL PUBG TURNAMEN ===');

  // 1. Verifikasi gambar QRIS ter-crop (bukan poster 1240x1748)
  const qrisPath = path.resolve(process.cwd(), 'public', 'qris-barcode.png');
  assert.ok(fs.existsSync(qrisPath), 'public/qris-barcode.png harus ada');
  const buf = fs.readFileSync(qrisPath);
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  assert.ok(w === 526 && h === 527, `Ukuran QRIS harus 526x527 (cropped), didapat ${w}x${h}`);
  console.log(`✅ QRIS barcode ter-crop valid: ${w}x${h} px`);

  // 2. Dashboard data awal & filter Tim Tambahan
  const dash1 = await engine.getDashboardData('all');
  assert.equal(dash1.success, true);
  assert.ok(dash1.teams.length > 0, 'Harus ada tim resmi awal');
  assert.equal(
    dash1.teams.some((t) => engine.isAdditionalTeam(t.teamName)),
    false,
    'Tim Tambahan tidak boleh tampil di daftar tim publik'
  );
  console.log(`✅ Dashboard awal OK (${dash1.teams.length} tim resmi, ${dash1.matches.length} match)`);

  // 3. Login & Proteksi Token
  const badLogin = await engine.adminLogin('admin', 'salah');
  assert.equal(badLogin.success, false);
  const login = await engine.adminLogin('admin', 'admin123');
  assert.equal(login.success, true);
  assert.ok(login.token && login.token.includes('.'), 'Token harus bertanda tangan HMAC');

  const forgedAttempt = await engine.addMatchResult('forged.token', { matchKe: 99, chickenTeam: 'RRQ Ryu' });
  assert.equal(forgedAttempt.success, false, 'Token palsu wajib ditolak');
  console.log('✅ Autentikasi & verifikasi tanda tangan HMAC OK');

  // 4. Tambah, Revisi, Hapus Match
  const tNames = dash1.teams.map((t) => t.teamName);
  const addMatch = await engine.addMatchResult(login.token, {
    matchKe: 99,
    date: '2026-12-31',
    chickenTeam: tNames[0],
    runnerUpTeam: tNames[1],
    top3Team: tNames[2],
  });
  assert.equal(addMatch.success, true);

  const dashAfterMatch = await engine.getDashboardData('all');
  assert.equal(dashAfterMatch.matches.length, dash1.matches.length + 1);

  const delMatch = await engine.deleteMatchResult(login.token, { matchKe: 99, date: '2026-12-31' });
  assert.equal(delMatch.success, true);
  console.log('✅ Tambah & hapus match tersinkronisasi OK');

  // 5. Export Snapshot -> Reset Total -> Restore Database (Harus hapus data lama & ganti penuh)
  const snapRes = await engine.exportFullBackupSnapshot(login.token);
  assert.equal(snapRes.success, true);

  // Buat backup kustom dengan 2 tim & 1 match baru (berbeda dari data awal!)
  const customBackup = structuredClone(snapRes.backup);
  customBackup.sheets.Teams.rows = [
    ['T01', 'GARUDA ESPORTS', 'P1', 'P2', 'P3', 'P4', '-', '-', '-', '-', '2026-12-01'],
    ['T02', 'NUSANTARA PRO', 'N1', 'N2', 'N3', 'N4', '-', '-', '-', '-', '2026-12-01'],
  ];
  customBackup.sheets.Matches.rows = [[1, '2026-12-05', 'admin', '2026-12-05 10:00:00']];
  customBackup.sheets.MatchDetails.rows = [
    [1, 'GARUDA ESPORTS', 1, 'Chicken Dinner (WWCD)', 3, '2026-12-05'],
    [1, 'NUSANTARA PRO', 2, 'Runner Up (#2)', 2, '2026-12-05'],
  ];
  customBackup.sheets.PlayerStats.rows = [];
  customBackup.sheets.Penalties.rows = [];

  const restoreRes = await engine.restoreDatabaseFromBackup(login.token, 'admin', 'admin123', customBackup);
  assert.equal(restoreRes.success, true, restoreRes.message);

  // Pastikan data tidak kembali ke data awal (Bigetron Red Aliens) melainkan 100% data hasil restore!
  const dashRestored = await engine.getDashboardData('all');
  assert.equal(dashRestored.teams.length, 2, 'Jumlah tim setelah restore harus tepat 2');
  assert.equal(dashRestored.teams[0].teamName, 'GARUDA ESPORTS');
  assert.equal(dashRestored.matches.length, 1);
  assert.equal(dashRestored.leaderboard[0].teamName, 'GARUDA ESPORTS');
  assert.equal(dashRestored.leaderboard[0].totalPoints, 3);
  assert.ok(dashRestored.teamPointsTrend && Array.isArray(dashRestored.teamPointsTrend.teams), 'teamPointsTrend harus tersedia');
  assert.equal(dashRestored.teamPointsTrend.matches.length, 1);
  assert.equal(dashRestored.teamPointsTrend.teams[0].cumulativePoints[0], 3);
  assert.equal(dashRestored.teamPointsTrend.days.length, 1);
  assert.equal(dashRestored.teamPointsTrend.teams[0].dailyPoints[0], 3);
  console.log('✅ Restore database menghapus data lama & mengganti penuh dengan backup baru OK');

  // 6. Verifikasi Grafik Tren & ActivityLogs (ACCESS, DONATION, CHANGE)
  const deniedLogs = await engine.getActivityLogs('forged.token', 'ALL');
  assert.equal(deniedLogs.success, false, 'Tamu/token palsu dilarang membaca log');

  const badClientLog = await engine.recordClientLog('CHANGE', {});
  assert.equal(badClientLog.success, false, 'Klien tidak boleh menyuntikkan log CHANGE');

  const testSid = 'TestTab123';
  const webAccessLog = await engine.recordClientLog(
    'WEB_ACCESS',
    { mode: 'guest', sessionId: testSid, deviceHint: 'HP' },
    { ip: '127.0.0.1', userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36' }
  );
  assert.equal(webAccessLog.success, true);

  const webAccessEndLog = await engine.recordClientLog(
    'WEB_ACCESS_END',
    { sessionId: testSid, durationSec: 135, deviceHint: 'HP' },
    { ip: '127.0.0.1', userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36' }
  );
  assert.equal(webAccessEndLog.success, true);

  const donateLog = await engine.recordClientLog('DONATION_OPEN', { actor: 'Tamu' }, { ip: '127.0.0.1', userAgent: 'TestSuite' });
  assert.equal(donateLog.success, true);

  const rpcMatchRes = await engine.dispatchRpc('addMatchResult', [
    login.token,
    { matchKe: 2, date: '2026-12-06', chickenTeam: 'NUSANTARA PRO', runnerUpTeam: 'GARUDA ESPORTS' },
  ], { ip: '127.0.0.1', userAgent: 'TestSuite' });
  assert.equal(rpcMatchRes.success, true);

  const adminLogs = await engine.getActivityLogs(login.token, 'ALL', 0);
  assert.equal(adminLogs.success, true);
  assert.equal(adminLogs.logs.length, adminLogs.counts.total, 'getActivityLogs(limit=0) harus mengembalikan seluruh log tanpa batas');
  assert.ok(adminLogs.counts.access >= 1, 'Harus ada log ACCESS');
  assert.ok(adminLogs.counts.donation >= 1, 'Harus ada log DONATION');
  assert.ok(adminLogs.counts.change >= 1, 'Harus ada log CHANGE');
  const accessEntry = adminLogs.logs.find((l) => l.logId === `ACC_${testSid}`);
  assert.ok(accessEntry, 'Log akses sesi harus ditemukan');
  assert.equal(accessEntry.duration, '2m 15d', 'Durasi akses harus terupdate menjadi 2m 15d');
  assert.ok(accessEntry.device.includes('HP'), `Perangkat harus terdeteksi HP, didapat: ${accessEntry.device}`);
  assert.equal(accessEntry.ip, '127.0.0.1', 'IP Address harus terekstrak dari Sumber');
  console.log(`✅ ActivityLogs OK (Access: ${adminLogs.counts.access}, Donation: ${adminLogs.counts.donation}, Change: ${adminLogs.counts.change}, Device: ${accessEntry.device}, IP: ${accessEntry.ip}, Durasi: ${accessEntry.duration})`);

  console.log('🎉 SEMUA PENGUJIAN BERHASIL!');
}

run()
  .catch((err) => {
    console.error('❌ TEST GAGAL:', err);
    process.exitCode = 1;
  })
  .finally(() => {
    try {
      if (fs.existsSync(tempDbPath)) fs.unlinkSync(tempDbPath);
    } catch { }
  });
