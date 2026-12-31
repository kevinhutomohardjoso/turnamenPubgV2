// ============================================================================
// NEXT.JS /API/RPC BRIDGE (MENGGANTIKAN GOOGLE APPS SCRIPT HTMLSERVICE)
// Semua operasi database selalu sinkron real-time ke server (/api/rpc, no-store).
// ============================================================================
(function installNextRpcBridge() {
  const RPC_METHODS = [
    'getDashboardData',
    'adminLogin',
    'updateTournamentSettings',
    'updateTournamentHeader',
    'addMatchResult',
    'reviseMatchResult',
    'deleteMatchResult',
    'addPlayerStat',
    'revisePlayerStat',
    'deletePlayerStat',
    'setMyTeam',
    'updateTeamRoster',
    'addTeamWithRoster',
    'renameTeam',
    'addPenalty',
    'revisePenalty',
    'deletePenalty',
    'convertBackupTeam',
    'getAdminAccounts',
    'changeAdminCredentials',
    'addAdminAccount',
    'resetAllDatabase',
    'exportFullBackupSnapshot',
    'restoreDatabaseFromBackup',
    'recordClientLog',
    'getActivityLogs'
  ];

  function createRunner() {
    let successHandler = null;
    let failureHandler = null;
    const runner = {
      withSuccessHandler(fn) {
        successHandler = fn;
        return runner;
      },
      withFailureHandler(fn) {
        failureHandler = fn;
        return runner;
      }
    };

    RPC_METHODS.forEach((method) => {
      runner[method] = function (...args) {
        fetch('/api/rpc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ method, args })
        })
          .then(async (res) => {
            const data = await res.json().catch(() => null);
            if (!res.ok) {
              throw new Error((data && data.message) || ('HTTP ' + res.status));
            }
            return data;
          })
          .then(
            (data) => {
              if (typeof successHandler === 'function') successHandler(data);
            },
            (err) => {
              if (typeof failureHandler === 'function') {
                failureHandler(err instanceof Error ? err.message : String(err));
              }
            }
          );
      };
    });

    return runner;
  }

  window.google = window.google || {};
  window.google.script = {
    get run() {
      return createRunner();
    }
  };
})();

  const appState = {
    activeTab: 'dashboard',
    period: 'all',
    startDate: '',
    endDate: '',
    sortField: 'totalPoints',
    accessMode: '',
    adminToken: '',
    adminUser: null,
    theme: localStorage.getItem('pubg_theme') || 'amoled',
    data: null,
    activePlayerName: '',
    activeChartMetric: 'all',
    playerChartInstance: null,
    dashboardChartMode: 'line',
    dashboardTrendMode: 'daily',
    dashboardChartInstance: null,
    dashboardChartTeamFilter: 'ALL',
    activityLogFilter: 'ALL',
    calendarYear: new Date().getFullYear(),
    calendarMonth: new Date().getMonth() + 1,
    calendarMonthMode: 'sync',
    selectedMyTeam: '',
    playerComparisonMode: 'sync',
    playerComparisonRangeStart: '',
    playerComparisonRangeEnd: '',
    playerComparisonDateFilter: 'all',
    globalFilter: { mode: 'month', value: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}` },
    pendingExportAction: null
  };

  const VIEWER_ALLOWED_PAGES = ['dashboard', 'calendar', 'matches', 'teams', 'contact', 'donate'];

  function isAdminSession() {
    return appState.accessMode === 'admin';
  }

  function getLocalTodayYmd() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getNextMatchKeNumber(dateStr) {
    const targetDate = dateStr || getLocalTodayYmd();
    const targetMonth = String(targetDate).slice(0, 7);
    const monthMap = (appState.data && appState.data.monthMaxMatchKe) || null;
    if (monthMap && /^\d{4}-\d{2}$/.test(targetMonth)) {
      return (Number(monthMap[targetMonth]) || 0) + 1;
    }
    const monthMatches = (appState.data && Array.isArray(appState.data.matches))
      ? appState.data.matches.filter(m => String(m.date || '').slice(0, 7) === targetMonth)
      : [];
    if (monthMatches.length > 0) {
      return Math.max(...monthMatches.map(m => Number(m.matchKe) || 0)) + 1;
    }
    return 1;
  }

  function onMatchModalDateChange(kind) {
    if (kind === 'match') {
      const dVal = document.getElementById('inputMatchDate')?.value || getLocalTodayYmd();
      const elKe = document.getElementById('inputMatchKe');
      if (elKe) elKe.value = getNextMatchKeNumber(dVal);
    } else if (kind === 'player') {
      const dVal = document.getElementById('inputPlayerMatchDate')?.value || getLocalTodayYmd();
      const elKe = document.getElementById('inputPlayerMatchKe');
      if (elKe) elKe.value = getNextMatchKeNumber(dVal);
    }
  }

  function sortLeaderboardRows(leaderboard, sortField) {
    const field = sortField || 'totalPoints';
    return [...(leaderboard || [])]
      .filter(t => !isAdditionalTeam(t.teamName))
      .sort((a, b) => {
        const diffPrimary = (b[field] || 0) - (a[field] || 0);
        if (diffPrimary !== 0) return diffPrimary;
        if ((b.totalPoints || 0) !== (a.totalPoints || 0)) return (b.totalPoints || 0) - (a.totalPoints || 0);
        if ((b.chickenCount || 0) !== (a.chickenCount || 0)) return (b.chickenCount || 0) - (a.chickenCount || 0);
        if ((b.top2Count || 0) !== (a.top2Count || 0)) return (b.top2Count || 0) - (a.top2Count || 0);
        if ((b.top3Count || 0) !== (a.top3Count || 0)) return (b.top3Count || 0) - (a.top3Count || 0);
        if ((b.winRate || 0) !== (a.winRate || 0)) return (b.winRate || 0) - (a.winRate || 0);
        return String(a.teamName || '').localeCompare(String(b.teamName || ''));
      });
  }

  function bootPortalApp() {
    if (window.__vinnartPortalBooted) return;
    window.__vinnartPortalBooted = true;

    // Auto-logout paksa setiap halaman di-refresh / dimuat ulang
    try {
      sessionStorage.removeItem('pubg_access_mode');
      localStorage.removeItem('pubg_admin_token');
      localStorage.removeItem('pubg_admin_user');
      localStorage.removeItem('pubg_demo_store_v1');
    } catch (e) {}
    appState.accessMode = '';
    appState.adminToken = '';
    appState.adminUser = null;

    applyTheme(appState.theme);
    if (typeof initDesign2Effects === 'function') initDesign2Effects();
    initGlobalFilterState();
    updateAccessModeUI();
    openWelcomeGate();

    const initialHash = window.location.hash.replace('#', '').trim();
    if (initialHash && ['dashboard', 'notifikasi', 'calendar', 'leaderboard', 'myteam', 'matches', 'teams', 'contact', 'admin', 'donate'].includes(initialHash)) {
      redirectToPage(initialHash, false);
    } else {
      redirectToPage('dashboard', false);
    }

    loadDashboardData(true);

    // Real-time sync antar device setiap 20 detik (jeda otomatis jika modal form sedang dibuka)
    setInterval(() => {
      if (document.hidden) return;
      const activeModal = document.querySelector('.modal-backdrop.active');
      if (activeModal) return;
      loadDashboardData(true);
    }, 20000);
  }

  // bootPortalApp() dipanggil di bagian paling bawah file setelah seluruh let/const terinisialisasi.

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadDashboardData(true);
  });

  document.addEventListener('click', (e) => {
    const ctrl = document.getElementById('globalFilterControl');
    const pop = document.getElementById('globalFilterPopover');
    if (ctrl && pop && pop.classList.contains('open') && !ctrl.contains(e.target)) {
      pop.classList.remove('open');
    }
  });

  // Auto sinkronisasi data saat berpindah tab kembali ke Web App
  window.addEventListener('focus', () => {
    loadDashboardData(true);
  });

  // ========================================================================
  // 1. WELCOME ACCESS GATE & ADMIN AUTHENTICATION
  // ========================================================================
    function toggleGatePasswordVisibility() {
    const input = document.getElementById('gateInputPass');
    const btn = document.getElementById('gatePassEyeIcon');
    if (!input) return;
    const iconSpan = btn ? btn.querySelector('.material-symbols-outlined') : null;
    if (input.type === 'password') {
      input.type = 'text';
      if (iconSpan) iconSpan.textContent = 'visibility_off';
    } else {
      input.type = 'password';
      if (iconSpan) iconSpan.textContent = 'visibility';
    }
  }

  function clearLoginFormInputs() {
    const elUser = document.getElementById('gateInputUser');
    const elPass = document.getElementById('gateInputPass');
    const elErr = document.getElementById('gateLoginError');
    if (elUser) elUser.value = '';
    if (elPass) {
      elPass.value = '';
      elPass.type = 'password';
    }
    if (elErr) {
      elErr.innerText = '';
      elErr.style.display = 'none';
    }
    const eyeIcon = document.getElementById('gatePassEyeIcon');
    if (eyeIcon) {
      eyeIcon.innerHTML = '<path d="M247.31,124.76c-.35-.79-8.82-19.58-27.65-38.41C194.57,61.26,162.88,48,128,48S61.43,61.26,36.34,86.35C17.51,105.18,9,124,8.69,124.76a8,8,0,0,0,0,6.5c.35.79,8.82,19.57,27.65,38.4C61.43,194.74,93.12,208,128,208s66.57-13.26,91.66-38.35c18.83-18.83,27.3-37.61,27.65-38.4A8,8,0,0,0,247.31,124.76ZM128,192c-30.78,0-57.67-11.19-79.93-33.25A133.47,133.47,0,0,1,25,128,133.33,133.33,0,0,1,48.07,97.25C70.33,75.19,97.22,64,128,64s57.67,11.19,79.93,33.25A133.46,133.46,0,0,1,231,128,133.33,133.33,0,0,1,207.93,158.75C185.67,180.81,158.78,192,128,192Zm0-112a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Z"/>';
    }
  }

  function logoutAdmin() {
    appState.accessMode = '';
    appState.adminToken = '';
    appState.adminUser = null;
    sessionStorage.removeItem('pubg_access_mode');
    localStorage.removeItem('pubg_admin_token');
    localStorage.removeItem('pubg_admin_user');
    updateAccessModeUI();
    clearLoginFormInputs();
    showToast('Berhasil keluar. Silakan login kembali.', true);
    openWelcomeGate();
  }

  function openWelcomeGate() {
    if (appState.accessMode !== 'admin') {
      clearLoginFormInputs();
    }
    const modal = document.getElementById('welcomeGateModal');
    if (modal) {
      modal.classList.remove('closing');
      modal.classList.add('active');
    }
  }

  function selectAccessMode(mode) {
    appState.accessMode = mode;
    // auth in memory only (auto-logout on refresh)
    
    if (mode === 'guest') {
      appState.adminToken = '';
      appState.adminUser = null;
      localStorage.removeItem('pubg_admin_token');
      localStorage.removeItem('pubg_admin_user');
      showToast('Masuk dalam Mode Tamu (Hanya Lihat).', true);
      try {
        if (!sessionStorage.getItem('vinnart_guest_access_logged')) {
          sessionStorage.setItem('vinnart_guest_access_logged', '1');
          sendClientActivityLog('WEB_ACCESS', {
            mode: 'guest',
            sessionId: getClientTabSessionId(),
            deviceHint: getClientDeviceHint()
          });
        }
      } catch (e) {}
    }
    
    updateAccessModeUI();
    closeModal('welcomeGateModal');
  }

  function toggleAdminLoginForm() {
    const form = document.getElementById('gateAdminForm');
    if (form) {
      form.style.display = form.style.display === 'none' ? 'block' : 'none';
    }
  }

  function handleGateAdminSubmit(e) {
    e.preventDefault();
    const u = document.getElementById('gateInputUser').value.trim();
    const p = document.getElementById('gateInputPass').value.trim();
    const btn = document.getElementById('btnGateSubmit');
    const err = document.getElementById('gateLoginError');

    btn.disabled = true;
    btn.innerText = 'Memverifikasi...';
    if (err) err.style.display = 'none';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Verifikasi & Masuk';
          if (res && res.success) {
            appState.accessMode = 'admin';
            appState.adminToken = res.token || 'admin-session';
            appState.adminUser = res.admin;
            // auth in memory only (auto-logout on refresh)
            // token in memory only
            // user in memory only
            updateAccessModeUI();
            closeModal('welcomeGateModal');
            showToast('Login Admin Berhasil! Selamat datang ' + res.admin.name, true);
          } else {
            if (err) {
              err.innerText = res ? res.message : 'ID Admin atau password salah.';
              err.style.display = 'block';
            }
          }
        })
        .withFailureHandler(error => {
          btn.disabled = false;
          btn.innerText = 'Verifikasi & Masuk';
          if (err) {
            err.innerText = 'Error: ' + error.toString();
            err.style.display = 'block';
          }
        })
        .adminLogin(u, p);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Verifikasi & Masuk';
        const demoAdmins = (typeof getDemoStore === 'function') ? getDemoStore().admins : [{ adminId: 'ADM001', username: 'admin', passwordHash: 'admin123', name: 'Kevin Hutomo Hardjoso', role: 'Super Admin' }];
        const matched = demoAdmins.find(a =>
          String(a.username || '').trim().toLowerCase() === u.toLowerCase() &&
          String(a.passwordHash || '').trim() === p
        );
        if (matched) {
          appState.accessMode = 'admin';
          appState.adminToken = 'mock-token:' + matched.username;
          appState.adminUser = { adminId: matched.adminId, username: matched.username, name: matched.name, role: matched.role };
          // auth in memory only (auto-logout on refresh)
          // token in memory only
          // user in memory only
          updateAccessModeUI();
          closeModal('welcomeGateModal');
          showToast('Login Admin Berhasil (Mode Standalone)!', true);
        } else {
          if (err) {
            err.innerText = 'ID Admin atau password salah! (Default: admin / admin123)';
            err.style.display = 'block';
          }
        }
      }, 350);
    }
  }

  function updateAccessModeUI() {
    const isAdmin = isAdminSession();
    document.body.setAttribute('data-access-mode', isAdmin ? 'admin' : 'guest');
    const badge = document.getElementById('topAccessBadge');
    const sideUser = document.getElementById('sidebarUserStatus');
    const sideRole = document.getElementById('sidebarRoleDetail');
    const statusDot = document.getElementById('topUserStatusDot');
    const adminStatusTitle = document.getElementById('adminPanelStatusTitle');
    const adminStatusDesc = document.getElementById('adminPanelStatusDesc');
    const btnAdminPanelAction = document.getElementById('btnAdminPanelAction');
    const viewerFooter = document.getElementById('sidebarViewerFooter');
    const topSwitchBtn = document.querySelector('.btn-sidebar-switch');

    // Sinkronkan seluruh tombol & menu khusus admin (termasuk Input Pelanggaran, Tambah Match, Ubah Nama Tim, dll.)
    document.querySelectorAll('.admin-only-btn').forEach(el => {
      el.style.display = isAdmin ? '' : 'none';
    });
    document.querySelectorAll('.admin-only-nav, .viewer-hide').forEach(el => {
      el.style.display = isAdmin ? '' : 'none';
    });
    if (!isAdmin && appState.activeTab && !VIEWER_ALLOWED_PAGES.includes(appState.activeTab) && typeof executePageTransition === 'function') {
      executePageTransition('dashboard');
    }
    if (viewerFooter) {
      viewerFooter.style.display = isAdmin ? 'none' : 'block';
    }
    if (topSwitchBtn) {
      topSwitchBtn.innerText = isAdmin ? 'Keluar / Logout' : 'Masuk Admin';
      topSwitchBtn.title = isAdmin ? 'Keluar dari sesi Admin' : 'Masuk sebagai Admin';
    }

    if (isAdmin) {
      if (typeof startAdminNotifPolling === 'function') startAdminNotifPolling();
      if (badge) { badge.className = 'access-pill admin'; badge.innerHTML = '<svg class="ph-icon" viewBox="0 0 256 256"><path d="M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.09,101.44,30.74,25.06,47.16,30,48.24,30.33a8,8,0,0,0,3.34,0c1.08-.33,17.5-5.27,48.24-30.33C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40ZM178.34,106.34l-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L116.69,144.69l50.34-50.35a8,8,0,0,1,11.31,11.32Z"/></svg> Mode Admin (Akses Penuh)'; }
      if (sideUser) sideUser.innerText = appState.adminUser ? appState.adminUser.name : 'Kevin Hutomo Hardjoso';
      if (sideRole) sideRole.innerText = 'Akses Penuh (Bisa Tambah/Edit)';
      if (statusDot) { statusDot.style.background = '#D4D4D4'; statusDot.style.boxShadow = '0 0 8px rgba(34, 197, 94, 0.6)'; }
      if (adminStatusTitle) adminStatusTitle.innerText = 'Mode Admin (Aktif)';
      if (adminStatusDesc) adminStatusDesc.innerText = 'Anda memiliki hak akses penuh untuk mengelola hasil match, mengedit judul turnamen, dan mengubah roster tim.';
      if (btnAdminPanelAction) btnAdminPanelAction.innerText = 'Keluar ke Mode Tamu';
    } else {
      if (typeof stopAdminNotifPolling === 'function') stopAdminNotifPolling();
      if (badge) { badge.className = 'access-pill guest'; badge.innerHTML = '<svg class="ph-icon" viewBox="0 0 256 256"><path d="M230.92,212c-15.23-26.33-38.7-45.21-66.09-54.16a72,72,0,1,0-73.66,0C63.78,166.78,40.31,185.66,25.08,212a8,8,0,1,0,13.85,8c18.84-32.56,52.14-52,89.07-52s70.23,19.44,89.07,52a8,8,0,1,0,13.85-8ZM72,96a56,56,0,1,1,56,56A56.06,56.06,0,0,1,72,96Z"/></svg> Mode Tamu (Hanya Lihat)'; }
      if (sideUser) sideUser.innerText = 'Tamu (Guest)';
      if (sideRole) sideRole.innerText = 'Akses Baca Saja';
      if (statusDot) { statusDot.style.background = '#A3A3A3'; statusDot.style.boxShadow = '0 0 8px rgba(84, 153, 200, 0.6)'; }
      if (adminStatusTitle) adminStatusTitle.innerText = 'Mode Tamu (Guest)';
      if (adminStatusDesc) adminStatusDesc.innerText = 'Anda saat ini dalam mode Tamu (Hanya Lihat). Untuk menambah match atau mengedit roster, silakan login dengan akun admin.';
      if (btnAdminPanelAction) btnAdminPanelAction.innerText = 'Login sebagai Admin';
    }

    // Re-render tabel Database & Roster & Log My Team agar kolom Aksi langsung sinkron setelah login/logout
    if (appState.data && typeof renderTeamsAndRosters === 'function') {
      renderTeamsAndRosters(appState.data.teams || [], appState.data.leaderboard || []);
    }
    if (appState.data && appState.data.myTeam && appState.activePlayerName && typeof renderPlayerMatchLogTable === 'function') {
      const activeSummary = appState.data.myTeam.playerSummaries ? appState.data.myTeam.playerSummaries[appState.activePlayerName] : null;
      renderPlayerMatchLogTable(activeSummary ? (activeSummary.matchHistory || []) : [], appState.activePlayerName);
    }

    // Sinkronkan panel Pengaturan Admin (daftar admin, sub-tab & prefill ID admin aktif)
    if (isAdmin) {
      const curUserInput = document.getElementById('changeCredCurrentUser');
      if (curUserInput && appState.adminUser && appState.adminUser.username) {
        curUserInput.value = appState.adminUser.username;
      }
      if (typeof loadAdminAccountsList === 'function') {
        loadAdminAccountsList();
      }
    } else if (typeof switchAdminSubTab === 'function') {
      switchAdminSubTab('status');
    }
  }

  let activeAdminSubTab = 'status';
  function switchAdminSubTab(tabKey) {
    const allowed = isAdminSession() ? ['status', 'backup', 'accounts', 'reset', 'logs'] : ['status'];
    const target = allowed.includes(tabKey) ? tabKey : 'status';
    activeAdminSubTab = target;

    const map = {
      status: { btn: 'adminSubTabStatus', pane: 'adminPaneStatus' },
      backup: { btn: 'adminSubTabBackup', pane: 'adminPaneBackup' },
      accounts: { btn: 'adminSubTabAccounts', pane: 'adminPaneAccounts' },
      reset: { btn: 'adminSubTabReset', pane: 'adminPaneReset' },
      logs: { btn: 'adminSubTabLogs', pane: 'adminPaneLogs' }
    };

    Object.keys(map).forEach(k => {
      const pane = document.getElementById(map[k].pane);
      if (pane) {
        pane.classList.toggle('hidden', k !== target);
        pane.style.display = k === target ? 'flex' : 'none';
      }
    });
    document.querySelectorAll('.admin-sub-tab').forEach(b => {
      const isAct = b.getAttribute('data-subtab') === target;
      b.classList.toggle('active', isAct);
      b.classList.toggle('bg-dark-surface-container-high', isAct);
      b.classList.toggle('text-dark-on-surface', isAct);
      b.classList.toggle('text-dark-on-surface-variant', !isAct);
    });

    if (target === 'accounts' && typeof loadAdminAccountsList === 'function') {
      loadAdminAccountsList();
    }
    if (target === 'logs' && typeof loadActivityLogs === 'function') {
      loadActivityLogs();
    }
  }

  function getClientTabSessionId() {
    try {
      let sid = sessionStorage.getItem('vinnart_tab_session_id');
      if (!sid) {
        sid = 'S' + Date.now() + Math.random().toString(36).slice(2, 6);
        sessionStorage.setItem('vinnart_tab_session_id', sid);
        sessionStorage.setItem('vinnart_tab_start_ms', String(Date.now()));
      }
      return sid;
    } catch (e) {
      return 'S' + Date.now();
    }
  }

  function getClientDeviceHint() {
    try {
      const w = window.innerWidth || 1200;
      const touch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
      if (w <= 767) return 'HP';
      if (w <= 1024 && touch) return 'Tablet';
      return 'Laptop';
    } catch (e) {
      return 'Laptop';
    }
  }

  function sendClientActivityLog(eventType, payload) {
    try {
      if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.recordClientLog === 'function') {
        google.script.run
          .withSuccessHandler(() => {})
          .withFailureHandler(() => {})
          .recordClientLog(eventType, payload || {});
      }
    } catch (e) {}
  }

  // Notifikasi Realtime Mode Admin (Polling 15 detik saat tab aktif)
  let adminNotifPollTimer = null;
  let adminNotifLatestLogs = [];

  function startAdminNotifPolling() {
    stopAdminNotifPolling();
    pollAdminNotifications();
    adminNotifPollTimer = setInterval(() => {
      if (isAdminSession() && document.visibilityState === 'visible') {
        pollAdminNotifications();
      }
    }, 30000);
  }

  function stopAdminNotifPolling() {
    if (adminNotifPollTimer) {
      clearInterval(adminNotifPollTimer);
      adminNotifPollTimer = null;
    }
    const pop = document.getElementById('adminNotifPopover');
    if (pop) pop.style.display = 'none';
  }

  function getUnreadAdminNotifIds(logs) {
    let lastSeen = '';
    try { lastSeen = localStorage.getItem('pubg_admin_last_seen_log') || ''; } catch (e) {}
    const unread = new Set();
    if (!Array.isArray(logs) || logs.length === 0) return unread;
    for (let i = 0; i < logs.length; i++) {
      if (logs[i].logId && logs[i].logId === lastSeen) break;
      if (logs[i].logId) unread.add(logs[i].logId);
    }
    return unread;
  }

  function updateMarkReadButtonUI(hasUnread) {
    const btn = document.getElementById('btnMarkAdminNotifsRead');
    if (!btn) return;
    if (hasUnread) {
      btn.innerText = 'Tandai Dibaca';
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
      btn.disabled = false;
    } else {
      btn.innerText = 'Sudah Dibaca ✓';
      btn.style.opacity = '0.6';
      btn.style.cursor = 'default';
      btn.disabled = true;
    }
  }

  function pollAdminNotifications() {
    if (!isAdminSession() || !appState.adminToken) return;
    if (typeof google === 'undefined' || !google.script || !google.script.run || typeof google.script.run.getActivityLogs !== 'function') return;
    google.script.run
      .withSuccessHandler((res) => {
        if (!res || !res.success || !Array.isArray(res.logs)) return;
        adminNotifLatestLogs = res.logs;
        const unreadIds = getUnreadAdminNotifIds(res.logs);
        renderAdminNotifList(res.logs, unreadIds);
        const dot = document.getElementById('adminNotifDot');
        const unreadCount = unreadIds.size;
        const sideBadge = document.getElementById('sidebarNotifCount');
        if (sideBadge) sideBadge.innerText = String(unreadCount);
        appState.cachedAdminLogs = res.logs;
        if (typeof renderNotifikasiFeed === 'function') renderNotifikasiFeed(res.logs, 'ALL');
        if (dot) {
          dot.style.display = unreadCount > 0 ? 'block' : 'none';
        }
        updateMarkReadButtonUI(unreadIds.size > 0);
      })
      .withFailureHandler(() => {})
      .getActivityLogs(appState.adminToken, 'ALL', 25);
  }

  function toggleAdminNotifPopover(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const pop = document.getElementById('adminNotifPopover');
    if (!pop) return;
    const willOpen = pop.style.display !== 'block';
    pop.style.display = willOpen ? 'block' : 'none';
    if (willOpen) {
      pollAdminNotifications();
    }
  }

  function markAdminNotifsRead() {
    const dot = document.getElementById('adminNotifDot');
    if (dot) dot.style.display = 'none';
    if (adminNotifLatestLogs.length > 0 && adminNotifLatestLogs[0].logId) {
      try { localStorage.setItem('pubg_admin_last_seen_log', adminNotifLatestLogs[0].logId); } catch (e) {}
    }
    renderAdminNotifList(adminNotifLatestLogs, new Set());
    updateMarkReadButtonUI(false);
  }

  function openAllActivityLogsFromNotif() {
    const pop = document.getElementById('adminNotifPopover');
    if (pop) pop.style.display = 'none';
    if (typeof redirectToPage === 'function') {
      redirectToPage('admin');
    }
    setTimeout(() => {
      switchAdminSubTab('logs');
    }, 80);
  }

  function renderAdminNotifList(logs, unreadIdsSet) {
    const listEl = document.getElementById('adminNotifList');
    if (!listEl) return;
    if (!Array.isArray(logs) || logs.length === 0) {
      listEl.innerHTML = '<div style="padding:20px; text-align:center; font-size:12px; color:var(--text-muted);">Belum ada notifikasi aktivitas.</div>';
      return;
    }
    const unread = unreadIdsSet instanceof Set ? unreadIdsSet : getUnreadAdminNotifIds(logs);
    listEl.innerHTML = logs.slice(0, 15).map((l) => {
      const catCls = l.category === 'ACCESS'
        ? 'notif-cat-access'
        : l.category === 'DONATION'
        ? 'notif-cat-donation'
        : 'notif-cat-change';
      const dotColor = l.category === 'ACCESS'
        ? '#0EA5E9'
        : l.category === 'DONATION'
        ? '#10B981'
        : '#EF4444';
      const catTag = l.category === 'ACCESS' ? 'Akses' : (l.category === 'DONATION' ? 'Donasi' : 'Perubahan');
      const devPart = (l.device && l.device !== '-') ? ` • ${escapeHtml(l.device)}` : '';
      const durPart = (l.duration && l.duration !== '-') ? ` (${escapeHtml(l.duration)})` : '';
      const isUnread = l.logId && unread.has(l.logId);
      return `
        <div class="admin-notif-item ${isUnread ? 'unread' : ''}" style="padding: 9px 14px; border-bottom: 1px solid var(--border-color); display: flex; gap: 10px; align-items: flex-start;">
          <span style="width: 8px; height: 8px; border-radius: 50%; background: ${dotColor}; margin-top: 5px; flex-shrink: 0;"></span>
          <div style="min-width: 0; flex: 1;">
            <div style="display:flex; justify-content:space-between; gap:6px; align-items:center;">
              <span class="${catCls}" style="font-size: 12px; font-weight: 700;">${escapeHtml(l.action || '-')}</span>
              <span class="${catCls}" style="font-size: 10px; font-weight: 700;">${catTag}${isUnread ? ' • Baru' : ''}</span>
            </div>
            <div style="font-size: 11.5px; color: var(--text-muted); margin-top: 2px; line-height: 1.35;">
              <strong style="color: var(--text-main);">${escapeHtml(l.actor || '-')}</strong> — ${escapeHtml(l.detail || '-')}${devPart}${durPart}
            </div>
            <div style="font-size: 10.5px; color: var(--text-muted); opacity: 0.8; margin-top: 2px;">${escapeHtml(l.time || '-')}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('adminNotifWrap');
    const pop = document.getElementById('adminNotifPopover');
    if (pop && pop.style.display === 'block' && wrap && !wrap.contains(e.target)) {
      pop.style.display = 'none';
    }
  });

  function filterActivityLogs(category) {
    const cat = String(category || 'ALL').toUpperCase();
    appState.activityLogFilter = cat;
    ['ALL', 'ACCESS', 'DONATION', 'CHANGE'].forEach((c) => {
      const btn = document.getElementById('logFilter' + c);
      if (btn) btn.classList.toggle('active', c === cat);
    });
    loadActivityLogs();
  }

  function applyActivityLogClientFilter() {
    renderActivityLogsTable(appState.activityLogsCache || []);
  }

  function loadActivityLogs() {
    if (!isAdminSession()) return;
    const tbody = document.getElementById('activityLogsTableBody');
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--text-muted);">Memuat log aktivitas...</td></tr>';
    }
    if (typeof google !== 'undefined' && google.script && google.script.run && typeof google.script.run.getActivityLogs === 'function') {
      google.script.run
        .withSuccessHandler((res) => {
          if (!res || !res.success) {
            if (tbody) {
              tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:#EF4444;">${escapeHtml(res ? res.message : 'Gagal memuat log.')}</td></tr>`;
            }
            return;
          }
          const counts = res.counts || {};
          const elTot = document.getElementById('logCountTotal');
          const elAcc = document.getElementById('logCountAccess');
          const elDon = document.getElementById('logCountDonation');
          const elChg = document.getElementById('logCountChange');
          if (elTot) elTot.innerText = counts.total || 0;
          if (elAcc) elAcc.innerText = counts.access || 0;
          if (elDon) elDon.innerText = counts.donation || 0;
          if (elChg) elChg.innerText = counts.change || 0;
          appState.activityLogsCache = res.logs || [];
          renderActivityLogsTable(appState.activityLogsCache);
        })
        .withFailureHandler((err) => {
          if (tbody) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:#EF4444;">Error: ${escapeHtml(err ? err.toString() : 'Gagal memuat log')}</td></tr>`;
          }
        })
        .getActivityLogs(appState.adminToken, appState.activityLogFilter || 'ALL', 0);
    }
  }

  function getFilteredActivityLogs() {
    const logs = appState.activityLogsCache || [];
    const searchEl = document.getElementById('activityLogSearchInput');
    const q = searchEl ? searchEl.value.trim().toLowerCase() : '';
    return (Array.isArray(logs) ? logs : []).filter((l) => {
      if (!q) return true;
      return (
        String(l.actor || '').toLowerCase().includes(q) ||
        String(l.action || '').toLowerCase().includes(q) ||
        String(l.detail || '').toLowerCase().includes(q) ||
        String(l.device || '').toLowerCase().includes(q) ||
        String(l.ip || '').toLowerCase().includes(q) ||
        String(l.time || '').toLowerCase().includes(q)
      );
    });
  }

  function sanitizeSpreadsheetCell(val) {
    const s = String(val === undefined || val === null ? '-' : val);
    return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  }

  function downloadActivityLogs(format) {
    if (!isAdminSession()) {
      showToast('Hanya Admin yang dapat mengunduh log.', false);
      return;
    }
    const list = getFilteredActivityLogs();
    if (!list.length) {
      showToast('Tidak ada data log untuk diunduh.', false);
      return;
    }

    const catMap = { ACCESS: 'Akses Web', DONATION: 'Donasi', CHANGE: 'Perubahan' };
    const headers = ['Waktu (WIB)', 'Kategori', 'Aktor', 'Aksi', 'Detail', 'Perangkat', 'IP Address', 'Durasi', 'Sumber'];
    const rows = list.map((l) => [
      sanitizeSpreadsheetCell(l.time || '-'),
      sanitizeSpreadsheetCell(catMap[l.category] || l.category || '-'),
      sanitizeSpreadsheetCell(l.actor || '-'),
      sanitizeSpreadsheetCell(l.action || '-'),
      sanitizeSpreadsheetCell(l.detail || '-'),
      sanitizeSpreadsheetCell(l.device || '-'),
      sanitizeSpreadsheetCell(l.ip || '-'),
      sanitizeSpreadsheetCell(l.duration || '-'),
      sanitizeSpreadsheetCell(l.source || '-'),
    ]);

    const filterTag = String(appState.activityLogFilter || 'ALL').toLowerCase();
    const dateStamp = new Date().toISOString().slice(0, 10);
    const baseName = `Log_Aktivitas_${filterTag}_${dateStamp}`;

    if (format === 'xlsx' && typeof XLSX !== 'undefined') {
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws['!cols'] = [
        { wch: 20 }, { wch: 13 }, { wch: 18 }, { wch: 26 },
        { wch: 44 }, { wch: 26 }, { wch: 16 }, { wch: 12 }, { wch: 36 },
      ];
      XLSX.utils.book_append_sheet(wb, ws, 'ActivityLogs');
      XLSX.writeFile(wb, `${baseName}.xlsx`);
      showToast(`Berhasil mengunduh ${list.length} baris log (${baseName}.xlsx).`, true);
      return;
    }

    const csvEscape = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const csvLines = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))];
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Berhasil mengunduh ${list.length} baris log (${baseName}.csv).`, true);
  }

  function renderActivityLogsTable(logs) {
    const tbody = document.getElementById('activityLogsTableBody');
    if (!tbody) return;
    const list = getFilteredActivityLogs();

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:22px; color:var(--text-muted);">Belum ada catatan aktivitas yang cocok.</td></tr>';
      return;
    }

    const typeMeta = (cat) => {
      if (cat === 'ACCESS') {
        return {
          label: 'Akses Web',
          bg: 'rgba(56,189,248,0.14)',
          color: '#38BDF8',
          icon: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>',
        };
      }
      if (cat === 'DONATION') {
        return {
          label: 'Donasi',
          bg: 'rgba(34,197,94,0.14)',
          color: '#D4D4D4',
          icon: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>',
        };
      }
      return {
        label: 'Perubahan',
        bg: 'rgba(245,158,11,0.14)',
        color: '#F59E0B',
        icon: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>',
      };
    };

    const avatarBg = (name) => {
      const colors = ['#DAF1DE', '#8EB69B', '#235347', '#163832', '#A3A3A3', '#525252'];
      const code = String(name || 'T').charCodeAt(0) || 0;
      return colors[code % colors.length];
    };

    tbody.innerHTML = list.map((l) => {
      const tm = typeMeta(l.category);
      const actorName = String(l.actor || 'Tamu');
      const initial = escapeHtml(actorName.charAt(0).toUpperCase());
      const devText = escapeHtml(l.device && l.device !== '-' ? l.device : 'Web');
      const ipText = escapeHtml(l.ip && l.ip !== '-' ? l.ip : '-');
      const hasDur = l.duration && l.duration !== '-' && l.duration !== "'-";
      const durBadge = hasDur
        ? `<span style="display:inline-block; padding:3px 9px; border-radius:999px; font-size:11px; font-weight:700; background:${l.duration === 'Aktif' ? 'rgba(34,197,94,0.14)' : 'rgba(148,163,184,0.14)'}; color:${l.duration === 'Aktif' ? '#D4D4D4' : 'var(--text-main)'};">${escapeHtml(l.duration)}</span>`
        : '<span style="color:var(--text-muted); font-size:12px;">—</span>';
      return `
        <tr>
          <td style="white-space:nowrap;">
            <div style="display:inline-flex; align-items:center; gap:8px;">
              <span style="width:26px; height:26px; border-radius:50%; background:${tm.bg}; color:${tm.color}; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">${tm.icon}</span>
              <span style="font-size:12px; font-weight:700; color:var(--text-main);">${tm.label}</span>
            </div>
          </td>
          <td>
            <div style="font-size:12.5px; font-weight:700; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(l.action || '-')}">${escapeHtml(l.action || '-')}</div>
            <div style="font-size:11.5px; color:var(--text-muted); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(l.detail || '-')}">${escapeHtml(l.detail || '-')}</div>
          </td>
          <td>
            <div style="font-size:12px; font-weight:600; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${devText}">${devText}</div>
            <div style="font-size:11px; color:var(--text-muted); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="IP: ${ipText}">IP: ${ipText}</div>
          </td>
          <td style="white-space:nowrap;">${durBadge}</td>
          <td style="white-space:nowrap;">
            <div style="display:inline-flex; align-items:center; gap:7px;">
              <span style="width:22px; height:22px; border-radius:50%; background:${avatarBg(actorName)}; color:#FFFFFF; font-size:10.5px; font-weight:800; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">${initial}</span>
              <span style="font-size:12px; font-weight:600; color:var(--text-main); overflow:hidden; text-overflow:ellipsis;">${escapeHtml(actorName)}</span>
            </div>
          </td>
          <td style="white-space:nowrap; text-align:right; font-size:11.5px; color:var(--text-muted);">${escapeHtml(l.time || '-')}</td>
        </tr>
      `;
    }).join('');
  }

  function handleAdminPanelToggle() {
    if (isAdminSession()) {
      selectAccessMode('guest');
    } else {
      openWelcomeGate();
    }
  }

  // ========================================================================
  // 1B. FILTER GLOBAL PERTANDINGAN (SATU SETTINGAN UNTUK SEMUA DASHBOARD)
  // ========================================================================
  function normalizeGlobalDateYmd(dateStr) {
    if (!dateStr) return '';
    const s = String(dateStr).trim();
    const ymdMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (ymdMatch) {
      return `${ymdMatch[1]}-${ymdMatch[2].padStart(2, '0')}-${ymdMatch[3].padStart(2, '0')}`;
    }
    const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmyMatch) {
      return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
    }
    return '';
  }

  function isMatchInGlobalFilter(dateStr, globalMode, globalValue) {
    const mode = globalMode || (appState.globalFilter && appState.globalFilter.mode) || 'all';
    const val = (globalValue !== undefined ? globalValue : (appState.globalFilter && appState.globalFilter.value)) || '';
    if (mode === 'all' || !val) return true;
    const ymd = normalizeGlobalDateYmd(dateStr);
    if (!ymd) return false;
    if (mode === 'date') return ymd === val;
    if (mode === 'month') return ymd.slice(0, 7) === val;
    if (mode === 'year') return ymd.slice(0, 4) === String(val).trim();
    return true;
  }

  let pendingGlobalMode = 'all';

  function initGlobalFilterState() {
    const currentYm = getLocalTodayYmd().slice(0, 7);
    if (!appState.globalFilter || !['all', 'date', 'month', 'year'].includes(appState.globalFilter.mode)) {
      appState.globalFilter = { mode: 'month', value: currentYm };
    }
    if (appState.globalFilter.mode === 'month' && !appState.globalFilter.value) {
      appState.globalFilter.value = currentYm;
    }
    pendingGlobalMode = appState.globalFilter.mode;
    syncGlobalFilterInputs();
    updateGlobalFilterLabel();
  }

  function syncGlobalFilterInputs() {
    const mode = pendingGlobalMode || 'all';
    document.querySelectorAll('#globalFilterPopover .gf-mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-gf-mode') === mode);
    });
    const dateWrap = document.getElementById('gfInputDateWrap');
    const monthWrap = document.getElementById('gfInputMonthWrap');
    const yearWrap = document.getElementById('gfInputYearWrap');
    if (dateWrap) dateWrap.style.display = mode === 'date' ? 'block' : 'none';
    if (monthWrap) monthWrap.style.display = mode === 'month' ? 'block' : 'none';
    if (yearWrap) yearWrap.style.display = mode === 'year' ? 'block' : 'none';

    const curVal = (appState.globalFilter && appState.globalFilter.value) || '';
    const dIn = document.getElementById('gfDateInput');
    const mIn = document.getElementById('gfMonthInput');
    const yIn = document.getElementById('gfYearInput');
    if (dIn && mode === 'date' && curVal && !dIn.value) dIn.value = curVal;
    if (mIn && mode === 'month' && curVal && !mIn.value) mIn.value = curVal;
    if (yIn && mode === 'year' && curVal) yIn.value = curVal;
  }

  function toggleGlobalFilterPopover() {
    const pop = document.getElementById('globalFilterPopover');
    if (!pop) return;
    const willOpen = !pop.classList.contains('open');
    if (willOpen) {
      pendingGlobalMode = (appState.globalFilter && appState.globalFilter.mode) || 'all';
      const val = (appState.globalFilter && appState.globalFilter.value) || '';
      const dIn = document.getElementById('gfDateInput');
      const mIn = document.getElementById('gfMonthInput');
      const yIn = document.getElementById('gfYearInput');
      if (dIn && pendingGlobalMode === 'date') dIn.value = val;
      if (mIn && pendingGlobalMode === 'month') mIn.value = val;
      if (yIn && pendingGlobalMode === 'year' && val) yIn.value = val;
      syncGlobalFilterInputs();
    }
    pop.classList.toggle('open', willOpen);
  }

  function selectGlobalFilterMode(mode) {
    pendingGlobalMode = ['all', 'date', 'month', 'year'].includes(mode) ? mode : 'all';
    const dIn = document.getElementById('gfDateInput');
    const mIn = document.getElementById('gfMonthInput');
    const yIn = document.getElementById('gfYearInput');
    const todayIso = getLocalTodayYmd();
    if (pendingGlobalMode === 'date' && dIn && !dIn.value) {
      const latestMatch = appState.data && appState.data.matches && appState.data.matches[0] ? normalizeGlobalDateYmd(appState.data.matches[0].date) : '';
      dIn.value = latestMatch || todayIso;
    } else if (pendingGlobalMode === 'month' && mIn && !mIn.value) {
      const latestMatch = appState.data && appState.data.matches && appState.data.matches[0] ? normalizeGlobalDateYmd(appState.data.matches[0].date) : '';
      mIn.value = latestMatch ? latestMatch.slice(0, 7) : todayIso.slice(0, 7);
    } else if (pendingGlobalMode === 'year' && yIn && !yIn.value) {
      yIn.value = String(new Date().getFullYear());
    }
    syncGlobalFilterInputs();
  }

  function applyGlobalMatchFilter() {
    let val = '';
    if (pendingGlobalMode === 'date') {
      val = (document.getElementById('gfDateInput')?.value || '').trim();
      if (!val) {
        showToast('Silakan pilih tanggal pertandingan terlebih dahulu.', false);
        return;
      }
    } else if (pendingGlobalMode === 'month') {
      val = (document.getElementById('gfMonthInput')?.value || '').trim();
      if (!val) {
        showToast('Silakan pilih bulan & tahun terlebih dahulu.', false);
        return;
      }
    } else if (pendingGlobalMode === 'year') {
      val = (document.getElementById('gfYearInput')?.value || '').trim();
      if (!/^\d{4}$/.test(val)) {
        showToast('Masukkan tahun 4 digit yang valid (contoh: 2026).', false);
        return;
      }
    }

    appState.globalFilter = { mode: pendingGlobalMode, value: val };
    try { localStorage.setItem('pubg_global_filter', JSON.stringify(appState.globalFilter)); } catch (e) {}

    const pop = document.getElementById('globalFilterPopover');
    if (pop) pop.classList.remove('open');

    updateGlobalFilterLabel();
    loadDashboardData();
  }

  function resetGlobalMatchFilter() {
    pendingGlobalMode = 'all';
    appState.globalFilter = { mode: 'all', value: '' };
    try { localStorage.setItem('pubg_global_filter', JSON.stringify(appState.globalFilter)); } catch (e) {}
    syncGlobalFilterInputs();
    updateGlobalFilterLabel();
    const pop = document.getElementById('globalFilterPopover');
    if (pop) pop.classList.remove('open');
    loadDashboardData();
  }

  function formatGlobalFilterReadableText(gf) {
    if (!gf || gf.mode === 'all' || !gf.value) return 'Seluruh Match';
    if (gf.mode === 'date') return 'Tgl ' + gf.value;
    if (gf.mode === 'month') {
      const parts = gf.value.split('-');
      const monthsId = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const mIdx = parseInt(parts[1], 10) - 1;
      return (monthsId[mIdx] || parts[1]) + ' ' + parts[0];
    }
    if (gf.mode === 'year') return 'Tahun ' + gf.value;
    return 'Seluruh Match';
  }

  function updateGlobalFilterLabel() {
    const lbl = document.getElementById('globalFilterLabel');
    const btn = document.getElementById('btnGlobalMatchFilter');
    const gf = appState.globalFilter || { mode: 'all', value: '' };
    const text = formatGlobalFilterReadableText(gf);
    if (lbl) lbl.innerText = 'Global: ' + text;
    if (btn) btn.classList.toggle('is-filtered', gf.mode !== 'all' && !!gf.value);
  }

  // ========================================================================
  // 1C. ENGINE PALET WARNA EKSPOR (LIGHT / DARK / AMOLED)
  // ========================================================================
  const EXPORT_THEMES = {
    light: {
      canvasBg: '#F8FAFC',
      cardBg: '#FFFFFF',
      cardText: '#0F172A',
      subText: '#367BAA',
      mutedText: '#64748B',
      border: '#E2E8F0',
      thBg: '#F1F5F9',
      thText: '#334155',
      tdText: '#0F172A',
      tdBorder: '#E2E8F0',
      neutralBg: '#F1F5F9',
      pointBg: 'rgba(54, 123, 170, 0.12)',
      pointText: '#1D4ED8',
      wwcdColor: '#EA580C',
      pillIntiBg: '#DBEAFE',
      pillIntiText: '#0B2545',
      pillIntiBorder: '#367BAA',
      pillCadBg: '#F1F5F9',
      pillCadText: '#1E293B',
      pillCadBorder: '#94A3B8',
      badgeBg: 'rgba(54, 123, 170, 0.10)',
      badgeBorder: 'rgba(54, 123, 170, 0.28)',
      badgeText: '#102B46'
    },
    dark: {
      canvasBg: '#0E1E2E',
      cardBg: '#102B46',
      cardText: '#F4FAFF',
      subText: '#8ED8F8',
      mutedText: '#94B8D4',
      border: '#243F5A',
      thBg: '#173859',
      thText: '#8ED8F8',
      tdText: '#E0F2FE',
      tdBorder: '#1D3B57',
      neutralBg: 'rgba(36, 63, 90, 0.72)',
      pointBg: 'rgba(84, 153, 200, 0.22)',
      pointText: '#8ED8F8',
      wwcdColor: '#FDBA74',
      pillIntiBg: '#17446B',
      pillIntiText: '#FFFFFF',
      pillIntiBorder: '#A3A3A3',
      pillCadBg: '#163049',
      pillCadText: '#D8EEFF',
      pillCadBorder: '#47769E',
      badgeBg: 'rgba(84, 153, 200, 0.18)',
      badgeBorder: 'rgba(84, 153, 200, 0.42)',
      badgeText: '#B6FFFF'
    },
    amoled: {
      canvasBg: '#000000',
      cardBg: '#060E17',
      cardText: '#F4FAFF',
      subText: '#B6FFFF',
      mutedText: '#82A6C4',
      border: '#1A344D',
      thBg: '#0C1B2A',
      thText: '#B6FFFF',
      tdText: '#E2F1FF',
      tdBorder: '#132638',
      neutralBg: 'rgba(22, 43, 66, 0.75)',
      pointBg: 'rgba(182, 255, 255, 0.14)',
      pointText: '#B6FFFF',
      wwcdColor: '#FDBA74',
      pillIntiBg: '#0F2E4A',
      pillIntiText: '#FFFFFF',
      pillIntiBorder: '#8ED8F8',
      pillCadBg: '#0F1F30',
      pillCadText: '#CBE9FE',
      pillCadBorder: '#355F82',
      badgeBg: 'rgba(182, 255, 255, 0.10)',
      badgeBorder: 'rgba(142, 216, 248, 0.35)',
      badgeText: '#B6FFFF'
    }
  };

  function openExportThemeModal(actionKey, label) {
    appState.pendingExportAction = actionKey;
    const lbl = document.getElementById('exportThemeTargetLabel');
    if (lbl) lbl.innerText = label || 'Ekspor';
    const modal = document.getElementById('exportThemeModal');
    if (modal) {
      modal.classList.remove('closing');
      modal.classList.add('active');
    }
  }

  function executeThemedExport(themeKey) {
    const validTheme = EXPORT_THEMES[themeKey] ? themeKey : 'dark';
    const actionKey = appState.pendingExportAction;
    appState.pendingExportAction = null;
    closeModal('exportThemeModal');

    const handlers = {
      officialPNG: () => exportOfficialPNG(validTheme),
      officialPDF: () => exportOfficialPDF(validTheme),
      calendarPNG: () => exportCalendarMatrixPNG(validTheme),
      calendarPDF: () => exportCalendarMatrixPDF(validTheme),
      playerCompPNG: () => exportPlayerComparisonPNG(validTheme),
      playerCompPDF: () => exportPlayerComparisonPDF(validTheme),
      teamsRosterPNG: () => exportTeamsRosterPNG(validTheme)
    };
    if (actionKey && handlers[actionKey]) {
      setTimeout(() => handlers[actionKey](), 120);
    }
  }

  async function captureElementWithExportTheme(target, html2canvasOptions, exportTheme) {
    const palette = EXPORT_THEMES[exportTheme] || EXPORT_THEMES.light;
    const opts = Object.assign({}, html2canvasOptions, {
      backgroundColor: palette.canvasBg,
      onclone: (clonedDoc) => {
        clonedDoc.documentElement.setAttribute('data-theme', exportTheme);
        if (clonedDoc.body) {
          clonedDoc.body.style.background = palette.canvasBg;
        }
        const styleEl = clonedDoc.createElement('style');
        styleEl.textContent = '* { transition: none !important; animation: none !important; }';
        clonedDoc.head.appendChild(styleEl);

        if (typeof html2canvasOptions.onclone === 'function') {
          html2canvasOptions.onclone(clonedDoc, palette);
        }
      }
    });
    return html2canvas(target, opts);
  }

  // ========================================================================
  // 2. NAVIGASI SIDEBAR & EFEK TRANSISI HALUS (PERMINTAAN #2)
  // ========================================================================
      // ========================================================================
  // SISTEM REDIRECT & EFEK TRANSISI ANTAR HALAMAN (PERMINTAAN USER)
  // ========================================================================
  function redirectToPage(pageId, pushHistory) {
    if (pushHistory === undefined) pushHistory = true;
    if (!pageId) pageId = 'dashboard';

    // Normalisasi alias halaman
    if (pageId === 'settings') pageId = 'admin';

    const validPages = ['dashboard', 'notifikasi', 'calendar', 'leaderboard', 'myteam', 'matches', 'teams', 'contact', 'admin', 'donate'];
    if (!validPages.includes(pageId)) pageId = 'dashboard';

    // Proteksi Route Mode Viewer/Tamu: hanya izinkan 5 menu publik
    if (!isAdminSession() && !VIEWER_ALLOWED_PAGES.includes(pageId)) {
      if (appState.accessMode === 'guest') {
        showToast('Menu tersebut hanya tersedia untuk Admin.', false);
      }
      pageId = 'dashboard';
      pushHistory = true;
    }

    // Jika sudah di halaman yang sama dan sedang tidak transisi, cukup scroll ke atas
    if (appState.activeTab === pageId && !appState.isNavigating) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const mc = document.querySelector('.main-content');
      if (mc) mc.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Jalankan efek transisi visual antar halaman
    executePageTransition(pageId);

    // Perbarui URL Hash untuk fungsi redirect browser & history Back/Forward
    if (pushHistory) {
      try {
        if (window.location.hash !== '#' + pageId) {
          history.pushState({ page: pageId }, '', '#' + pageId);
        }
      } catch (err) {
        try { window.location.hash = pageId; } catch (e) {}
      }
    }
  }

  function executePageTransition(targetPageId) {
    const currentTab = appState.activeTab || 'dashboard';
    const currentView = document.getElementById(`view-${currentTab}`);
    const targetView = document.getElementById(`view-${targetPageId}`);

    if (!targetView) return;

    appState.isNavigating = true;
    appState.activeTab = targetPageId;

    // 1. Perbarui status aktif menu sidebar secara seketika
    document.querySelectorAll('.sidebar .nav-item').forEach(item => {
      item.classList.toggle('active', item.id === `nav-${targetPageId}`);
    });

    // 2. Perbarui teks breadcrumb
    const tabNames = {
      'dashboard': 'Dashboard',
      'notifikasi': 'Notifikasi',
      'calendar': 'Matrix Kalender',
      'leaderboard': 'Klasemen Tim',
      'matches': 'Riwayat Ronde',
      'myteam': 'My Team',
      'teams': 'Database & Roster',
      'admin': 'Pengaturan Admin',
      'settings': 'Pengaturan Admin',
      'contact': 'Contact Us',
      'donate': 'Donasi Kopi'
    };
    const bc = document.getElementById('breadcrumbCurrentPage');
    if (bc && tabNames[targetPageId]) {
      bc.innerText = tabNames[targetPageId];
    }

    // 3. Tutup drawer menu mobile jika sedang terbuka
    const sidebar = document.getElementById('sidebarElement');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.add('hidden');

    // 4. Eksekusi transisi seketika & mulus (Bebas Lag & Tanpa Fake Loading)
    document.querySelectorAll('.tab-view-container').forEach(v => {
      if (v !== targetView) {
        v.style.display = 'none';
        v.classList.add('hidden');
        v.classList.remove('page-transition-exit', 'page-transition-enter', 'page-active-fade');
      }
    });

    targetView.classList.remove('hidden', 'page-transition-enter');
    targetView.style.display = 'flex';
    targetView.classList.add('page-transition-enter');

    // Reset scroll ke puncak halaman
    window.scrollTo({ top: 0, behavior: 'instant' });
    const mc = document.querySelector('.main-content');
    if (mc) mc.scrollTop = 0;

    setTimeout(() => {
      targetView.classList.remove('page-transition-enter');
      appState.isNavigating = false;
      if (targetPageId === 'teams' && appState.data && typeof renderTeamsAndRosters === 'function') {
        renderTeamsAndRosters(appState.data.teams || [], appState.data.leaderboard || []);
      }
    }, 180);
  }

  
  // ========================================================================
  // FITUR: EKSPOR PNG DATABASE & ROSTER TIM (FULL TANPA TERPOTONG)
  // ========================================================================
  async function exportTeamsRosterPNG(exportTheme) {
    if (!exportTheme) {
      openExportThemeModal('teamsRosterPNG', 'Database & Roster (PNG)');
      return;
    }
    const table = document.getElementById('teamsTable');
    if (!table) {
      showToast('Tabel Database & Roster tidak ditemukan!', false);
      return;
    }
    if (typeof html2canvas === 'undefined') {
      showToast('Library html2canvas belum dimuat!', false);
      return;
    }

    const palette = EXPORT_THEMES[exportTheme] || EXPORT_THEMES.dark;
    showToast(`Sedang merender Database & Roster (${exportTheme.toUpperCase()}) ke PNG...`, true);

    // Buat template ekspor mandiri yang bebas dari scroll & overflow
    const exportCard = document.createElement('div');
    exportCard.style.position = 'fixed';
    exportCard.style.left = '-9999px';
    exportCard.style.top = '0';
    exportCard.style.width = '1200px';
    exportCard.style.maxWidth = '1200px';
    exportCard.style.background = palette.cardBg;
    exportCard.style.color = palette.cardText;
    exportCard.style.border = `1px solid ${palette.border}`;
    exportCard.style.padding = '32px 36px 36px 36px';
    exportCard.style.borderRadius = '16px';
    exportCard.style.fontFamily = "'-apple-system, BlinkMacSystemFont, SF Pro Text', -apple-system, sans-serif";
    exportCard.style.boxSizing = 'border-box';
    exportCard.style.zIndex = '999999';

    // Header Resmi Turnamen
    const title = (appState.data && appState.data.settings && appState.data.settings.title)
      ? appState.data.settings.title
      : (document.getElementById('displayHeaderTitle')?.innerText || 'PUBG Mobile Tournament 2026');
    const sub = (appState.data && appState.data.settings && appState.data.settings.subHeader)
      ? appState.data.settings.subHeader
      : 'Official Tournament Database & Team Roster';
    const nowStr = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    const totalTeams = cachedTeamsData.length || 8;
    const scopeLabel = formatGlobalFilterReadableText(appState.globalFilter);

    const brandLogoBase64 = document.getElementById('wallpaperLogoImg') ? document.getElementById('wallpaperLogoImg').src : '';
    const headerLogoWrapStyle = exportTheme === 'light'
      ? 'display:inline-flex; align-items:center; justify-content:center; width:56px; height:56px; border-radius:12px; background:#102B46; border:1px solid #367BAA; padding:6px; box-sizing:border-box; flex-shrink:0;'
      : 'display:inline-flex; align-items:center; justify-content:center; width:52px; height:52px; flex-shrink:0;';

    exportCard.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid ${palette.border}; padding-bottom: 20px; margin-bottom: 24px;">
        <div style="display: flex; align-items: center; gap: 16px;">
          ${brandLogoBase64 ? `<div style="${headerLogoWrapStyle}"><img src="${brandLogoBase64}" style="width: 100%; height: 100%; object-fit: contain;" alt="Logo"></div>` : ''}
          <div>
            <div style="font-size: 20px; font-weight: 800; color: ${palette.cardText}; letter-spacing: -0.3px; line-height: 1.2;">${title}</div>
            <div style="font-size: 13px; font-weight: 700; color: ${palette.subText}; margin-top: 3px;">DATABASE & ROSTER RESMI TIM PESERTA • ${scopeLabel}</div>
            <div style="font-size: 11px; color: ${palette.mutedText}; margin-top: 2px;">${sub}</div>
          </div>
        </div>
        <div style="text-align: right;">
          <div style="display: inline-block; background: ${palette.badgeBg}; border: 1px solid ${palette.badgeBorder}; padding: 5px 12px; border-radius: 8px; font-size: 12px; font-weight: 700; color: ${palette.badgeText};">
            Total ${totalTeams} Tim Terdaftar
          </div>
          <div style="font-size: 10.5px; color: ${palette.mutedText}; margin-top: 4px;">Diekspor (${exportTheme.toUpperCase()}): ${nowStr}</div>
        </div>
      </div>
      <div id="exportTableContainer" style="position:relative; z-index:1; width: 100%; overflow: visible;"></div>
      <div style="position:relative; z-index:1; margin-top: 20px; display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: ${palette.mutedText}; border-top: 1px solid ${palette.border}; padding-top: 12px;">
        <span>VINNART x JBR Squad • Official Esports Data Engine</span>
        <span>Dokumen Sah & Terverifikasi Sistem</span>
      </div>
    `;

    document.body.appendChild(exportCard);

    // Klon tabel asli ke container ekspor & bersihkan kolom aksi
    const clone = table.cloneNode(true);
    clone.style.width = '100%';
    clone.style.borderCollapse = 'collapse';
    clone.style.color = palette.tdText;

    // Bersihkan kolom 'Aksi' (kolom ke-8) dari header & setiap baris
    const headerRow = clone.querySelector('thead tr');
    if (headerRow && headerRow.children.length >= 8) {
      headerRow.children[7].remove();
    }
    clone.querySelectorAll('tbody tr').forEach(tr => {
      if (tr.children.length >= 8) {
        tr.children[7].remove();
      }
      tr.style.borderColor = palette.tdBorder;
    });

    // Sesuaikan styling baris dengan palet warna ekspor terpilih
    clone.querySelectorAll('th').forEach(th => {
      th.style.background = palette.thBg;
      th.style.color = palette.thText;
      th.style.borderColor = palette.border;
      th.style.padding = '10px 8px';
      th.style.fontSize = '12px';
      th.style.fontWeight = '700';
    });
    clone.querySelectorAll('td').forEach(td => {
      td.style.borderColor = palette.tdBorder;
      td.style.padding = '12px 8px';
      td.style.fontSize = '12px';
      td.style.color = palette.tdText;
    });
    clone.querySelectorAll('td div').forEach(d => {
      d.style.color = palette.cardText;
    });
    clone.querySelectorAll('.point-capsule').forEach(c => {
      c.style.background = palette.pointBg;
      c.style.color = palette.pointText;
      c.style.border = `1px solid ${palette.badgeBorder}`;
    });
    clone.querySelectorAll('.roster-pills-wrap').forEach(w => {
      w.style.gap = '7px';
      w.style.flexWrap = 'wrap';
    });
    clone.querySelectorAll('.roster-pill.inti').forEach(p => {
      p.style.background = palette.pillIntiBg;
      p.style.color = palette.pillIntiText;
      p.style.border = `1.5px solid ${palette.pillIntiBorder}`;
      p.style.fontSize = '13.5px';
      p.style.fontWeight = '800';
      p.style.padding = '6px 12px';
      p.style.borderRadius = '7px';
      p.style.letterSpacing = '0.015em';
      p.style.boxShadow = exportTheme === 'light'
        ? '0 1px 3px rgba(16, 43, 70, 0.10)'
        : '0 1px 4px rgba(0, 0, 0, 0.35)';
    });
    clone.querySelectorAll('.roster-pill.cadangan').forEach(p => {
      p.style.background = palette.pillCadBg;
      p.style.color = palette.pillCadText;
      p.style.border = `1.5px solid ${palette.pillCadBorder}`;
      p.style.fontSize = '13px';
      p.style.fontWeight = '700';
      p.style.padding = '5.5px 11px';
      p.style.borderRadius = '7px';
    });

    exportCard.querySelector('#exportTableContainer').appendChild(clone);

    // Tunggu render DOM selesai
    await new Promise(r => setTimeout(r, 150));

    try {
      const canvas = await html2canvas(exportCard, {
        scale: 2,
        useCORS: true,
        backgroundColor: palette.canvasBg,
        logging: false,
        windowWidth: 1200
      });

      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const link = document.createElement('a');
      link.download = `pubg_database_roster_${exportTheme}_${dateStr}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();

      showToast(`Database & Roster (${exportTheme.toUpperCase()}) berhasil diekspor ke PNG!`, true);
    } catch (err) {
      console.error('Error exportTeamsRosterPNG:', err);
      showToast('Gagal ekspor PNG: ' + err.message, false);
    } finally {
      exportCard.remove();
    }
  }

  // ========================================================================
  // FITUR: SISTEM PENGURANGAN POINT (INPUT PELANGGARAN)
  // ========================================================================
  function openAddPenaltyModal() {
    if (appState.accessMode !== 'admin') {
      showToast('Silakan login sebagai Admin terlebih dahulu untuk input pelanggaran.', false);
      openWelcomeGate();
      return;
    }

    const selectTeam = document.getElementById('penaltyTeamSelect');
    const selectMatch = document.getElementById('penaltyMatchSelect');
    const customMatch = document.getElementById('penaltyMatchCustom');
    const ptsInput = document.getElementById('penaltyPointsInput');

    if (selectTeam) {
      selectTeam.innerHTML = '';
      const list = (appState.data && appState.data.teams && appState.data.teams.length > 0)
        ? appState.data.teams.filter(t => !isAdditionalTeam(t.teamName)).map(t => t.teamName)
        : (appState.allTeamsList && appState.allTeamsList.length > 0
          ? appState.allTeamsList
          : ['Bigetron RA', 'Alter Ego', 'RRQ Ryu', 'Morph Team', 'EVOS Reborn', 'JBR']);

      list.forEach(tName => {
        const opt = document.createElement('option');
        opt.value = tName;
        opt.innerText = tName;
        selectTeam.appendChild(opt);
      });
    }

    if (selectMatch) {
      selectMatch.innerHTML = '';
      const maxMatch = Math.max(
        (appState.data && Number(appState.data.maxMatchKe)) || 0,
        (appState.data && appState.data.matches && appState.data.matches.length > 0)
          ? Math.max(...appState.data.matches.map(m => Number(m.matchKe) || 1))
          : 10
      );
      for (let i = 1; i <= Math.max(maxMatch, 10); i++) {
        const opt = document.createElement('option');
        opt.value = i;
        opt.innerText = 'Match ke-' + i;
        selectMatch.appendChild(opt);
      }
      selectMatch.value = 1;
    }
    if (customMatch) customMatch.value = 1;

    setPenaltyQuick(5);
    openModal('addPenaltyModal');
  }

  function syncPenaltyMatchInput(val) {
    const custom = document.getElementById('penaltyMatchCustom');
    if (custom) custom.value = val;
  }

  function syncPenaltyMatchCustom(val) {
    const sel = document.getElementById('penaltyMatchSelect');
    if (sel) sel.value = val;
  }

  function setPenaltyQuick(pts) {
    const input = document.getElementById('penaltyPointsInput');
    if (input) {
      input.value = pts;
      updatePenaltyDisplay(pts);
    }
    document.querySelectorAll('#penaltyMultipliers .btn-penalty-chip').forEach(btn => {
      btn.classList.toggle('active', btn.innerText.includes('-' + pts));
    });
  }

  function updatePenaltyDisplay(val) {
    const badge = document.getElementById('penaltySummaryBadge');
    const num = Math.abs(Number(val) || 0);
    if (badge) {
      badge.innerText = '-' + num + ' Poin';
    }
    document.querySelectorAll('#penaltyMultipliers .btn-penalty-chip').forEach(btn => {
      btn.classList.toggle('active', btn.innerText.includes('-' + num));
    });
  }

  function setPenaltyReason(reason) {
    const input = document.getElementById('penaltyReasonInput');
    if (input) input.value = reason;
  }

  function handlePenaltySubmit(e) {
    e.preventDefault();
    const teamSelect = document.getElementById('penaltyTeamSelect');
    const customMatch = document.getElementById('penaltyMatchCustom');
    const ptsInput = document.getElementById('penaltyPointsInput');
    const reasonInput = document.getElementById('penaltyReasonInput');
    const btn = document.getElementById('btnSavePenalty');

    const teamName = teamSelect ? teamSelect.value : '';
    const matchKe = Number(customMatch ? customMatch.value : 1) || 1;
    const penaltyPoints = Math.abs(Number(ptsInput ? ptsInput.value : 5)) || 5;
    const reason = reasonInput ? (reasonInput.value || 'Pelanggaran Turnamen') : 'Pelanggaran Turnamen';

    if (!teamName) {
      showToast('Pilih tim yang melakukan pelanggaran!', false);
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerText = 'Menyimpan...';
    }

    const payload = {
      teamName: teamName,
      matchKe: matchKe,
      points: penaltyPoints,
      reason: reason,
      date: getLocalTodayYmd(),
      recordedBy: appState.adminUser ? appState.adminUser.username : 'admin'
    };

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          if (btn) {
            btn.disabled = false;
            btn.innerText = 'Simpan Pengurangan Poin';
          }
          if (res && res.success) {
            closeModal('addPenaltyModal');
            showToast(res.message || 'Sanksi pelanggaran berhasil dicatat!', true);
            loadDashboardData();
          } else {
            showToast('Gagal: ' + (res ? res.message : 'Error server'), false);
          }
        })
        .withFailureHandler(err => {
          if (btn) {
            btn.disabled = false;
            btn.innerText = 'Simpan Pengurangan Poin';
          }
          showToast('Error koneksi server: ' + err.toString(), false);
        })
        .addPenalty(appState.adminToken, payload);
    } else {
      // Standalone Mode (Demo)
      setTimeout(() => {
        if (btn) {
          btn.disabled = false;
          btn.innerText = 'Simpan Pengurangan Poin';
        }
        const store = getDemoStore();
        store.penalties.push({
          penaltyId: 'PEN' + Date.now(),
          matchKe: matchKe,
          date: payload.date,
          teamName: teamName,
          points: penaltyPoints,
          deductedPoints: -penaltyPoints,
          reason: reason,
          recordedBy: payload.recordedBy
        });
        saveDemoStore();
        closeModal('addPenaltyModal');
        showToast(`Sanksi pelanggaran untuk tim ${teamName} pada Match ${matchKe} (-${penaltyPoints} poin) berhasil disimpan (Demo)!`, true);
        loadDashboardData();
      }, 300);
    }
  }

  // Alias kompatibilitas switchTab
  function switchTab(tabId) {
    redirectToPage(tabId);
  }

  // Handler Event Browser: HashChange & PopState (Mendukung tombol Back / Forward browser)
  window.addEventListener('hashchange', () => {
    const hash = window.location.hash.replace('#', '').trim();
    if (hash && hash !== appState.activeTab) {
      redirectToPage(hash, false);
    }
  });

  window.addEventListener('popstate', (e) => {
    const page = (e.state && e.state.page) || window.location.hash.replace('#', '') || 'dashboard';
    if (page && page !== appState.activeTab) {
      redirectToPage(page, false);
    }
  });

  function toggleSidebarMenu(forceOpen) {
    const s = document.getElementById('sidebarElement');
    const b = document.getElementById('sidebar-backdrop');
    if (!s) return;
    const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : !s.classList.contains('open');
    s.classList.toggle('open', shouldOpen);
    if (b) b.classList.toggle('hidden', !shouldOpen);
  }

  function switchLoginModalTab(mode) {
    const tabGuest = document.getElementById('tabLoginGuest');
    const tabAdmin = document.getElementById('tabLoginAdmin');
    const panelGuest = document.getElementById('loginGuestPanel');
    const panelAdmin = document.getElementById('loginAdminPanel');
    const isAdmin = mode === 'admin';
    if (tabGuest) {
      tabGuest.classList.toggle('bg-dark-surface-container-high', !isAdmin);
      tabGuest.classList.toggle('text-dark-on-surface', !isAdmin);
      tabGuest.classList.toggle('text-dark-on-surface-variant', isAdmin);
    }
    if (tabAdmin) {
      tabAdmin.classList.toggle('bg-dark-surface-container-high', isAdmin);
      tabAdmin.classList.toggle('text-dark-on-surface', isAdmin);
      tabAdmin.classList.toggle('text-dark-on-surface-variant', !isAdmin);
    }
    if (panelGuest) panelGuest.classList.toggle('hidden', isAdmin);
    if (panelAdmin) {
      panelAdmin.classList.toggle('hidden', !isAdmin);
      panelAdmin.style.display = isAdmin ? 'flex' : 'none';
    }
  }

  function filterDashboardStandings(keyword) {
    const q = (keyword || '').toLowerCase().trim();
    const tbody = document.getElementById('dashboardTableBody');
    if (!tbody) return;
    tbody.querySelectorAll('tr').forEach(tr => {
      const text = (tr.textContent || '').toLowerCase();
      tr.style.display = !q || text.includes(q) ? '' : 'none';
    });
  }

  function filterStandings(keyword) {
    const q = (keyword || '').toLowerCase().trim();
    const tbody = document.getElementById('fullLeaderboardTableBody');
    if (!tbody) return;
    tbody.querySelectorAll('tr').forEach(tr => {
      const text = (tr.textContent || '').toLowerCase();
      tr.style.display = !q || text.includes(q) ? '' : 'none';
    });
  }

  function filterRounds(keyword) {
    const q = (keyword || '').toLowerCase().trim();
    const tbody = document.getElementById('matchesHistoryTableBody');
    if (!tbody) return;
    tbody.querySelectorAll('tr').forEach(tr => {
      const text = (tr.textContent || '').toLowerCase();
      tr.style.display = !q || text.includes(q) ? '' : 'none';
    });
  }

  function filterRosterTab(mode, btn) {
    document.querySelectorAll('.roster-filter-tab').forEach(t => {
      const isAct = t === btn;
      t.classList.toggle('bg-dark-surface-container-high', isAct);
      t.classList.toggle('text-dark-on-surface', isAct);
      t.classList.toggle('text-dark-on-surface-variant', !isAct);
    });
    document.querySelectorAll('.team-roster-row').forEach(row => {
      const hasCad = row.getAttribute('data-cadangan') === '1';
      const wwcd = Number(row.getAttribute('data-wwcd') || 0);
      let show = true;
      if (mode === 'cadangan') show = hasCad;
      else if (mode === 'wwcd') show = wwcd > 0;
      row.style.display = show ? '' : 'none';
    });
  }

  function selectNominal(amount, btn) {
    const input = document.getElementById('donasi-nominal');
    if (input) input.value = amount;
    document.querySelectorAll('.nominal-btn').forEach(b => {
      const isAct = b === btn;
      b.classList.toggle('bg-dark-surface-container-high', isAct);
      b.classList.toggle('border-dark-primary', isAct);
      b.classList.toggle('text-dark-on-surface', isAct);
      b.classList.toggle('bg-dark-surface-container-low', !isAct);
      b.classList.toggle('border-dark-outline-variant', !isAct);
      b.classList.toggle('text-dark-on-surface-variant', !isAct);
    });
  }

  function submitDonationPage(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const statusEl = document.getElementById('donasi-status');
    if (statusEl) statusEl.classList.remove('hidden');
    const nominalEl = document.getElementById('donasi-nominal');
    const pesanEl = document.getElementById('donasi-pesan');
    sendClientActivityLog('DONATION_OPEN', {
      actor: (pesanEl && pesanEl.value.trim()) ? pesanEl.value.trim() : 'Tamu',
      amount: nominalEl ? nominalEl.value : '',
      deviceHint: getClientDeviceHint()
    });
    showToast('Terima kasih atas dukungannya! Silakan scan QRIS di atas.', true);
  }

  function toggleThemeCircular(e) {
    const applyFn = () => {
      const isLight = document.documentElement.classList.toggle('theme-light');
      const icon = document.getElementById('theme-toggle-icon');
      if (icon) icon.textContent = isLight ? 'dark_mode' : 'light_mode';
      try { localStorage.setItem('pubg-arena-theme', isLight ? 'light' : 'dark'); } catch (err) {}
    };
    if (!document.startViewTransition) return applyFn();
    document.documentElement.dataset.themeSwitching = '1';
    const x = e ? e.clientX : window.innerWidth - 40;
    const y = e ? e.clientY : 32;
    const vt = document.startViewTransition(applyFn);
    vt.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(150% at ${x}px ${y}px)`] },
        { duration: 650, easing: 'ease-out', pseudoElement: '::view-transition-new(root)' }
      );
    });
    vt.finished.finally(() => { delete document.documentElement.dataset.themeSwitching; });
  }

  function initDesign2Effects() {
    try {
      if (localStorage.getItem('pubg-arena-theme') === 'light') {
        document.documentElement.classList.add('theme-light');
        const icon = document.getElementById('theme-toggle-icon');
        if (icon) icon.textContent = 'dark_mode';
      }
    } catch (e) {}

    const spotlight = document.getElementById('mouse-spotlight');
    if (spotlight && !spotlight.dataset.bound) {
      spotlight.dataset.bound = '1';
      let rafId = null;
      let mx = window.innerWidth * 0.5;
      let my = window.innerHeight * 0.35;
      window.addEventListener('mousemove', (ev) => {
        mx = ev.clientX;
        my = ev.clientY;
        if (!rafId) {
          rafId = requestAnimationFrame(() => {
            spotlight.style.background = `radial-gradient(420px circle at ${mx}px ${my}px, rgba(255, 255, 255, 0.045), transparent 70%)`;
            rafId = null;
          });
        }
      }, { passive: true });
    }

    const ambient = document.getElementById('ambient-fx');
    if (ambient && !ambient.dataset.particles) {
      ambient.dataset.particles = '1';
      for (let i = 0; i < 18; i++) {
        const p = document.createElement('span');
        p.className = 'ambient-particle';
        p.style.left = ((i * 19 + 7) % 97) + '%';
        p.style.top = ((i * 23 + 11) % 95) + '%';
        p.style.animationDelay = `-${(i * 0.35).toFixed(2)}s`;
        ambient.appendChild(p);
      }
    }
  }

  // ========================================================================
  // 3. FITUR EKSPOR KHUSUS: HANYA HEADER & LIST TIM (PERMINTAAN #6)
  // ========================================================================
    function populateOfficialExportContainer(exportTheme = 'light') {
    const tpl = document.getElementById('officialExportTemplate');
    if (tpl) tpl.setAttribute('data-export-theme', exportTheme);
    const palette = EXPORT_THEMES[exportTheme] || EXPORT_THEMES.light;

    const expTitle = document.getElementById('exportOfficialTitle');
    const expSub = document.getElementById('exportOfficialSub');
    const expDate = document.getElementById('exportOfficialDateLabel');
    const expTbody = document.getElementById('exportOfficialTableBody');

    if (expTitle) expTitle.innerText = document.getElementById('displayHeaderTitle').innerText;
    if (expSub) expSub.innerText = document.getElementById('displayHeaderSub').innerText;
    if (expDate) {
      const now = new Date();
      const scopeTxt = formatGlobalFilterReadableText(appState.globalFilter);
      expDate.innerText = `Dokumen Resmi Turnamen (${scopeTxt}) • Dicetak pada: ` + now.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    }

    if (expTbody && appState.data && appState.data.leaderboard) {
      const sorted = sortLeaderboardRows(appState.data.leaderboard, appState.sortField);
      const isLight = exportTheme === 'light';

      expTbody.innerHTML = sorted.map((t, idx) => {
        const rankNum = idx + 1;
        const diff = t.rankDiff || 0;
        let trendIcon = '<svg viewBox="0 0 256 256" width="12" height="12" fill="currentColor" style="display:inline-block; vertical-align:middle;"><path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128Z"/></svg>';
        let trendColor = palette.mutedText;
        let trendBg = palette.neutralBg;
        let trendTooltip = 'Peringkat tidak berubah';
        if (diff > 0) {
          trendIcon = '▲';
          trendColor = '#16A34A';
          trendBg = 'rgba(34, 197, 94, 0.16)';
          trendTooltip = 'Naik ' + diff + ' peringkat';
        } else if (diff < 0) {
          trendIcon = '▼';
          trendColor = '#DC2626';
          trendBg = 'rgba(239, 68, 68, 0.16)';
          trendTooltip = 'Turun ' + Math.abs(diff) + ' peringkat';
        }

        const todayPts = t.todayPoints || 0;
        const ptsSign = todayPts > 0 ? '+' : '';
        
        let podiumClass = '';
        let rankBadgeClass = 'export-rank-normal';
        let rankBadgeContent = String(rankNum);
        let crownOrBadge = '';

        if (rankNum === 1) {
          podiumClass = 'export-podium-1';
          rankBadgeClass = 'export-rank-gold';
          rankBadgeContent = '#1';
          const tagBg = isLight ? '#102B46' : '#B6FFFF';
          const tagText = isLight ? '#B6FFFF' : '#000000';
          crownOrBadge = `<span style="background:${tagBg}; color:${tagText}; font-size:10px; font-weight:800; padding:2.5px 7px; border-radius:5px; margin-left:7px; letter-spacing:0.4px;">JUARA 1</span>`;
        } else if (rankNum === 2) {
          podiumClass = 'export-podium-2';
          rankBadgeClass = 'export-rank-silver';
          rankBadgeContent = '#2';
          const tagBg = '#367BAA';
          const tagText = '#FFFFFF';
          crownOrBadge = `<span style="background:${tagBg}; color:${tagText}; font-size:10px; font-weight:800; padding:2.5px 7px; border-radius:5px; margin-left:7px; letter-spacing:0.4px;">TOP 2</span>`;
        } else if (rankNum === 3) {
          podiumClass = 'export-podium-3';
          rankBadgeClass = 'export-rank-bronze';
          rankBadgeContent = '#3';
          const tagBg = isLight ? '#475569' : '#64748B';
          const tagText = '#FFFFFF';
          crownOrBadge = `<span style="background:${tagBg}; color:${tagText}; font-size:10px; font-weight:800; padding:2.5px 7px; border-radius:5px; margin-left:7px; letter-spacing:0.4px;">TOP 3</span>`;
        }

        return `
          <tr class="${podiumClass}">
            <td style="text-align: center; white-space: nowrap;">
              <div style="display: inline-flex; align-items: center; justify-content: center; gap: 5px;">
                <span class="export-rank-badge ${rankBadgeClass}">${rankBadgeContent}</span>
                <span style="display: inline-flex; align-items: center; justify-content: center; width: 17px; height: 17px; font-size: 8.5px; font-weight: 900; border-radius: 4px; background: ${trendBg}; color: ${trendColor};" title="${trendTooltip}">${trendIcon}</span>
              </div>
            </td>
            <td>
              <span style="font-size:13.5px; font-weight:800; color: ${palette.cardText};">${t.teamName}</span>
              ${crownOrBadge}
            </td>
            <td style="text-align: center; font-weight: 700; color: ${palette.tdText};">${t.matchesPlayed}</td>
            <td style="text-align: center; color: ${palette.wwcdColor}; font-weight: 800;">${t.chickenCount}</td>
            <td style="text-align: center; color: ${palette.tdText};">${t.top2Count}</td>
            <td style="text-align: center; color: ${palette.tdText};">${t.top3Count}</td>
            <td style="text-align: center;">
              <span style="display: inline-block; padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 12px; background: ${palette.pointBg}; color: ${palette.pointText};">${t.totalPoints} Poin</span>
            </td>
            <td style="text-align: center; font-weight: 800; color: ${palette.cardText};">${t.winRate}%</td>
            <td style="text-align: center;">
              <span style="display: inline-block; padding: 3px 8px; border-radius: 6px; font-weight: 800; font-size: 11.5px; background: ${todayPts > 0 ? 'rgba(34, 197, 94, 0.16)' : palette.neutralBg}; color: ${todayPts > 0 ? '#16A34A' : palette.mutedText};">${ptsSign}${todayPts} Pts</span>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  async function exportOfficialPNG(exportTheme) {
    if (!exportTheme) {
      openExportThemeModal('officialPNG', 'Klasemen Resmi (PNG)');
      return;
    }
    populateOfficialExportContainer(exportTheme);
    const target = document.getElementById('officialExportTemplate');
    if (!target) return;
    const palette = EXPORT_THEMES[exportTheme] || EXPORT_THEMES.light;

    showToast(`Sedang merender PNG klasemen (${exportTheme.toUpperCase()})...`, true);
    try {
      const canvas = await html2canvas(target, {
        scale: 2.5,
        useCORS: true,
        logging: false,
        backgroundColor: palette.canvasBg
      });

      const imageURL = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.download = `Klasemen_Resmi_PUBG_${exportTheme}_${new Date().toISOString().substring(0,10)}.png`;
      a.href = imageURL;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      showToast(`Gambar PNG klasemen (${exportTheme.toUpperCase()}) berhasil diunduh!`, true);
    } catch (e) {
      console.error(e);
      showToast('Gagal ekspor PNG: ' + e.toString(), false);
    }
  }

  async function exportOfficialPDF(exportTheme) {
    if (!exportTheme) {
      openExportThemeModal('officialPDF', 'Klasemen Resmi (PDF)');
      return;
    }
    populateOfficialExportContainer(exportTheme);
    const target = document.getElementById('officialExportTemplate');
    if (!target) return;
    const palette = EXPORT_THEMES[exportTheme] || EXPORT_THEMES.light;

    showToast(`Sedang membuat PDF klasemen (${exportTheme.toUpperCase()})...`, true);
    try {
      const canvas = await html2canvas(target, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: palette.canvasBg
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF('portrait', 'mm', 'a4');

      const pW = pdf.internal.pageSize.getWidth();
      const pH = pdf.internal.pageSize.getHeight();
      const ratio = canvas.width / canvas.height;

      let rW = pW - 24;
      let rH = rW / ratio;
      if (rH > pH - 24) {
        rH = pH - 24;
        rW = rH * ratio;
      }

      pdf.addImage(imgData, 'JPEG', (pW - rW) / 2, 12, rW, rH);
      pdf.save(`Laporan_Klasemen_PUBG_${exportTheme}_${new Date().toISOString().substring(0,10)}.pdf`);

      showToast(`Dokumen PDF klasemen (${exportTheme.toUpperCase()}) berhasil diunduh!`, true);
    } catch (e) {
      console.error(e);
      showToast('Gagal ekspor PDF: ' + e.toString(), false);
    }
  }

  function exportToCSV() {
    if (!appState.data || !appState.data.leaderboard) {
      showToast('Data belum siap diekspor.', false);
      return;
    }

    const rows = [
      ["Peringkat", "Perubahan Ranking", "Nama Tim", "Total Match", "WWCD (Juara 1)", "Runner Up (#2)", "Top 3 (#3)", "Total Poin", "Win Rate (%)", "+Poin Hari Ini"]
    ];

    const validLB = appState.data.leaderboard.filter(t => !isAdditionalTeam(t.teamName));
    validLB.forEach((t, idx) => {
      const diff = t.rankDiff || 0;
      const trendStr = diff > 0 ? `+${diff} (Naik)` : (diff < 0 ? `${diff} (Turun)` : "0 (Tetap)");
      rows.push([
        idx + 1,
        `"${trendStr}"`,
        `"${t.teamName}"`,
        t.matchesPlayed,
        t.chickenCount,
        t.top2Count,
        t.top3Count,
        t.totalPoints,
        t.winRate,
        t.todayPoints || 0
      ]);
    });

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + rows.map(e => e.join(",")).join("\n");
    const link = document.createElement("a");
    link.href = encodeURI(csvContent);
    link.download = `Klasemen_PUBG_${new Date().toISOString().substring(0,10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Klasemen CSV berhasil diunduh!', true);
  }

  // ========================================================================
  // SISTEM EKSPOR MICROSOFT EXCEL (.XLSX) TERPADU (SHEETJS + AUTO BOM FALLBACK)
  // ========================================================================
  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isAdditionalTeam(teamName) {
    if (!teamName) return false;
    const clean = String(teamName).trim().toLowerCase();
    return /^(?:\(?\s*(?:team|tim)?\s*tambahan\s*[a-z0-9]+\s*\)?)$/i.test(clean) || 
           /\b(?:team|tim)?\s*tambahan\s+[a-z0-9]+\b/i.test(clean);
  }

  function downloadExcelFile(aoaData, sheetName, fileName) {
    try {
      if (typeof XLSX !== 'undefined') {
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(aoaData);
        
        // Atur lebar kolom otomatis
        const colWidths = [];
        aoaData.forEach(row => {
          row.forEach((cell, colIdx) => {
            const len = cell !== null && cell !== undefined ? String(cell).length : 0;
            colWidths[colIdx] = Math.max(colWidths[colIdx] || 10, len + 3);
          });
        });
        ws['!cols'] = colWidths.map(w => ({ wch: Math.min(w, 42) }));
        
        XLSX.utils.book_append_sheet(wb, ws, sheetName || "Rekap");
        const finalName = fileName.endsWith('.xlsx') ? fileName : fileName + '.xlsx';
        XLSX.writeFile(wb, finalName);
        showToast(`Berhasil mengekspor "${finalName}" ke Microsoft Excel!`, true);
        return;
      }
    } catch (e) {
      console.warn("SheetJS error, menggunakan fallback Excel CSV: ", e);
    }

    // Fallback: File CSV dengan penanda UTF-8 BOM (Dapat dibuka langsung rapi berkolom di Microsoft Excel)
    let csvContent = "\uFEFF";
    aoaData.forEach(row => {
      const line = row.map(cell => {
        let val = cell === null || cell === undefined ? "" : String(cell);
        if (val.search(/("|,|\n)/g) >= 0) {
          val = '"' + val.replace(/"/g, '""') + '"';
        }
        return val;
      }).join(",");
      csvContent += line + "\r\n";
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName.replace(/\.xlsx$/i, '') + ".csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Berhasil mengekspor "${link.download}" ke Microsoft Excel!`, true);
  }

  function exportOfficialExcel() {
    if (!appState.data || !appState.data.leaderboard) {
      showToast('Data klasemen belum siap diekspor.', false);
      return;
    }
    const dateStr = new Date().toISOString().substring(0, 10);
    const validLB = appState.data.leaderboard.filter(t => !isAdditionalTeam(t.teamName));
    
    const aoa = [
      ["KLASEMEN RESMI TURNAMEN PUBG MOBILE"],
      [`Tanggal Ekspor: ${dateStr}`],
      [],
      ["Peringkat (#)", "Perubahan Ranking", "Nama Tim", "Match Dimainkan", "WWCD (3 Poin)", "Runner Up (2 Poin)", "Top 3 (1 Poin)", "Total Poin Kumulatif", "Win Rate (%)", "+Poin Hari Ini"]
    ];

    validLB.forEach((t, idx) => {
      const diff = t.rankDiff || 0;
      const trendStr = diff > 0 ? `+${diff} (Naik)` : (diff < 0 ? `${diff} (Turun)` : "0 (Tetap)");
      aoa.push([
        idx + 1,
        trendStr,
        t.teamName,
        t.matchesPlayed,
        t.chickenCount,
        t.top2Count,
        t.top3Count,
        t.totalPoints,
        t.winRate,
        t.todayPoints || 0
      ]);
    });

    downloadExcelFile(aoa, "Klasemen Resmi", `Klasemen_Resmi_PUBG_${dateStr}.xlsx`);
  }

  function exportCalendarMatrixExcel() {
    if (!appState.data || !appState.data.calendarMatrix) {
      showToast('Data Matrix Kalender belum siap diekspor.', false);
      return;
    }
    const matrix = appState.data.calendarMatrix;
    const validRows = matrix.rows.filter(r => !isAdditionalTeam(r.teamName));
    const headerRow = ["NAMA TIM", ...matrix.daysHeader.map(d => `${d.dayName} (${d.dayNumber})`), "TOTAL POIN"];

    const aoa = [
      [`MATRIX REKAP POIN HARIAN KALENDER - ${matrix.monthName}`],
      ["Aturan Poin: WWCD = 3 Poin, Runner Up = 2 Poin, Top 3 = 1 Poin, Lainnya = 0 Poin"],
      [],
      headerRow
    ];

    validRows.forEach(r => {
      const rowData = [r.teamName, ...r.dayCells.map(c => c.points || 0), r.totalMonthPoints];
      aoa.push(rowData);
    });

    const safeMonth = matrix.monthName.replace(/\s+/g, '_');
    downloadExcelFile(aoa, "Matrix Kalender", `Matrix_Kalender_PUBG_${safeMonth}.xlsx`);
  }

  function exportPlayerComparisonExcel() {
    if (!appState.data || !appState.data.myTeam) {
      showToast('Data komparasi pemain belum siap diekspor.', false);
      return;
    }
    const myTeam = appState.data.myTeam;
    const dateStr = new Date().toISOString().substring(0, 10);
    const selectedDate = appState.playerComparisonDateFilter || 'all';
    const isRange = appState.playerComparisonMode === 'range' && (appState.playerComparisonRangeStart || appState.playerComparisonRangeEnd);
    const filterDesc = isRange
      ? `Custom Range Tanggal: ${appState.playerComparisonRangeStart || '...'} s/d ${appState.playerComparisonRangeEnd || '...'}`
      : (selectedDate !== 'all'
        ? `Filter Tanggal: ${selectedDate}`
        : `Ikut Pengaturan Dashboard Utama (${formatGlobalFilterReadableText(appState.globalFilter)})`);

    const filteredData = (typeof getFilteredPlayerComparison === 'function')
      ? getFilteredPlayerComparison(myTeam, isRange ? { mode: 'range', start: appState.playerComparisonRangeStart, end: appState.playerComparisonRangeEnd } : selectedDate)
      : (myTeam.comparisonTable || []);

    const aoa = [
      [`TABEL PERBANDINGAN SEMUA PEMAIN - ${myTeam.teamName}`],
      [`${filterDesc}`],
      [`Tanggal Ekspor: ${dateStr}`],
      [],
      ["#", "Nama Pemain", "Status", "Match", "Total Kill", "Avg Kill (K/D)", "Total Assist", "Avg Assist", "Total Damage", "Avg Damage", "Kontribusi Kill (%)", "Kontribusi Assist (%)", "Kontribusi Damage (%)", "Total Kontribusi Tim (%)"]
    ];

    filteredData.forEach((p, idx) => {
      aoa.push([
        idx + 1,
        p.playerName,
        p.role,
        p.matchesPlayed,
        p.totalKills,
        p.avgKills,
        p.totalAssists,
        p.avgAssists,
        p.totalDamage,
        p.avgDamage,
        p.killContribution + "%",
        p.assistContribution + "%",
        p.damageContribution + "%",
        p.teamContribution + "%"
      ]);
    });

    const safeTeam = myTeam.teamName.replace(/\s+/g, '_');
    const safeDate = selectedDate !== 'all' ? `_${selectedDate}` : '_Total';
    downloadExcelFile(aoa, "Komparasi Pemain", `Komparasi_Pemain_${safeTeam}${safeDate}_${dateStr}.xlsx`);
  }

  function exportMatchesExcel() {
    if (!appState.data || !appState.data.matches) {
      showToast('Data riwayat ronde belum siap diekspor.', false);
      return;
    }
    const dateStr = new Date().toISOString().substring(0, 10);
    const aoa = [
      ["RIWAYAT HASIL RONDE PERTANDINGAN PUBG MOBILE"],
      [`Tanggal Ekspor: ${dateStr}`],
      [],
      ["Match Ke", "Tanggal", "Juara 1 (WWCD - 3 Poin)", "Juara 2 (Runner Up - 2 Poin)", "Juara 3 (1 Poin)", "Total Tim"]
    ];

    appState.data.matches.forEach(m => {
      aoa.push([
        `Match ${m.matchKe}`,
        m.date,
        m.chickenTeam,
        m.top2Team,
        m.top3Team,
        m.totalTeams
      ]);
    });

    downloadExcelFile(aoa, "Riwayat Ronde", `Riwayat_Ronde_Match_PUBG_${dateStr}.xlsx`);
  }

  function exportTeamsRosterExcel() {
    if (!appState.data || !appState.data.teams) {
      showToast('Data tim & roster belum siap diekspor.', false);
      return;
    }
    const dateStr = new Date().toISOString().substring(0, 10);
    const validTeams = appState.data.teams.filter(t => !isAdditionalTeam(t.teamName));
    const statsMap = {};
    (appState.data.leaderboard || []).forEach(l => { statsMap[l.teamName] = l; });

    const aoa = [
      ["DATABASE & ROSTER RESMI TIM TURNAMEN PUBG MOBILE"],
      [`Tanggal Ekspor: ${dateStr}`],
      [],
      ["No", "Team ID", "Nama Tim", "Pemain Inti 1", "Pemain Inti 2", "Pemain Inti 3", "Pemain Inti 4", "Cadangan 1", "Cadangan 2", "Cadangan 3", "Cadangan 4", "Match", "WWCD", "Total Poin"]
    ];

    validTeams.forEach((t, idx) => {
      const s = statsMap[t.teamName] || { totalPoints: 0, chickenCount: 0, matchesPlayed: 0 };
      aoa.push([
        idx + 1,
        t.teamId || `T0${idx+1}`,
        t.teamName,
        t.inti[0] || "-",
        t.inti[1] || "-",
        t.inti[2] || "-",
        t.inti[3] || "-",
        t.cadangan[0] || "-",
        t.cadangan[1] || "-",
        t.cadangan[2] || "-",
        t.cadangan[3] || "-",
        s.matchesPlayed,
        s.chickenCount,
        s.totalPoints
      ]);
    });

    downloadExcelFile(aoa, "Roster Tim", `Database_Roster_Tim_PUBG_${dateStr}.xlsx`);
  }

  // ========================================================================
  // 4. LOAD & RENDER DATA DARI GOOGLE SHEETS
  // ========================================================================
  function resolveEffectiveCalendarYearMonth(matchList) {
    const gf = appState.globalFilter || { mode: 'all', value: '' };
    if (appState.calendarMonthMode === 'custom') {
      return { year: appState.calendarYear || 2026, month: appState.calendarMonth || 11, autoLatest: false };
    }
    if (gf.mode === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(gf.value || '')) {
      return { year: parseInt(gf.value.slice(0, 4), 10), month: parseInt(gf.value.slice(5, 7), 10), autoLatest: false };
    }
    if (gf.mode === 'month' && /^\d{4}-\d{2}$/.test(gf.value || '')) {
      return { year: parseInt(gf.value.slice(0, 4), 10), month: parseInt(gf.value.slice(5, 7), 10), autoLatest: false };
    }
    if (appState.period === 'custom' && (appState.endDate || appState.startDate)) {
      const ref = appState.endDate || appState.startDate;
      if (/^\d{4}-\d{2}/.test(ref)) {
        return { year: parseInt(ref.slice(0, 4), 10), month: parseInt(ref.slice(5, 7), 10), autoLatest: false };
      }
    }
    const list = Array.isArray(matchList) ? matchList : (appState.data && appState.data.matches) || [];
    if (list.length > 0 && list[0].date) {
      const norm = normalizeGlobalDateYmd(list[0].date);
      if (/^\d{4}-\d{2}/.test(norm)) {
        return { year: parseInt(norm.slice(0, 4), 10), month: parseInt(norm.slice(5, 7), 10), autoLatest: true };
      }
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, autoLatest: true };
  }

  function loadDashboardData(isSilent = false) {
    if (!isSilent) showToast('Menyinkronkan data pertandingan...', true);
    const gf = appState.globalFilter || { mode: 'all', value: '' };
    const calTarget = resolveEffectiveCalendarYearMonth();
    const reqY = (appState.calendarMonthMode === 'sync' && calTarget.autoLatest) ? null : calTarget.year;
    const reqM = (appState.calendarMonthMode === 'sync' && calTarget.autoLatest) ? null : calTarget.month;

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(onDataReceived)
        .withFailureHandler(onDataError)
        .getDashboardData(appState.period, appState.startDate, appState.endDate, reqY, reqM, gf.mode, gf.value, appState.calendarMonthMode || 'sync');
    } else {
      setTimeout(() => {
        onDataReceived(getMockIndonesianDataset());
      }, 200);
    }
  }

  function onDataReceived(res) {
    if (!res || !res.success) {
      showToast('Gagal memuat data: ' + (res ? res.error : 'Terjadi kendala'), false);
      return;
    }

    appState.data = res;
    if (res.storage) {
      const banner = document.getElementById('dbStorageStatusBanner');
      const titleEl = document.getElementById('dbStorageStatusTitle');
      const descEl = document.getElementById('dbStorageStatusDesc');
      const badgeEl = document.getElementById('dbStorageStatusBadge');
      if (banner && titleEl && descEl && badgeEl) {
        banner.style.display = 'flex';
        if (res.storage.googleSheetsConfigured) {
          banner.className = 'storage-status-banner sheets-ok';
          titleEl.innerText = 'Database Sinkron Real-Time: Google Sheets API';
          descEl.innerText = 'Semua perubahan tersimpan langsung ke Google Spreadsheet (' + (res.storage.spreadsheetIdMasked || 'aktif') + ') dan tampil sama di semua device.';
          badgeEl.className = 'access-pill admin';
          badgeEl.innerText = 'Google Sheets Live';
        } else {
          banner.className = 'storage-status-banner sheets-warn';
          titleEl.innerText = res.storage.isVercel
            ? 'Peringatan: Google Sheets Belum Terhubung di Vercel'
            : 'Mode Penyimpanan Lokal Server (.data/db.json)';
          descEl.innerText = res.storage.isVercel
            ? 'Tambahkan GOOGLE_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, dan GOOGLE_PRIVATE_KEY di Environment Variables Vercel agar data permanen & sama di semua device.'
            : 'Data disimpan di server lokal bersama (.data/db.json). Untuk sinkron ke Google Sheets, isi .env.local dengan kredensial Service Account.';
          badgeEl.className = 'access-pill guest';
          badgeEl.innerText = res.storage.isVercel ? 'Perlu Env Vercel' : 'Server Lokal';
        }
      }
    }
    if (appState.selectedMyTeam && Array.isArray(res.teams)) {
      const stillExists = res.teams.some(t => String(t.teamName || '').toLowerCase() === String(appState.selectedMyTeam).toLowerCase());
      if (!stillExists) {
        appState.selectedMyTeam = '';
        appState.activePlayerName = '';
      }
    }

    if (res.settings) {
      document.getElementById('displayHeaderTitle').innerText = res.settings.title || 'PUBG Mobile Indonesia Championship 2026';
      document.getElementById('displayHeaderSub').innerText = res.settings.subHeader || 'Rekapitulasi akumulasi poin, perolehan WWCD, dan evaluasi performa turnamen.';
    }

    // Update Top 1, 2, 3 Klasemen di Dashboard (Hanya Tim Resmi, Bebas Tim Tambahan)
    const lb = sortLeaderboardRows(res.leaderboard || [], 'totalPoints');
    const fillPodiumCard = (idx, row) => {
      const n = idx + 1;
      const elName = document.getElementById(`podiumRank${n}Name`);
      const elStats = document.getElementById(`podiumRank${n}Stats`);
      const elWwcd = document.getElementById(`podiumRank${n}Wwcd`);
      const elAvatar = document.getElementById(`podiumRank${n}Avatar`);
      const elMatch = document.getElementById(`podiumRank${n}Match`);
      const elWr = document.getElementById(`podiumRank${n}Wr`);
      const elTotal = document.getElementById(`podiumRank${n}Total`);
      if (row) {
        const initials = String(row.teamName || 'TM').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
        if (elName) elName.innerText = row.teamName;
        if (elStats) elStats.innerText = `${row.matchesPlayed || 0} Ronde`;
        if (elWwcd) elWwcd.innerText = `${row.chickenCount || 0}x WWCD`;
        if (elAvatar) elAvatar.innerText = initials;
        if (elMatch) elMatch.innerText = String(row.matchesPlayed || 0);
        if (elWr) elWr.innerText = `${row.winRate || 0}%`;
        if (elTotal) elTotal.innerText = String(row.totalPoints || 0);
      } else {
        if (elName) elName.innerText = '-';
        if (elStats) elStats.innerText = '0 Ronde';
        if (elWwcd) elWwcd.innerText = '0x WWCD';
        if (elAvatar) elAvatar.innerText = '-';
        if (elMatch) elMatch.innerText = '0';
        if (elWr) elWr.innerText = '0%';
        if (elTotal) elTotal.innerText = '0';
      }
    };
    fillPodiumCard(0, lb[0]);
    fillPodiumCard(1, lb[1]);
    fillPodiumCard(2, lb[2]);
    const pMatchSummary = document.getElementById('podiumMatchSummary');

    const sum = res.summary || {};
    const elTotMatches = document.getElementById('statTotalMatches');
    if (elTotMatches) elTotMatches.innerText = (sum.totalMatches || 0) + ' Match';
    if (pMatchSummary) pMatchSummary.innerText = `${sum.totalChickens || 0} WWCD Terbagi • ${(res.teams || []).length} Tim Bertanding`;
    const elWWCD = document.getElementById('statTotalWWCD');
    if (elWWCD) elWWCD.innerText = (sum.totalChickens || 0) + ' Kali';
    const elWinrate = document.getElementById('statAvgWinrate');
    if (elWinrate) elWinrate.innerText = (sum.avgWinRate || 0) + '%';
    const elTopTeamName = document.getElementById('statTopTeamName');
    const elTopTeamScore = document.getElementById('statTopTeamScore');
    if (sum.topTeam) {
      if (elTopTeamName) elTopTeamName.innerText = sum.topTeam.teamName;
      if (elTopTeamScore) elTopTeamScore.innerText = `${sum.topTeam.totalPoints} Poin • ${sum.topTeam.chickenCount} WWCD`;
    } else {
      if (elTopTeamName) elTopTeamName.innerText = '-';
      if (elTopTeamScore) elTopTeamScore.innerText = '0 Poin • 0 WWCD';
    }

    renderLeaderboardTables(res.leaderboard || []);
    renderDashboardTeamPointsChart(res.leaderboard || [], res.teamPointsTrend || null, appState.dashboardChartMode);
    renderMatchesTable(res.matches || []);
    renderTeamsAndRosters(res.teams || [], res.leaderboard || []);
    populateMatchFormSelectors(res.teams || []);
    if (res.myTeam) {
      renderMyTeamDashboard(res.myTeam);
    }
    if (res.calendarMatrix) {
      renderCalendarMatrix(res.calendarMatrix);
    }
    if (res.contacts) {
      renderContactUs(res.contacts);
    }
    if (res.todayInfo && res.todayInfo.targetDate) {
      const gHeader = document.getElementById('colHeaderGrowth');
      const gHeader2 = document.getElementById('colHeaderGrowth2');
      const titleText = `Penambahan poin pada pertandingan tanggal ${res.todayInfo.targetDate}`;
      if (gHeader) gHeader.title = titleText;
      if (gHeader2) gHeader2.title = titleText;
    }

    updateGlobalFilterLabel();
    updateAccessModeUI();
    showToast('Data berhasil disinkronkan!', true);
  }

  function onDataError(err) {
    showToast('Error koneksi Google Sheets: ' + err.toString(), false);
  }

  function switchDashboardTrendMode(mode) {
    appState.dashboardTrendMode = mode === 'cumulative' ? 'cumulative' : 'daily';
    const btnDaily = document.getElementById('btnDashTrendDaily');
    const btnCum = document.getElementById('btnDashTrendCumulative');
    if (btnDaily) btnDaily.classList.toggle('active', appState.dashboardTrendMode === 'daily');
    if (btnCum) btnCum.classList.toggle('active', appState.dashboardTrendMode === 'cumulative');
    if (appState.data) {
      renderDashboardTeamPointsChart(appState.data.leaderboard || [], appState.data.teamPointsTrend || null);
    }
  }

  function onDashboardChartTeamChange(teamName) {
    appState.dashboardChartTeamFilter = teamName || 'ALL';
    if (appState.data) {
      renderDashboardTeamPointsChart(appState.data.leaderboard || [], appState.data.teamPointsTrend || null);
    }
  }

  function renderDashboardTeamPointsChart(leaderboard, trendData) {
    const canvas = document.getElementById('dashboardTeamPointsChart');
    if (!canvas) return;
    if (!leaderboard && appState.data) leaderboard = appState.data.leaderboard || [];
    if (!trendData && appState.data) trendData = appState.data.teamPointsTrend || null;

    const teamSel = document.getElementById('dashboardChartTeamFilter');
    const teamsList = Array.isArray(leaderboard) ? leaderboard : [];
    if (teamSel) {
      const prevVal = appState.dashboardChartTeamFilter || 'ALL';
      const opts = ['<option value="ALL">Semua Tim (Top 8)</option>'];
      teamsList.forEach((t) => {
        opts.push(`<option value="${escapeHtml(t.teamName)}">${escapeHtml(t.teamName)}</option>`);
      });
      teamSel.innerHTML = opts.join('');
      const exists = prevVal === 'ALL' || teamsList.some((t) => t.teamName === prevVal);
      appState.dashboardChartTeamFilter = exists ? prevVal : 'ALL';
      teamSel.value = appState.dashboardChartTeamFilter;
    }

    if (appState.dashboardChartInstance) {
      appState.dashboardChartInstance.destroy();
      appState.dashboardChartInstance = null;
    }
    if (typeof Chart !== 'undefined' && typeof Chart.getChart === 'function') {
      const existing = Chart.getChart(canvas);
      if (existing) existing.destroy();
    }

    const hasMatches = trendData && Array.isArray(trendData.matches) && trendData.matches.length > 0;

    if (teamsList.length === 0 || !hasMatches) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = '13px -apple-system, BlinkMacSystemFont, SF Pro Text, sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'center';
      ctx.fillText('Belum ada data match untuk menampilkan tren perolehan poin.', canvas.width / 2, 145);
      return;
    }

    const activeTheme = document.documentElement.getAttribute('data-theme') || appState.theme || 'amoled';
    const isLight = activeTheme === 'light';
    const gridColor = isLight ? 'rgba(10, 10, 10, 0.08)' : 'rgba(250, 250, 250, 0.08)';
    const tickColor = isLight ? '#525252' : '#A3A3A3';
    const legendColor = isLight ? '#0A0A0A' : '#FAFAFA';
    const tooltipBg = isLight ? '#FFFFFF' : '#171717';
    const pointStroke = isLight ? '#FFFFFF' : '#000000';

    if (typeof Chart === 'undefined') return;

    const palette = [
      { line: '#DAF1DE', top: 'rgba(218, 241, 222, 0.20)', bottom: 'rgba(218, 241, 222, 0.00)' },
      { line: '#8EB69B', top: 'rgba(142, 182, 155, 0.20)', bottom: 'rgba(142, 182, 155, 0.00)' },
      { line: '#235347', top: 'rgba(35, 83, 71, 0.28)', bottom: 'rgba(35, 83, 71, 0.00)' },
      { line: '#163832', top: 'rgba(22, 56, 50, 0.32)', bottom: 'rgba(22, 56, 50, 0.00)' },
      { line: '#0B2B26', top: 'rgba(11, 43, 38, 0.32)', bottom: 'rgba(11, 43, 38, 0.00)' },
      { line: '#051F20', top: 'rgba(5, 31, 32, 0.34)', bottom: 'rgba(5, 31, 32, 0.00)' },
      { line: '#A8CBB3', top: 'rgba(168, 203, 179, 0.16)', bottom: 'rgba(168, 203, 179, 0.00)' },
      { line: '#4E7B6A', top: 'rgba(78, 123, 106, 0.18)', bottom: 'rgba(78, 123, 106, 0.00)' },
    ];

    const ctx = canvas.getContext('2d');
    const isDailyMode = (appState.dashboardTrendMode || 'daily') === 'daily';
    const xLabels = isDailyMode
      ? ((Array.isArray(trendData.days) && trendData.days.length > 0)
          ? trendData.days.map((d) => d.label)
          : trendData.matches.map((m) => m.date || m.label))
      : trendData.matches.map((m) => m.label);
    const allTrendTeams = Array.isArray(trendData.teams) ? trendData.teams : [];
    const selectedTeam = appState.dashboardChartTeamFilter || 'ALL';
    const trendTeams = selectedTeam === 'ALL'
      ? allTrendTeams
      : allTrendTeams.filter((t) => t.teamName === selectedTeam);

    const datasets = trendTeams.map((t, idx) => {
      const pal = palette[idx % palette.length];
      const seriesData = isDailyMode
        ? (Array.isArray(t.dailyPoints) ? t.dailyPoints : [])
        : (Array.isArray(t.cumulativePoints) ? t.cumulativePoints : []);
      return {
        label: t.teamName,
        data: seriesData,
        borderColor: pal.line,
        backgroundColor: createChartAreaGradient(ctx, pal.top, pal.bottom),
        borderWidth: 2,
        tension: 0,
        fill: true,
        pointRadius: 0,
        pointHoverRadius: 4.5,
        pointHitRadius: 12,
        pointBackgroundColor: '#FAFAFA',
        pointBorderColor: pal.line,
        pointBorderWidth: 2.5,
        hidden: selectedTeam === 'ALL' ? idx >= 8 : false,
        _matchPoints: t.matchPoints,
      };
    });

    appState.dashboardChartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels: xLabels,
        datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 480, easing: 'easeOutQuart' },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: legendColor,
              usePointStyle: true,
              pointStyle: 'line',
              boxWidth: 16,
              padding: 14,
              font: { family: '-apple-system, BlinkMacSystemFont, SF Pro Text, sans-serif', size: 11, weight: '400' },
            },
          },
          tooltip: {
            backgroundColor: isLight ? '#181A20' : '#171717',
            borderColor: '#262626',
            borderWidth: 1,
            titleColor: '#FAFAFA',
            bodyColor: '#D4D6DF',
            titleFont: { family: '"-apple-system, BlinkMacSystemFont, SF Pro Text", sans-serif', size: 12, weight: '400' },
            bodyFont: { family: '"SF Mono", ui-monospace, Menlo, monospace', size: 11, weight: '400' },
            padding: 10,
            cornerRadius: 6,
            displayColors: true,
            callbacks: {
              title: (items) => {
                if (!items || !items.length) return '';
                if (isDailyMode) {
                  const d = trendData.days && trendData.days[items[0].dataIndex];
                  return d ? `Tanggal ${d.date}` : items[0].label;
                }
                const m = trendData.matches[items[0].dataIndex];
                return m ? `${m.label} • ${m.date || '-'}` : items[0].label;
              },
              label: (ctxItem) => {
                const ds = ctxItem.dataset;
                if (isDailyMode) {
                  return ` ${ds.label}: +${ctxItem.parsed.y} Poin (hari ini)`;
                }
                const mPt = ds._matchPoints ? ds._matchPoints[ctxItem.dataIndex] : 0;
                const sign = mPt > 0 ? `+${mPt}` : `${mPt}`;
                return ` ${ds.label}: ${ctxItem.parsed.y} Poin (${sign})`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: tickColor,
              font: { family: '-apple-system, BlinkMacSystemFont, SF Pro Text, sans-serif', size: 11, weight: '400' },
              maxRotation: 0,
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: gridColor, drawTicks: false },
            ticks: {
              color: tickColor,
              precision: 0,
              padding: 8,
              font: { family: '-apple-system, BlinkMacSystemFont, SF Pro Text, sans-serif', size: 11 },
            },
          },
        },
      },
    });
  }

  function buildTeamSparklineSvg(teamName, idx) {
    const trend = appState.data && appState.data.teamPointsTrend;
    let pts = [0, 2, 4, 3, 6, 8];
    if (trend && Array.isArray(trend.teams)) {
      const found = trend.teams.find(t => String(t.teamName || '').toLowerCase() === String(teamName || '').toLowerCase());
      if (found && Array.isArray(found.cumulativePoints) && found.cumulativePoints.length > 0) {
        pts = found.cumulativePoints.slice(-11);
      }
    }
    if (pts.length === 1) pts = [0, pts[0]];
    const maxVal = Math.max(1, ...pts);
    const minVal = Math.min(0, ...pts);
    const span = Math.max(1, maxVal - minVal);
    const w = 102;
    const coords = pts.map((v, i) => {
      const x = Math.round(4 + (i / Math.max(1, pts.length - 1)) * w);
      const y = Math.round(26 - ((v - minVal) / span) * 20);
      return `${x},${y}`;
    });
    const lastX = 4 + w;
    const polyPoints = coords.join(' ');
    const areaPoints = `4,28 ${polyPoints} ${lastX},28`;
    const gid = `spark-${idx}-${String(teamName || '').replace(/[^a-z0-9]/gi, '')}`;
    return `<svg viewBox="0 0 112 32" class="w-28 h-8 mx-auto" role="img" aria-label="Tren poin ${escapeHtml(teamName)}"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8EB69B" stop-opacity="0.35"/><stop offset="100%" stop-color="#235347" stop-opacity="0"/></linearGradient></defs><polygon fill="url(#${gid})" points="${areaPoints}"/><polyline fill="none" stroke="#8EB69B" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}"/></svg>`;
  }

  function renderNotifikasiFeed(logs, cat) {
    const box = document.getElementById('notifikasiFeedList');
    if (!box) return;
    const list = (logs || []).filter(l => !cat || cat === 'ALL' || String(l.category || '').toUpperCase() === cat);
    if (list.length === 0) {
      box.innerHTML = '<tr><td colspan="5" class="py-5 text-center text-dark-on-surface-variant font-body text-body-sm">Belum ada log notifikasi pada kategori ini.</td></tr>';
      return;
    }
    box.innerHTML = list.slice(0, 40).map(l => {
      const catUpper = String(l.category || 'SYSTEM').toUpperCase();
      const badgeCls = catUpper === 'CHANGE' ? 'bg-tag-purple-container text-on-tag-purple-container' : (catUpper === 'DONATION' ? 'bg-success-container text-on-success-container' : 'bg-info-container text-on-info-container');
      const actorDevice = [l.actor || 'Sistem', l.device].filter(Boolean).join(' · ');
      const ipDur = [l.ip || '-', l.duration || ''].filter(Boolean).join(' · ');
      const detailText = l.detail ? ` — ${l.detail}` : '';
      return `<tr class="hover:bg-dark-surface-container-high transition duration-state-change">
        <td class="py-2 px-3 font-mono text-mono-sm text-dark-on-surface-variant whitespace-nowrap">${escapeHtml(l.timestamp || '-')}</td>
        <td class="py-2 px-3 whitespace-nowrap"><span class="px-1.5 py-0.5 rounded-sm ${badgeCls} font-label text-label-sm">${escapeHtml(catUpper)}</span></td>
        <td class="py-2 px-3 font-body text-body-sm text-dark-on-surface whitespace-nowrap">${escapeHtml(actorDevice)}</td>
        <td class="py-2 px-3 font-body text-body-sm text-dark-on-surface">${escapeHtml((l.action || '-') + detailText)}</td>
        <td class="py-2 px-3 font-mono text-mono-sm text-dark-on-surface-variant whitespace-nowrap">${escapeHtml(ipDur)}</td>
      </tr>`;
    }).join('');
  }

  function filterNotifView(cat, btn) {
    document.querySelectorAll('.notif-view-tab').forEach(b => {
      const isAct = b === btn;
      b.classList.toggle('bg-dark-surface-container-high', isAct);
      b.classList.toggle('text-dark-on-surface', isAct);
      b.classList.toggle('text-dark-on-surface-variant', !isAct);
    });
    const logs = appState.cachedAdminLogs || [];
    renderNotifikasiFeed(logs, cat);
  }

  function renderLeaderboardTables(leaderboard) {
    const dashBody = document.getElementById('dashboardTableBody');
    const fullBody = document.getElementById('fullLeaderboardTableBody');

    const sorted = sortLeaderboardRows(leaderboard, appState.sortField);
    const totalMatchesCount = (appState.data && Array.isArray(appState.data.matches)) ? appState.data.matches.length : 0;
    const latestMatch = totalMatchesCount > 0
      ? [...appState.data.matches].sort((a, b) => (Number(b.matchKe) || 0) - (Number(a.matchKe) || 0))[0]
      : null;
    const lastRoundDate = latestMatch ? (latestMatch.date || `R#${latestMatch.matchKe}`) : '-';

    if (sorted.length === 0) {
      if (dashBody) dashBody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-dark-on-surface-variant">Tidak ada pertandingan untuk periode ini.</td></tr>`;
      if (fullBody) fullBody.innerHTML = `<tr><td colspan="10" class="py-8 text-center text-dark-on-surface-variant">Tidak ada pertandingan untuk periode ini.</td></tr>`;
      return;
    }

    const avatarColors = [
      'bg-info-container text-on-info-container',
      'bg-tag-purple-container text-on-tag-purple-container',
      'bg-success-container text-on-success-container',
      'bg-danger-container text-on-danger-container'
    ];

    if (dashBody) {
      dashBody.innerHTML = sorted.map((t, idx) => {
        const initials = String(t.teamName || 'TM').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
        const avCls = avatarColors[idx % avatarColors.length];
        const rankNum = idx + 1;
        const rankCls = rankNum === 1 ? 'bg-[var(--c-emerald-bg)] text-[var(--c-emerald-text)] border border-[var(--c-emerald-border)]' : 'bg-dark-surface-container-high text-dark-on-surface-variant';
        const todayPts = t.todayPoints || 0;
        const ptsText = todayPts > 0 ? `+${todayPts} Poin` : `${todayPts} Poin`;
        const ptsCls = todayPts > 0 ? 'text-[var(--c-emerald-sub)]' : 'text-dark-on-surface-variant';
        const spark = buildTeamSparklineSvg(t.teamName, idx);
        return `<tr class="hover:bg-dark-surface-container-high transition duration-state-change">
          <td class="py-3 px-4"><span class="font-body text-body-md text-dark-on-surface">${escapeHtml(t.teamName)}</span></td>
          <td class="py-3 px-4 text-center"><span class="inline-flex items-center px-2 py-0.5 rounded-sm ${rankCls} font-mono text-mono-sm tabular-nums">#${rankNum}</span></td>
          <td class="py-3 px-4 text-center">${spark}</td>
          <td class="py-3 px-4 text-center"><span class="inline-flex items-center px-2.5 py-0.5 rounded-sm bg-[var(--c-emerald-bg)] text-[var(--c-emerald-text)] border border-[var(--c-emerald-border)] font-label text-label-sm">${t.chickenCount} WWCD</span></td>
          <td class="py-3 px-4 text-center font-mono text-mono-sm ${ptsCls} tabular-nums">${ptsText}</td>
          <td class="py-3 px-4 text-center font-title text-title-md text-dark-on-surface tabular-nums">${t.totalPoints}</td>
          <td class="py-3 px-4 text-center font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">${escapeHtml(lastRoundDate)}</td>
        </tr>`;
      }).join('');
    }

    const rowsHtml = sorted.map((t, idx) => {
      const rankNum = idx + 1;
      const rankStr = `#${String(rankNum).padStart(2, '0')}`;
      const rankCls = rankNum === 1 ? 'text-[var(--c-emerald-text)]' : 'text-dark-on-surface-variant';
      const totalCls = rankNum === 1 ? 'text-[var(--c-emerald-text)]' : 'text-dark-on-surface';
      const todayPts = t.todayPoints || 0;
      const ptsBadge = todayPts > 0
        ? `<span class="inline-flex items-center px-2 py-0.5 rounded-sm bg-[var(--c-emerald-bg)] text-[var(--c-emerald-text)] border border-[var(--c-emerald-border)] font-mono text-mono-sm tabular-nums">+${todayPts} Pts</span>`
        : `<span class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">0 Pts</span>`;

      const penPts = Number(t.penaltyPoints || 0);
      const penCell = penPts > 0
        ? `<span class="inline-flex items-center px-2 py-0.5 rounded-sm bg-[var(--c-emerald-bg-low)] text-[var(--c-emerald-sub)] border border-[var(--c-emerald-border)] font-mono text-mono-sm tabular-nums">-${penPts}</span>`
        : `<span class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">0</span>`;

      return `
        <tr class="hover:bg-dark-surface-container-high transition duration-state-change">
          <td class="py-3 px-4 text-center font-mono text-mono-sm ${rankCls} tabular-nums">${rankStr}</td>
          <td class="py-3 px-4 font-body text-body-md text-dark-on-surface">${escapeHtml(t.teamName)}</td>
          <td class="py-3 px-4 text-center font-body text-body-md text-dark-on-surface tabular-nums">${t.matchesPlayed}</td>
          <td class="py-3 px-4 text-center font-body text-body-md text-[var(--c-emerald-sub)] tabular-nums">${t.chickenCount}</td>
          <td class="py-3 px-4 text-center font-body text-body-md text-dark-on-surface-variant tabular-nums">${t.top2Count}</td>
          <td class="py-3 px-4 text-center font-body text-body-md text-dark-on-surface-variant tabular-nums">${t.top3Count}</td>
          <td class="py-3 px-4 text-center">${penCell}</td>
          <td class="py-3 px-4 text-center font-title text-title-md ${totalCls} tabular-nums">${t.totalPoints}</td>
          <td class="py-3 px-4 text-center font-body text-body-sm text-dark-on-surface-variant tabular-nums">${t.winRate}%</td>
          <td class="py-3 px-4 text-center">${ptsBadge}</td>
        </tr>
      `;
    }).join('');

    if (fullBody) fullBody.innerHTML = rowsHtml;
  }

  function renderMatchesTable(matches) {
    const tbody = document.getElementById('matchesHistoryTableBody');
    const kpiTotal = document.getElementById('kpiMatchesTotal');
    const kpiTop = document.getElementById('kpiMatchesTopWwcd');
    const kpiTeams = document.getElementById('kpiMatchesTeams');
    if (kpiTotal) kpiTotal.innerText = String((matches || []).length);
    if (kpiTeams && appState.data && Array.isArray(appState.data.teams)) {
      kpiTeams.innerText = String(appState.data.teams.length);
    }
    if (kpiTop && appState.data && Array.isArray(appState.data.leaderboard) && appState.data.leaderboard.length > 0) {
      const topW = [...appState.data.leaderboard].sort((a, b) => (b.chickenCount || 0) - (a.chickenCount || 0))[0];
      kpiTop.innerText = topW ? `${topW.teamName} (${topW.chickenCount})` : '-';
    }
    if (!tbody) return;

    if (!matches || matches.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-dark-on-surface-variant">Belum ada riwayat ronde.</td></tr>`;
      return;
    }

    tbody.innerHTML = matches.map(m => {
      return `
        <tr class="hover:bg-dark-surface-container-high transition duration-state-change">
          <td class="py-3 px-4 font-mono text-mono-sm text-dark-on-surface tabular-nums">R#${m.matchKe}</td>
          <td class="py-3 px-4 font-body text-body-sm text-dark-on-surface-variant tabular-nums">${escapeHtml(m.date || '-')}</td>
          <td class="py-3 px-4 font-body text-body-md text-dark-on-surface"><span class="ph-match-badge rank-1">WWCD</span> ${escapeHtml(m.chickenTeam || '-')} <span class="text-dark-on-surface-variant text-label-sm">(+3)</span></td>
          <td class="py-3 px-4 font-body text-body-sm text-dark-on-surface-variant"><span class="ph-match-badge rank-2">#2</span> ${escapeHtml(m.top2Team || '-')}</td>
          <td class="py-3 px-4 font-body text-body-sm text-dark-on-surface-variant"><span class="ph-match-badge rank-3">#3</span> ${escapeHtml(m.top3Team || '-')}</td>
          <td class="py-3 px-4 text-center font-mono text-mono-sm text-dark-on-surface tabular-nums">${m.totalTeams || 0} Tim</td>
          <td class="py-3 px-4 text-center"><span class="inline-flex items-center px-2.5 py-0.5 rounded-sm bg-[var(--c-emerald-bg)] text-[var(--c-emerald-text)] border border-[var(--c-emerald-border)] font-label text-label-sm">Terverifikasi</span></td>
        </tr>
      `;
    }).join('');
  }

  let cachedTeamsData = [];
  let cachedLeaderboardData = [];

  function renderTeamsAndRosters(teams, leaderboard) {
    // Saring hanya tim resmi (Kecualikan Team Tambahan A s/d H dari tampilan Database & Roster)
    cachedTeamsData = (teams || []).filter(t => !isAdditionalTeam(t.teamName));
    cachedLeaderboardData = (leaderboard || []).filter(l => !isAdditionalTeam(l.teamName));

    const kpiTeams = document.getElementById('kpiRosterTeams');
    const kpiCore = document.getElementById('kpiRosterCore');
    const kpiSubs = document.getElementById('kpiRosterSubs');
    if (kpiTeams) kpiTeams.innerText = String(cachedTeamsData.length);
    if (kpiCore) {
      const coreCount = cachedTeamsData.reduce((acc, t) => acc + (t.inti || []).filter(p => p && p !== '-').length, 0);
      kpiCore.innerText = String(coreCount);
    }
    if (kpiSubs) {
      const subCount = cachedTeamsData.reduce((acc, t) => acc + (t.cadangan || []).filter(p => p && p !== '-').length, 0);
      kpiSubs.innerText = String(subCount);
    }

    const tbody = document.getElementById('teamsTableBody');
    if (!tbody) return;

    const statsMap = {};
    cachedLeaderboardData.forEach(l => {
      const k = String(l.teamName || '').trim().toLowerCase();
      if (k) statsMap[k] = l;
    });
    const isAdmin = isAdminSession();

    if (cachedTeamsData.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color:var(--text-muted);">Belum ada tim terdaftar di database.</td></tr>';
      return;
    }

    tbody.innerHTML = cachedTeamsData.map((t, idx) => {
      const stat = statsMap[String(t.teamName || '').trim().toLowerCase()] || { totalPoints: 0, chickenCount: 0, matchesPlayed: 0 };
      const intiList = (t.inti || []).filter(p => p && p !== '-');
      const intiHtml = intiList.length > 0 
        ? `<div class="roster-pills-wrap">${intiList.map(p => `<span class="roster-pill inti">${p}</span>`).join('')}</div>`
        : '<span style="color:var(--text-muted);">-</span>';

      const cadList = (t.cadangan || []).filter(p => p && p !== '-');
      const cadHtml = cadList.length > 0 
        ? `<div class="roster-pills-wrap">${cadList.map(p => `<span class="roster-pill cadangan">${p}</span>`).join('')}</div>`
        : '<span style="color:var(--text-muted); font-size:11.5px;">-</span>';

      return `
        <tr class="team-roster-row" data-cadangan="${cadList.length > 0 ? '1' : '0'}" data-wwcd="${stat.chickenCount || 0}" data-team="${t.teamName.toLowerCase()}" data-players="${[...intiList, ...cadList].join(' ').toLowerCase()}">
          <td style="text-align: center; color: var(--text-muted); font-size: 12px; font-weight: 700;">${idx + 1}</td>
          <td>
            <div style="font-weight: 800; font-size: 14px; color: var(--text-main); letter-spacing: -0.2px;">${t.teamName}</div>
          </td>
          <td>${intiHtml}</td>
          <td>${cadHtml}</td>
          <td style="text-align: center; font-weight: 600;">${stat.matchesPlayed}</td>
          <td style="text-align: center; font-weight: 800; color: var(--primary);">${stat.chickenCount}</td>
          <td style="text-align: center;">
            ${isAdmin 
              ? `<div class="team-actions-cluster">
                  <button class="btn-action-icon" onclick="openRenameTeamModal('${t.teamName.replace(/'/g, "\\'")}')" title="Ubah Nama Tim" aria-label="Ubah Nama Tim">
                    <svg viewBox="0 0 24 24"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                    <span>Nama</span>
                  </button>
                  <button class="btn-action-icon primary" onclick="openEditRosterModal('${t.teamName.replace(/'/g, "\\'")}')" title="Edit Roster Tim" aria-label="Edit Roster Tim">
                    <svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                    <span>Roster</span>
                  </button>
                </div>` 
              : `<span style="color:var(--text-muted); font-size:11px;">Hanya Lihat</span>`}
          </td>
        </tr>
      `;
    }).join('');
  }

  function filterTeamsRoster(keyword) {
    const q = (keyword || '').toLowerCase().trim();
    const rows = document.querySelectorAll('.team-roster-row');
    rows.forEach(r => {
      const team = r.getAttribute('data-team') || '';
      const players = r.getAttribute('data-players') || '';
      if (!q || team.includes(q) || players.includes(q)) {
        r.style.display = '';
      } else {
        r.style.display = 'none';
      }
    });
  }

  function populateMatchFormSelectors(teams) {
    const s1 = document.getElementById('selectChickenTeam');
    const s2 = document.getElementById('selectRunnerUpTeam');
    const s3 = document.getElementById('selectTop3Team');

    const sourceTeams = (appState.data && appState.data.allTeamsForMatch && appState.data.allTeamsForMatch.length > 0)
      ? appState.data.allTeamsForMatch
      : (teams || []);

    if (!sourceTeams || sourceTeams.length === 0) {
      if (s1) s1.innerHTML = '<option value="">-- Belum ada tim terdaftar --</option>';
      if (s2) s2.innerHTML = '<option value="">-- (Opsional) Tidak Ada / Kosong --</option>';
      if (s3) s3.innerHTML = '<option value="">-- (Opsional) Tidak Ada / Kosong --</option>';
      return;
    }

    const officialList = sourceTeams.filter(t => !isAdditionalTeam(t.teamName));
    const extraList = sourceTeams.filter(t => isAdditionalTeam(t.teamName));

    const buildGroupOptions = () => {
      let opt = '';
      if (officialList.length > 0) {
        opt += `<optgroup label="-- Tim Resmi Peserta --">` + 
          officialList.map(t => `<option value="${t.teamName}">${t.teamName}</option>`).join('') + 
          `</optgroup>`;
      }
      if (extraList.length > 0) {
        opt += `<optgroup label="-- Tim Tambahan (A s/d H) --">` + 
          extraList.map(t => `<option value="${t.teamName}">${t.teamName}</option>`).join('') + 
          `</optgroup>`;
      }
      return opt;
    };

    const optionalOptions = '<option value="">-- (Opsional) Tidak Ada / Kosong --</option>' + buildGroupOptions();

    if (s1) s1.innerHTML = optionalOptions;
    if (s2) s2.innerHTML = optionalOptions;
    if (s3) s3.innerHTML = optionalOptions;

    if (s1) s1.value = '';
    if (s2) s2.value = '';
    if (s3) s3.value = (officialList[2] ? officialList[2].teamName : '');
  }

  // ========================================================================
  // 4C. MATRIX KALENDER HARIAN PER BULAN (PERMINTAAN #1 SESUAI GAMBAR)
  // Menghitung poin akumulasi seluruh match pada tiap tanggal
  // ========================================================================
  function renderCalendarMatrix(matrix) {
    const kpiCalTeams = document.getElementById('kpiCalTeams');
    const kpiCalMatches = document.getElementById('kpiCalMatches');
    const kpiCalPeriod = document.getElementById('kpiCalPeriod');
    if (kpiCalTeams && appState.data && Array.isArray(appState.data.teams)) kpiCalTeams.innerText = `${appState.data.teams.length} Tim`;
    if (kpiCalMatches && appState.data && Array.isArray(appState.data.matches)) kpiCalMatches.innerText = `${appState.data.matches.length} Ronde`;
    if (kpiCalPeriod) {
      const lbl = document.getElementById('calendarCurrentMonthLabel');
      kpiCalPeriod.innerText = lbl ? lbl.innerText : 'Aktif';
    }
    if (!matrix) return;

    if (appState.calendarMonthMode === 'sync' && matrix.year && matrix.month) {
      appState.calendarYear = matrix.year;
      appState.calendarMonth = matrix.month;
    }

    syncCalendarModeUI(matrix);

    const lbl = document.getElementById('calendarCurrentMonthLabel');
    if (lbl) lbl.innerText = matrix.monthName;

    const thead = document.getElementById('calendarMatrixThead');
    const tbody = document.getElementById('calendarMatrixTbody');
    if (!thead || !tbody) return;

    // Baris 1: Header Nama Hari (Minggu, Senin, Selasa...)
    let r1 = '<tr><th rowspan="2" class="team-name-col">NAMA TEAM</th>';
    matrix.daysHeader.forEach(d => {
      const sunClass = d.isSunday ? 'cal-sun-header' : '';
      r1 += `<th class="cal-day-name-th ${sunClass}">${d.dayName}</th>`;
    });
    r1 += '<th rowspan="2" class="cal-total-col">TOTAL POIN</th></tr>';

    // Baris 2: Header Nomor Tanggal (1 s/d 30/31)
    let r2 = '<tr>';
    matrix.daysHeader.forEach(d => {
      const sunClass = d.isSunday ? 'cal-sun-header' : '';
      r2 += `<th class="cal-date-num-th ${sunClass}">${d.dayNumber}</th>`;
    });
    r2 += '</tr>';

    thead.innerHTML = r1 + r2;

    // Saring hanya tim resmi (Kecualikan Team Tambahan A s/d H dari tampilan Matrix Kalender)
    const validRows = matrix.rows.filter(r => !isAdditionalTeam(r.teamName));

    // Isi Baris Tim & Poin Harian
    tbody.innerHTML = validRows.map(row => {
      let cellsHtml = `<td class="team-name-col">${row.teamName}</td>`;
      row.dayCells.forEach((c, cIdx) => {
        let pts = c.points || 0;
        let cClass = 'cal-cell-pts-none';
        if (pts >= 3) cClass = 'cal-cell-pts-3';
        else if (pts === 2) cClass = 'cal-cell-pts-2';
        else if (pts === 1) cClass = 'cal-cell-pts-1';
        else if (pts === 0 && (c.playedOnDay || c.hasMatchOnDay)) cClass = 'cal-cell-pts-0-match';

        const isSun = matrix.daysHeader && matrix.daysHeader[cIdx] && matrix.daysHeader[cIdx].isSunday;
        const sunCls = isSun ? ' cal-sun-header' : '';
        let displayVal = pts > 0 ? pts : ((c.playedOnDay || c.hasMatchOnDay) ? '0' : '-');
        cellsHtml += `<td class="${cClass}${sunCls}">${displayVal}</td>`;
      });
      cellsHtml += `<td class="cal-total-col">${row.totalMonthPoints}</td>`;
      return `<tr>${cellsHtml}</tr>`;
    }).join('');
  }

  function syncCalendarModeUI(matrix) {
    const isCustom = appState.calendarMonthMode === 'custom';
    const btnSync = document.getElementById('btnCalModeSync');
    const btnCustom = document.getElementById('btnCalModeCustom');
    const wrap = document.getElementById('calCustomControlsWrap');
    const mIn = document.getElementById('calendarCustomMonthInput');
    if (btnSync) btnSync.classList.toggle('active', !isCustom);
    if (btnCustom) btnCustom.classList.toggle('active', isCustom);
    if (wrap) wrap.style.display = isCustom ? 'inline-flex' : 'none';
    const y = (matrix && matrix.year) || appState.calendarYear || 2026;
    const m = (matrix && matrix.month) || appState.calendarMonth || 11;
    if (mIn) mIn.value = `${y}-${String(m).padStart(2, '0')}`;
  }

  function setCalendarMonthMode(mode) {
    appState.calendarMonthMode = mode === 'custom' ? 'custom' : 'sync';
    syncCalendarModeUI();
    loadDashboardData();
  }

  function onCalendarCustomMonthPick(val) {
    if (!/^\d{4}-\d{2}$/.test(val || '')) return;
    appState.calendarMonthMode = 'custom';
    appState.calendarYear = parseInt(val.slice(0, 4), 10);
    appState.calendarMonth = parseInt(val.slice(5, 7), 10);
    syncCalendarModeUI();
    loadDashboardData();
  }

  function changeCalendarMonth(delta) {
    appState.calendarMonthMode = 'custom';
    appState.calendarMonth = (appState.calendarMonth || 11) + delta;
    if (appState.calendarMonth > 12) {
      appState.calendarMonth = 1;
      appState.calendarYear += 1;
    } else if (appState.calendarMonth < 1) {
      appState.calendarMonth = 12;
      appState.calendarYear -= 1;
    }
    syncCalendarModeUI();
    loadDashboardData();
  }

  // ========================================================================
  // 4D. CONTACT US LOGIC (PERMINTAAN #4)
  // ========================================================================
  function renderContactUs(contacts) {
    if (!contacts) return;
    appState.contacts = contacts;

    const elWA = document.getElementById('displayContactWA');
    const elWALink = document.getElementById('btnContactWALink');
    const elTG = document.getElementById('displayContactTG');
    const elTGLink = document.getElementById('btnContactTGLink');
    const elEmail = document.getElementById('displayContactEmail');
    const elEmailLink = document.getElementById('btnContactEmailLink');

    if (elWA) elWA.innerText = contacts.whatsapp;
    if (elWALink) elWALink.href = contacts.whatsappUrl;

    if (elTG) elTG.innerText = contacts.telegram;
    if (elTGLink) elTGLink.href = contacts.telegramUrl;

    if (elEmail) elEmail.innerText = contacts.email;
    if (elEmailLink) elEmailLink.href = 'mailto:' + contacts.email;
  }

  function copyContactEmail() {
    const email = appState.contacts ? appState.contacts.email : 'kevinhutomohardjoso@gmail.com';
    navigator.clipboard.writeText(email).then(() => {
      showToast('Alamat email disalin: ' + email, true);
    }).catch(() => {
      showToast('Gagal menyalin email otomatis.', false);
    });
  }

  function openEditContactModal() {
    if (appState.accessMode !== 'admin') {
      showToast('Hanya Admin yang dapat mengedit kontak.', false);
      openWelcomeGate();
      return;
    }

    const c = appState.contacts || { whatsapp: '081334023607', telegram: '081334023607', email: 'kevinhutomohardjoso@gmail.com' };
    document.getElementById('inputEditContactWA').value = c.whatsapp;
    document.getElementById('inputEditContactTG').value = c.telegram;
    document.getElementById('inputEditContactEmail').value = c.email;

    const m = document.getElementById('editContactModal');
    if (m) m.classList.add('active');
  }

  function submitEditContact(e) {
    e.preventDefault();
    const payload = {
      title: document.getElementById('displayHeaderTitle').innerText,
      subHeader: document.getElementById('displayHeaderSub').innerText,
      whatsapp: document.getElementById('inputEditContactWA').value.trim(),
      telegram: document.getElementById('inputEditContactTG').value.trim(),
      email: document.getElementById('inputEditContactEmail').value.trim(),
      myTeamName: (appState.data && appState.data.myTeam) ? appState.data.myTeam.teamName : 'JBR'
    };

    const btn = document.getElementById('btnSaveContact');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Informasi Kontak';
          if (res && res.success) {
            closeModal('editContactModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal menyimpan.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Informasi Kontak';
          showToast('Error: ' + err.toString(), false);
        })
        .updateTournamentSettings(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Informasi Kontak';
        closeModal('editContactModal');
        showToast('Kontak berhasil disimpan (Mode Demo)!', true);
        if (appState.contacts) {
          appState.contacts.whatsapp = payload.whatsapp;
          appState.contacts.telegram = payload.telegram;
          appState.contacts.email = payload.email;
          renderContactUs(appState.contacts);
        }
      }, 300);
    }
  }

  function renderMyTeamDashboard(myTeam) {
    if (!myTeam) return;

    // Update Quick Team Switcher Dropdown
    const selectElem = document.getElementById('myTeamActiveSelect');
    if (selectElem) {
      const list = myTeam.allTeamsList || [];
      if (list.length === 0) {
        selectElem.innerHTML = '<option value="">-- Belum ada tim --</option>';
      } else {
        selectElem.innerHTML = list.map(tName => 
          `<option value="${escapeHtml(tName)}" ${tName.toLowerCase() === String(myTeam.teamName || '').toLowerCase() ? 'selected' : ''}>${escapeHtml(tName)}</option>`
        ).join('');
      }
    }

    const activeFilter = getActiveMyTeamComparisonFilter();
    updateMyTeamComparisonHeaderAndControls(myTeam);

    // Render Player Chips
    const chipsContainer = document.getElementById('playerChipsContainer');
    if (chipsContainer) {
      const players = myTeam.players || [];
      if (players.length === 0) {
        chipsContainer.innerHTML = '<span style="font-size:12px; color:var(--text-muted);">Belum ada pemain terdaftar untuk tim ini.</span>';
      } else {
        chipsContainer.innerHTML = players.map(pName => `
          <button class="btn-player-chip ${pName === appState.activePlayerName ? 'active' : ''}" onclick="selectPlayerForAnalytics(this.dataset.player)" data-player="${escapeHtml(pName)}">
            <svg viewBox="0 0 24 24" class="player-chip-icon"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            <span>${escapeHtml(pName)}</span>
          </button>
        `).join('');
      }
    }

    // Tentukan pemain aktif jika belum terpilih
    const playersList = myTeam.players || [];
    if (playersList.length === 0) {
      appState.activePlayerName = '';
      selectPlayerForAnalytics('');
    } else if (!appState.activePlayerName || !playersList.includes(appState.activePlayerName)) {
      selectPlayerForAnalytics(playersList[0]);
    } else {
      selectPlayerForAnalytics(appState.activePlayerName);
    }

    // Render Tabel Perbandingan Semua Pemain (Permintaan #3)
    const filteredComparison = getFilteredPlayerComparison(myTeam, activeFilter);
    renderPlayerComparisonTable(filteredComparison);

    // Render 4-Player Roster Cards (1:1 My Team Reference)
    const cardsContainer = document.getElementById('myTeamPlayerCards');
    if (cardsContainer && myTeam.playerSummaries) {
      const summaries = Object.values(myTeam.playerSummaries);
      const roleBadges = [
        'bg-tag-purple-container text-on-tag-purple-container',
        'bg-info-container text-on-info-container',
        'bg-success-container text-on-success-container',
        'bg-dark-surface-container-high text-dark-on-surface'
      ];
      cardsContainer.innerHTML = summaries.slice(0, 4).map((ps, idx) => `
        <article onclick="selectPlayerForAnalytics('${escapeHtml(ps.playerName)}')" class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant hover:border-dark-primary p-5 flex flex-col justify-between gap-4 cursor-pointer transition duration-state-change">
          <div class="flex items-center justify-between">
            <span class="px-2.5 py-0.5 rounded-sm ${roleBadges[idx % roleBadges.length]} font-label text-label-sm">Pemain #${idx + 1}</span>
            <span class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">${ps.matchesPlayed || 0} Match</span>
          </div>
          <div>
            <h2 class="font-headline text-title-lg text-dark-on-surface truncate">${escapeHtml(ps.playerName)}</h2>
            <p class="font-body text-body-sm text-dark-on-surface-variant">${ps.matchesPlayed || 0} Ronde Dimainkan</p>
          </div>
          <div class="grid grid-cols-3 gap-2 pt-3 border-t border-dark-outline-variant">
            <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Kill</span><span class="font-title text-title-md text-dark-on-surface tabular-nums">${ps.totalKills || 0}</span></div>
            <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Assist</span><span class="font-title text-title-md text-dark-on-surface tabular-nums">${ps.totalAssists || 0}</span></div>
            <div><span class="font-label text-label-sm text-dark-on-surface-variant block">DMG</span><span class="font-title text-title-md text-dark-on-surface tabular-nums">${ps.totalDamage || ps.avgDamage || 0}</span></div>
          </div>
        </article>
      `).join('');
    }

    // Render Tabel Ringkasan Roster
    const overviewBody = document.getElementById('myTeamRosterOverviewBody');
    if (overviewBody && myTeam.playerSummaries) {
      overviewBody.innerHTML = Object.values(myTeam.playerSummaries).map(ps => `
        <tr style="cursor: pointer;" onclick="selectPlayerForAnalytics('${ps.playerName}')">
          <td><strong>${ps.playerName}</strong></td>
          <td style="text-align: center;"><span class="badge badge-silver">Aktif</span></td>
          <td style="text-align: center;">${ps.matchesPlayed}</td>
          <td style="text-align: center; color: #E5E5E5; font-weight: 700;">${ps.totalKills}</td>
        </tr>
      `).join('');
    }
  }

  function onSwitchMyTeamDropdown(newTeamName) {
    if (!newTeamName) return;
    appState.selectedMyTeam = newTeamName;
    appState.playerComparisonMode = 'sync';
    appState.playerComparisonRangeStart = '';
    appState.playerComparisonRangeEnd = '';
    appState.playerComparisonDateFilter = 'all';

    // Jika admin, simpan ke database Google Sheets lalu muat ulang agar tidak race-condition
    if (appState.accessMode === 'admin' && appState.adminToken && typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(() => loadDashboardData())
        .withFailureHandler(() => loadDashboardData())
        .setMyTeam(appState.adminToken, newTeamName);
      return;
    }

    if (typeof getDemoStore === 'function') {
      const store = getDemoStore();
      store.settings.myTeamName = newTeamName;
      saveDemoStore();
    }

    loadDashboardData();
  }

  function normalizeDateYMD(rawDate) {
    if (!rawDate) return '';
    if (rawDate instanceof Date) {
      const y = rawDate.getFullYear();
      const m = String(rawDate.getMonth() + 1).padStart(2, '0');
      const d = String(rawDate.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    const s = String(rawDate).trim();
    const m1 = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m1) {
      return `${m1[1]}-${String(m1[2]).padStart(2, '0')}-${String(m1[3]).padStart(2, '0')}`;
    }
    const m2 = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (m2) {
      return `${m2[3]}-${String(m2[2]).padStart(2, '0')}-${String(m2[1]).padStart(2, '0')}`;
    }
    const dObj = new Date(s);
    if (!isNaN(dObj.getTime())) {
      const y = dObj.getFullYear();
      const m = String(dObj.getMonth() + 1).padStart(2, '0');
      const d = String(dObj.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return s.substring(0, 10);
  }

  function getActiveMyTeamComparisonFilter() {
    if (appState.playerComparisonMode === 'range' && (appState.playerComparisonRangeStart || appState.playerComparisonRangeEnd)) {
      return {
        mode: 'range',
        start: appState.playerComparisonRangeStart || '',
        end: appState.playerComparisonRangeEnd || ''
      };
    }
    return appState.playerComparisonDateFilter || 'all';
  }

  function updateMyTeamComparisonHeaderAndControls(myTeam) {
    const isRange = appState.playerComparisonMode === 'range';
    const btnSync = document.getElementById('btnMyTeamModeSync');
    const btnRange = document.getElementById('btnMyTeamModeRange');
    const rangeWrap = document.getElementById('myTeamCustomRangeInputs');
    const sIn = document.getElementById('myTeamRangeStart');
    const eIn = document.getElementById('myTeamRangeEnd');

    if (btnSync) btnSync.classList.toggle('active', !isRange);
    if (btnRange) btnRange.classList.toggle('active', isRange);
    if (rangeWrap) rangeWrap.style.display = isRange ? 'inline-flex' : 'none';
    if (sIn) sIn.value = appState.playerComparisonRangeStart || '';
    if (eIn) eIn.value = appState.playerComparisonRangeEnd || '';

    const titleElem = document.getElementById('comparisonTableTitle');
    if (titleElem && myTeam) {
      if (isRange && (appState.playerComparisonRangeStart || appState.playerComparisonRangeEnd)) {
        const sLabel = appState.playerComparisonRangeStart || 'Awal';
        const eLabel = appState.playerComparisonRangeEnd || 'Akhir';
        titleElem.innerText = `Tabel Perbandingan Semua Pemain (${myTeam.teamName}) • Range: ${sLabel} s/d ${eLabel}`;
      } else if (appState.playerComparisonDateFilter && appState.playerComparisonDateFilter !== 'all') {
        titleElem.innerText = `Tabel Perbandingan Semua Pemain (${myTeam.teamName}) • Tanggal: ${appState.playerComparisonDateFilter}`;
      } else {
        const globalDesc = formatGlobalFilterReadableText(appState.globalFilter);
        titleElem.innerText = `Tabel Perbandingan Semua Pemain (${myTeam.teamName}) • Dashboard: ${globalDesc}`;
      }
    }
  }

  function setMyTeamDateMode(mode) {
    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    if (mode === 'range') {
      appState.playerComparisonMode = 'range';
      if ((!appState.playerComparisonRangeStart || !appState.playerComparisonRangeEnd) && myTeam && myTeam.playerSummaries) {
        const allDates = [];
        Object.values(myTeam.playerSummaries).forEach(ps => {
          (ps.matchHistory || []).forEach(m => {
            const ymd = normalizeDateYMD(m.date);
            if (ymd) allDates.push(ymd);
          });
        });
        if (allDates.length > 0) {
          allDates.sort();
          if (!appState.playerComparisonRangeStart) appState.playerComparisonRangeStart = allDates[0];
          if (!appState.playerComparisonRangeEnd) appState.playerComparisonRangeEnd = allDates[allDates.length - 1];
        }
      }
      if (appState.playerComparisonRangeStart || appState.playerComparisonRangeEnd) {
        appState.playerComparisonDateFilter = `${appState.playerComparisonRangeStart || ''}_${appState.playerComparisonRangeEnd || ''}`;
      }
    } else {
      appState.playerComparisonMode = 'sync';
      appState.playerComparisonDateFilter = 'all';
    }

    updateMyTeamComparisonHeaderAndControls(myTeam);
    if (myTeam) {
      const filteredList = getFilteredPlayerComparison(myTeam, getActiveMyTeamComparisonFilter());
      renderPlayerComparisonTable(filteredList);
    }
  }

  function onMyTeamRangeDateChange() {
    const sVal = (document.getElementById('myTeamRangeStart')?.value || '').trim();
    const eVal = (document.getElementById('myTeamRangeEnd')?.value || '').trim();
    if (sVal && eVal && sVal > eVal) {
      appState.playerComparisonRangeStart = eVal;
      appState.playerComparisonRangeEnd = sVal;
    } else {
      appState.playerComparisonRangeStart = sVal;
      appState.playerComparisonRangeEnd = eVal;
    }
    appState.playerComparisonMode = 'range';
    appState.playerComparisonDateFilter = (appState.playerComparisonRangeStart || appState.playerComparisonRangeEnd)
      ? `${appState.playerComparisonRangeStart || 'start'}_sd_${appState.playerComparisonRangeEnd || 'end'}`
      : 'all';

    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    updateMyTeamComparisonHeaderAndControls(myTeam);
    if (myTeam) {
      const filteredList = getFilteredPlayerComparison(myTeam, getActiveMyTeamComparisonFilter());
      renderPlayerComparisonTable(filteredList);
    }
  }

  function onPlayerComparisonCustomDateChange(dateVal) {
    if (!dateVal) {
      resetPlayerComparisonDateFilter();
      return;
    }
    appState.playerComparisonMode = 'range';
    appState.playerComparisonRangeStart = dateVal;
    appState.playerComparisonRangeEnd = dateVal;
    appState.playerComparisonDateFilter = dateVal;

    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    updateMyTeamComparisonHeaderAndControls(myTeam);
    if (!myTeam) return;

    const filteredList = getFilteredPlayerComparison(myTeam, dateVal);
    renderPlayerComparisonTable(filteredList);
  }

  function resetPlayerComparisonDateFilter() {
    setMyTeamDateMode('sync');
  }

  function getFilteredPlayerComparison(myTeam, selectedDate) {
    if (!myTeam || !myTeam.playerSummaries) {
      return (myTeam && myTeam.comparisonTable) ? myTeam.comparisonTable : [];
    }

    const summaries = myTeam.playerSummaries;
    const isRangeObj = selectedDate && typeof selectedDate === 'object' && selectedDate.mode === 'range';
    const isAll = !isRangeObj && (!selectedDate || selectedDate === 'all' || selectedDate === '');
    const targetYMD = (!isRangeObj && !isAll) ? normalizeDateYMD(selectedDate) : '';
    const rStart = isRangeObj ? (selectedDate.start ? normalizeDateYMD(selectedDate.start) : '') : '';
    const rEnd = isRangeObj ? (selectedDate.end ? normalizeDateYMD(selectedDate.end) : '') : '';

    const list = Object.values(summaries).map(ps => {
      let matches = ps.matchHistory || [];
      if (isRangeObj) {
        matches = matches.filter(m => {
          const ymd = normalizeDateYMD(m.date);
          if (!ymd) return false;
          if (rStart && ymd < rStart) return false;
          if (rEnd && ymd > rEnd) return false;
          return true;
        });
      } else if (!isAll) {
        matches = matches.filter(m => normalizeDateYMD(m.date) === targetYMD);
      }

      const matchesPlayed = matches.length;
      let totalKills = 0;
      let totalAssists = 0;
      let totalDamage = 0;
      let highestKills = 0;
      let highestDamage = 0;

      matches.forEach(m => {
        const k = Number(m.kill || 0);
        const a = Number(m.assist || 0);
        const d = Number(m.damage || 0);
        totalKills += k;
        totalAssists += a;
        totalDamage += d;
        if (k > highestKills) highestKills = k;
        if (d > highestDamage) highestDamage = d;
      });

      const avgKills = matchesPlayed > 0 ? Number((totalKills / matchesPlayed).toFixed(2)) : 0;
      const avgAssists = matchesPlayed > 0 ? Number((totalAssists / matchesPlayed).toFixed(2)) : 0;
      const avgDamage = matchesPlayed > 0 ? Math.round(totalDamage / matchesPlayed) : 0;

      return {
        playerName: ps.playerName,
        teamName: ps.teamName,
        role: ps.role || 'Anggota',
        matchesPlayed: matchesPlayed,
        totalKills: totalKills,
        avgKills: avgKills,
        totalAssists: totalAssists,
        avgAssists: avgAssists,
        totalDamage: totalDamage,
        avgDamage: avgDamage,
        highestKills: highestKills,
        highestDamage: highestDamage,
        killContribution: 0,
        assistContribution: 0,
        damageContribution: 0,
        teamContribution: 0
      };
    });

    const teamTotalKills = list.reduce((acc, p) => acc + p.totalKills, 0);
    const teamTotalAssists = list.reduce((acc, p) => acc + p.totalAssists, 0);
    const teamTotalDamage = list.reduce((acc, p) => acc + p.totalDamage, 0);

    list.forEach(p => {
      p.killContribution = teamTotalKills > 0 ? Number(((p.totalKills / teamTotalKills) * 100).toFixed(1)) : 0;
      p.assistContribution = teamTotalAssists > 0 ? Number(((p.totalAssists / teamTotalAssists) * 100).toFixed(1)) : 0;
      p.damageContribution = teamTotalDamage > 0 ? Number(((p.totalDamage / teamTotalDamage) * 100).toFixed(1)) : 0;

      // Kontribusi Tim Gabungan: Evaluasi dari SEMUA aspek (Kill, Assist, Damage)
      let activeAspects = 0;
      let sumAspects = 0;
      if (teamTotalKills > 0) { activeAspects++; sumAspects += p.killContribution; }
      if (teamTotalAssists > 0) { activeAspects++; sumAspects += p.assistContribution; }
      if (teamTotalDamage > 0) { activeAspects++; sumAspects += p.damageContribution; }
      p.teamContribution = activeAspects > 0 ? Number((sumAspects / activeAspects).toFixed(1)) : 0;
    });

    list.sort((a, b) => {
      if (b.totalKills !== a.totalKills) return b.totalKills - a.totalKills;
      return b.totalDamage - a.totalDamage;
    });

    list.forEach((p, idx) => { p.rank = idx + 1; });
    return list;
  }

  function renderPlayerComparisonTable(comparisonList) {
    const tbody = document.getElementById('playerComparisonTableBody');
    if (!tbody) return;

    if (!comparisonList || comparisonList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="11" style="text-align:center; padding:20px; color:var(--text-muted);">Belum ada data statistik pemain untuk tim ini pada pilihan tanggal tersebut.</td></tr>';
      return;
    }

    tbody.innerHTML = comparisonList.map((p, idx) => {
      const rankNum = idx + 1;
      const roleCls = p.role === 'Inti'
        ? 'bg-tag-purple-container text-on-tag-purple-container'
        : 'bg-dark-surface-container-high text-dark-on-surface-variant';

      return `
        <tr class="hover:bg-dark-surface-container-high transition duration-state-change cursor-pointer" onclick="selectPlayerForAnalytics('${p.playerName}')">
          <td class="py-2.5 px-3 text-center font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">${rankNum}</td>
          <td class="py-2.5 px-3 font-body text-body-md text-dark-on-surface font-medium">${escapeHtml(p.playerName)}</td>
          <td class="py-2.5 px-3 text-center"><span class="inline-flex items-center px-2 py-0.5 rounded-sm ${roleCls} font-label text-label-sm">${escapeHtml(p.role)}</span></td>
          <td class="py-2.5 px-3 text-center font-mono text-mono-sm text-dark-on-surface tabular-nums">${p.matchesPlayed}</td>
          <td class="py-2.5 px-3 text-center font-mono text-mono-sm text-dark-on-surface tabular-nums font-semibold">${p.totalKills}</td>
          <td class="py-2.5 px-3 text-center font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">${p.avgKills}</td>
          <td class="py-2.5 px-3 text-center font-mono text-mono-sm text-dark-on-surface tabular-nums font-semibold">${p.totalAssists}</td>
          <td class="py-2.5 px-3 text-center font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">${p.avgAssists}</td>
          <td class="py-2.5 px-3 text-center font-mono text-mono-sm text-dark-on-surface tabular-nums font-semibold">${p.totalDamage}</td>
          <td class="py-2.5 px-3 text-center font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">${p.avgDamage}</td>
          <td class="py-2.5 px-3 text-center">
            <div class="inline-flex flex-col items-center gap-1 min-w-[132px]">
              <div class="flex items-center justify-between w-full gap-2">
                <span class="px-2 py-0.5 rounded bg-dark-primary/15 text-dark-primary font-mono text-label-sm font-semibold tabular-nums">${p.teamContribution}%</span>
                <span class="font-mono text-[10px] text-dark-on-surface-variant tabular-nums">K ${p.killContribution}% · A ${p.assistContribution}% · D ${p.damageContribution}%</span>
              </div>
              <div class="w-full h-1 rounded-full bg-dark-surface-container-highest overflow-hidden">
                <div class="h-full rounded-full bg-dark-primary" style="width: ${Math.min(100, Math.max(0, Number(p.teamContribution) || 0))}%"></div>
              </div>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function selectPlayerForAnalytics(pName) {
    appState.activePlayerName = pName;

    // Update active state di chips
    document.querySelectorAll('.btn-player-chip').forEach(btn => {
      btn.classList.toggle('active', btn.innerText.includes(pName));
    });

    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    if (!myTeam || !myTeam.playerSummaries) return;

    const summary = myTeam.playerSummaries[pName] || {
      playerName: pName,
      matchesPlayed: 0,
      totalKills: 0,
      avgKills: 0,
      totalAssists: 0,
      avgAssists: 0,
      totalDamage: 0,
      avgDamage: 0,
      highestKills: 0,
      highestDamage: 0,
      matchHistory: []
    };

    // Update Kartu Statistik Overall Pemain
    const subTitle = document.getElementById('statPlayerNameSub');
    if (subTitle) subTitle.innerText = pName;

    const elMatches = document.getElementById('statPlayerMatches');
    if (elMatches) elMatches.innerText = `${summary.matchesPlayed} Match`;

    const elKills = document.getElementById('statPlayerKills');
    if (elKills) elKills.innerText = `${summary.totalKills} Kill (Avg: ${summary.avgKills})`;

    const elAssists = document.getElementById('statPlayerAssists');
    if (elAssists) elAssists.innerText = `${summary.totalAssists} Ast (Avg: ${summary.avgAssists})`;

    const elDamage = document.getElementById('statPlayerDamage');
    if (elDamage) elDamage.innerText = `${summary.totalDamage} DMG (Avg: ${summary.avgDamage})`;

    const chartTitle = document.getElementById('chartBoxTitle');
    if (chartTitle) chartTitle.innerText = `Grafik Performa ${pName} Per Match`;

    const logTitle = document.getElementById('playerLogTableTitle');
    if (logTitle) logTitle.innerText = `Riwayat Log Pertandingan ${pName}`;

    // Render Grafik & Tabel Log
    renderPlayerChart(summary, appState.activeChartMetric);
    renderPlayerMatchLogTable(summary.matchHistory || [], pName);
  }

  function switchChartMetric(metric) {
    appState.activeChartMetric = metric;

    document.querySelectorAll('.btn-chart-metric').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('onclick').includes(metric));
    });

    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    if (myTeam && myTeam.playerSummaries && appState.activePlayerName) {
      renderPlayerChart(myTeam.playerSummaries[appState.activePlayerName], metric);
    }
  }

  function createChartAreaGradient(ctx, topColor, bottomColor) {
    const grad = ctx.createLinearGradient(0, 0, 0, 270);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    return grad;
  }

  const playerChartCrosshairPlugin = {
    id: 'playerChartCrosshairPlugin',
    beforeDatasetsDraw(chart) {
      const active = chart.tooltip && chart.tooltip.getActiveElements ? chart.tooltip.getActiveElements() : [];
      if (!active || active.length === 0) return;
      const x = active[0].element.x;
      const { top, bottom } = chart.chartArea;
      const ctx = chart.ctx;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(142, 216, 248, 0.55)';
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
      ctx.restore();
    }
  };

  function updatePlayerChartInsights(history, focusIdx) {
    const chipsEl = document.getElementById('playerChartInsightChips');
    const hintEl = document.getElementById('playerChartFocusHint');
    if (!chipsEl) return;

    if (!history || history.length === 0) {
      chipsEl.innerHTML = '<span class="chart-insight-chip"><span class="chart-insight-dot" style="background:#FF6B2B;"></span>Peak Kill: -</span>';
      if (hintEl) hintEl.innerText = 'Belum ada data match tersedia';
      return;
    }

    let bestKill = history[0];
    let bestDmg = history[0];
    history.forEach(m => {
      if ((m.kill || 0) > (bestKill.kill || 0)) bestKill = m;
      if ((m.damage || 0) > (bestDmg.damage || 0)) bestDmg = m;
    });

    chipsEl.innerHTML = `
      <span class="chart-insight-chip"><span class="chart-insight-dot" style="background:#DAF1DE;"></span>Peak Kill: Match ${bestKill.matchKe} (${bestKill.kill})</span>
      <span class="chart-insight-chip"><span class="chart-insight-dot" style="background:#8EB69B;"></span>Avg DMG: ${Math.round(history.reduce((s, r) => s + (r.damage || 0), 0) / history.length)}</span>
      <span class="chart-insight-chip"><span class="chart-insight-dot" style="background:#235347;"></span>Peak DMG: Match ${bestDmg.matchKe} (${bestDmg.damage})</span>
    `;

    if (hintEl) {
      if (typeof focusIdx === 'number' && history[focusIdx]) {
        const m = history[focusIdx];
        hintEl.innerText = `Terpilih: Match ${m.matchKe} (${m.date}) • ${m.kill} K / ${m.assist} A / ${m.damage} DMG`;
      } else {
        hintEl.innerText = 'Klik titik ronde untuk sorot detail log match';
      }
    }
  }

  function highlightMatchRowFromChart(matchKe) {
    const rows = document.querySelectorAll('#playerMatchLogTableBody tr');
    rows.forEach(r => r.classList.remove('row-chart-flash'));
    const targetRow = document.querySelector(`#playerMatchLogTableBody tr[data-match-ke="${matchKe}"]`);
    if (targetRow) {
      targetRow.classList.add('row-chart-flash');
      targetRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setTimeout(() => targetRow.classList.remove('row-chart-flash'), 2400);
    }
  }

  function renderPlayerChart(playerSummary, metric) {
    const canvas = document.getElementById('playerPerformanceChart');
    if (!canvas) return;

    if (appState.playerChartInstance) {
      appState.playerChartInstance.destroy();
      appState.playerChartInstance = null;
    }

    const history = (playerSummary && playerSummary.matchHistory) ? playerSummary.matchHistory : [];
    updatePlayerChartInsights(history);

    if (history.length === 0) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = '13px -apple-system, BlinkMacSystemFont, SF Pro Text, sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'center';
      ctx.fillText('Belum ada riwayat match yang dicatat untuk pemain ini.', canvas.width / 2, 130);
      return;
    }

    const activeTheme = document.documentElement.getAttribute('data-theme') || appState.theme || 'amoled';
    const isLight = activeTheme === 'light';
    const pointStroke = isLight ? '#FFFFFF' : (activeTheme === 'dark' ? '#102B46' : '#060E17');
    const gridColor = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(142, 216, 248, 0.11)';
    const tickColor = isLight ? '#475569' : '#94B8D4';
    const legendColor = isLight ? '#0F172A' : '#E2F1FF';

    const labels = history.map(m => 'Match ' + m.matchKe);
    const kills = history.map(m => m.kill);
    const assists = history.map(m => m.assist);
    const damages = history.map(m => m.damage);
    const ctx = canvas.getContext('2d');

    const datasets = [];

    if (metric === 'all' || metric === 'kill') {
      datasets.push({
        label: 'Kill',
        data: kills,
        borderColor: '#DAF1DE',
        backgroundColor: createChartAreaGradient(ctx, 'rgba(218, 241, 222, 0.22)', 'rgba(218, 241, 222, 0.00)'),
        borderWidth: 2,
        tension: 0,
        fill: true,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHitRadius: 12,
        pointBackgroundColor: '#DAF1DE',
        pointBorderColor: '#DAF1DE',
        pointBorderWidth: 2.5,
        yAxisID: 'y'
      });
    }

    if (metric === 'all' || metric === 'assist') {
      datasets.push({
        label: 'Assist',
        data: assists,
        borderColor: '#8EB69B',
        backgroundColor: createChartAreaGradient(ctx, 'rgba(142, 182, 155, 0.20)', 'rgba(142, 182, 155, 0.00)'),
        borderWidth: 2,
        tension: 0,
        fill: true,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHitRadius: 12,
        pointBackgroundColor: '#8EB69B',
        pointBorderColor: '#8EB69B',
        pointBorderWidth: 2.5,
        yAxisID: 'y'
      });
    }

    if (metric === 'all' || metric === 'damage') {
      const dmgColor = '#235347';
      datasets.push({
        label: 'Damage',
        data: damages,
        borderColor: dmgColor,
        backgroundColor: createChartAreaGradient(ctx, 'rgba(35, 83, 71, 0.28)', 'rgba(35, 83, 71, 0.00)'),
        borderWidth: 2,
        borderDash: metric === 'all' ? [4, 3] : [],
        tension: 0,
        fill: metric === 'damage' || metric === 'all',
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHitRadius: 12,
        pointBackgroundColor: '#FAFAFA',
        pointBorderColor: dmgColor,
        pointBorderWidth: 2.5,
        yAxisID: (metric === 'damage') ? 'y' : 'y1'
      });
    }

    if (typeof Chart !== 'undefined') {
      appState.playerChartInstance = new Chart(canvas, {
        type: 'line',
        data: {
          labels: labels,
          datasets: datasets
        },
        plugins: [playerChartCrosshairPlugin],
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 480, easing: 'easeOutQuart' },
          interaction: {
            mode: 'index',
            intersect: false
          },
          onClick: (evt, elements) => {
            if (elements && elements.length > 0) {
              const idx = elements[0].index;
              updatePlayerChartInsights(history, idx);
              if (history[idx]) highlightMatchRowFromChart(history[idx].matchKe);
            }
          },
          onHover: (evt, elements) => {
            canvas.style.cursor = (elements && elements.length > 0) ? 'pointer' : 'default';
          },
          plugins: {
            legend: {
              position: 'top',
              align: 'end',
              labels: {
                usePointStyle: true,
                pointStyle: 'circle',
                boxWidth: 8,
                boxHeight: 8,
                padding: 16,
                color: legendColor,
                font: { family: '-apple-system, BlinkMacSystemFont, SF Pro Text', size: 12, weight: '400' }
              }
            },
            tooltip: {
              padding: 12,
              backgroundColor: isLight ? '#181A20' : '#171717',
              borderColor: '#262626',
              borderWidth: 1,
              cornerRadius: 6,
              usePointStyle: true,
              titleColor: '#FAFAFA',
              bodyColor: '#D4D6DF',
              footerColor: '#8B90A0',
              titleFont: { family: '"-apple-system, BlinkMacSystemFont, SF Pro Text", sans-serif', size: 12, weight: '400' },
              bodyFont: { family: '"SF Mono", ui-monospace, Menlo, monospace', size: 11.5, weight: '400' },
              footerFont: { family: '"-apple-system, BlinkMacSystemFont, SF Pro Text", sans-serif', size: 11, weight: '400' },
              callbacks: {
                title: (items) => {
                  if (!items || !items.length) return '';
                  const m = history[items[0].dataIndex];
                  return m ? `Match ${m.matchKe} • ${m.date}` : items[0].label;
                },
                label: (ctxItem) => {
                  const lbl = ctxItem.dataset.label || '';
                  const val = ctxItem.parsed.y;
                  if (lbl === 'Damage') return ` Damage: ${val} DMG`;
                  return ` ${lbl}: ${val}`;
                },
                footer: (items) => {
                  if (!items || !items.length) return '';
                  const m = history[items[0].dataIndex];
                  if (!m) return '';
                  const eff = m.kill > 0 ? Math.round(m.damage / m.kill) + ' DMG/Kill' : m.damage + ' DMG (0 Kill)';
                  return `Efisiensi: ${eff}  •  Klik untuk sorot log`;
                }
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: tickColor, font: { family: '-apple-system, BlinkMacSystemFont, SF Pro Text', size: 11, weight: '400' } }
            },
            y: {
              beginAtZero: true,
              grid: { color: gridColor, tickLength: 0 },
              border: { display: false, dash: [4, 4] },
              ticks: { color: tickColor, precision: 0, font: { family: '-apple-system, BlinkMacSystemFont, SF Pro Text', size: 11, weight: '400' } }
            },
            ...(metric === 'all' ? {
              y1: {
                beginAtZero: true,
                position: 'right',
                grid: { drawOnChartArea: false },
                border: { display: false },
                ticks: {
                  color: tickColor,
                  font: { family: '-apple-system, BlinkMacSystemFont, SF Pro Text', size: 11, weight: '400' },
                  callback: val => val + ' dmg'
                }
              }
            } : {})
          }
        }
      });
    }
  }

  function renderPlayerMatchLogTable(history, playerName) {
    const tbody = document.getElementById('playerMatchLogTableBody');
    if (!tbody) return;

    const isAdmin = isAdminSession();
    const colCount = isAdmin ? 8 : 7;

    if (!history || history.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${colCount}" style="text-align:center; padding:20px; color:var(--text-muted);">Belum ada log pertandingan untuk pemain ini.</td></tr>`;
      return;
    }

    const sorted = [...history].sort((a, b) => b.matchKe - a.matchKe);
    tbody.innerHTML = sorted.map(m => {
      const efficiency = m.kill > 0 ? (m.damage / m.kill).toFixed(0) + ' DMG/Kill' : '-';
      return `
        <tr data-match-ke="${m.matchKe}">
          <td>Match ${m.matchKe}</td>
          <td>${escapeHtml(m.date)}</td>
          <td>${escapeHtml(playerName)}</td>
          <td style="text-align:center; color:var(--c-emerald-text);">${m.kill}</td>
          <td style="text-align:center; color:var(--c-emerald-sub);">${m.assist}</td>
          <td style="text-align:center; color:var(--c-emerald-sub);">${m.damage}</td>
          <td style="text-align:center; color:var(--text-muted); font-size:12px;">${efficiency}</td>
          <td class="admin-only-btn" style="text-align:center; ${isAdmin ? '' : 'display:none;'}">
            <button type="button" class="btn-action-icon primary"
              data-player="${escapeHtml(playerName)}"
              data-stat-id="${escapeHtml(m.statId || '')}"
              data-match-ke="${m.matchKe}"
              data-date="${escapeHtml(m.date || '')}"
              onclick="openRevisePlayerStatFromRow(this)"
              title="Revisi statistik match ini">
              <svg viewBox="0 0 24 24"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              <span>Revisi</span>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // Modal Actions: Input Match Pemain
    
  // ========================================================================
  // HELPER BERSAMA EKSPOR TABEL KE PNG / PDF DENGAN PILIHAN TEMA
  // ========================================================================
  async function exportTableContainerVisual(cfg, exportTheme) {
    if (!exportTheme) {
      openExportThemeModal(cfg.actionKey, cfg.modalLabel);
      return;
    }
    const target = typeof cfg.targetResolver === 'function'
      ? cfg.targetResolver()
      : document.querySelector(cfg.targetSelector);
    if (!target) return;
    if (typeof html2canvas === 'undefined') {
      showToast('Library html2canvas belum dimuat!', false);
      return;
    }

    showToast(`Sedang membuat ${cfg.format.toUpperCase()} ${cfg.label} (${exportTheme.toUpperCase()})...`, true);

    const wrapper = target.querySelector(cfg.wrapperSelector);
    const table = (cfg.tableSelector && target.querySelector(cfg.tableSelector)) || target.querySelector('table');
    const stickyCols = cfg.isMatrix ? target.querySelectorAll('.team-name-col') : [];

    const origTargetWidth = target.style.width;
    const origTargetMaxWidth = target.style.maxWidth;
    const origTargetOverflow = target.style.overflow;
    const origWrapperOverflow = wrapper ? wrapper.style.overflow : '';
    const origWrapperOverflowX = wrapper ? wrapper.style.overflowX : '';
    const origWrapperWidth = wrapper ? wrapper.style.width : '';
    const origWrapperMaxWidth = wrapper ? wrapper.style.maxWidth : '';
    const origWrapperScrollLeft = wrapper ? wrapper.scrollLeft : 0;

    const fullTableWidth = table ? Math.max(table.scrollWidth, table.offsetWidth, cfg.minWidth) : cfg.minWidth;
    const exportWidth = fullTableWidth + 60;

    try {
      target.style.width = exportWidth + 'px';
      target.style.maxWidth = 'none';
      target.style.overflow = 'visible';

      if (wrapper) {
        wrapper.style.overflow = 'visible';
        wrapper.style.overflowX = 'visible';
        wrapper.style.width = fullTableWidth + 'px';
        wrapper.style.maxWidth = 'none';
        wrapper.scrollLeft = 0;
      }

      stickyCols.forEach(col => {
        col.dataset.origPos = col.style.position;
        col.style.position = 'static';
      });

      const canvas = await captureElementWithExportTheme(target, {
        scale: cfg.format === 'png' ? cfg.scalePng : 2,
        useCORS: true,
        logging: false,
        width: exportWidth,
        windowWidth: exportWidth + 100,
        scrollX: 0,
        scrollY: 0,
        ignoreElements: (el) => el.classList && (el.classList.contains('btn-ui') || (cfg.ignoreCompFilter && el.classList.contains('comp-filter-ui')))
      }, exportTheme);

      const fileName = cfg.getFilename(exportTheme);
      if (cfg.format === 'png') {
        const a = document.createElement('a');
        a.download = fileName;
        a.href = canvas.toDataURL('image/png');
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        const imgData = canvas.toDataURL('image/jpeg', 0.95);
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('landscape', 'mm', 'a4');
        const pW = pdf.internal.pageSize.getWidth();
        const pH = pdf.internal.pageSize.getHeight();
        const ratio = canvas.width / canvas.height;
        let rW = pW - 20;
        let rH = rW / ratio;
        if (rH > pH - 20) {
          rH = pH - 20;
          rW = rH * ratio;
        }
        pdf.addImage(imgData, 'JPEG', (pW - rW) / 2, 10, rW, rH);
        pdf.save(fileName);
      }

      showToast(`${cfg.label} (${exportTheme.toUpperCase()}) berhasil diunduh!`, true);
    } catch (e) {
      console.error(e);
      showToast(`Gagal ekspor ${cfg.format.toUpperCase()}: ` + e.toString(), false);
    } finally {
      target.style.width = origTargetWidth;
      target.style.maxWidth = origTargetMaxWidth;
      target.style.overflow = origTargetOverflow;
      if (wrapper) {
        wrapper.style.overflow = origWrapperOverflow;
        wrapper.style.overflowX = origWrapperOverflowX;
        wrapper.style.width = origWrapperWidth;
        wrapper.style.maxWidth = origWrapperMaxWidth;
        wrapper.scrollLeft = origWrapperScrollLeft;
      }
      stickyCols.forEach(col => {
        col.style.position = col.dataset.origPos || '';
      });
    }
  }

  // ========================================================================
  // EKSPOR MATRIX KALENDER KE PNG & PDF (PERMINTAAN #1)
  // ========================================================================
  async function exportCalendarMatrixPNG(exportTheme) {
    const monthLabel = (document.getElementById('calendarCurrentMonthLabel')?.innerText || 'Bulan').replace(/\s+/g, '_');
    return exportTableContainerVisual({
      actionKey: 'calendarPNG',
      modalLabel: 'Matrix Kalender (PNG)',
      format: 'png',
      label: 'PNG Matrix Kalender',
      targetSelector: '#view-calendar .table-box',
      wrapperSelector: '.calendar-matrix-wrapper',
      tableSelector: '.calendar-matrix-table',
      minWidth: 1380,
      scalePng: 2,
      isMatrix: true,
      ignoreCompFilter: false,
      getFilename: (th) => `Matrix_Kalender_${monthLabel}_${th}_${new Date().toISOString().substring(0, 10)}.png`
    }, exportTheme);
  }

  async function exportCalendarMatrixPDF(exportTheme) {
    const monthLabel = (document.getElementById('calendarCurrentMonthLabel')?.innerText || 'Bulan').replace(/\s+/g, '_');
    return exportTableContainerVisual({
      actionKey: 'calendarPDF',
      modalLabel: 'Matrix Kalender (PDF)',
      format: 'pdf',
      label: 'PDF Matrix Kalender',
      targetSelector: '#view-calendar .table-box',
      wrapperSelector: '.calendar-matrix-wrapper',
      tableSelector: '.calendar-matrix-table',
      minWidth: 1380,
      scalePng: 2,
      isMatrix: true,
      ignoreCompFilter: false,
      getFilename: (th) => `Matrix_Kalender_${monthLabel}_${th}_${new Date().toISOString().substring(0, 10)}.pdf`
    }, exportTheme);
  }

  // ========================================================================
  // EKSPOR TABEL PERBANDINGAN SEMUA PEMAIN KE PNG & PDF (PERMINTAAN #4)
  // ========================================================================
  async function exportPlayerComparisonPNG(exportTheme) {
    const filterPart = (appState.playerComparisonDateFilter && appState.playerComparisonDateFilter !== 'all')
      ? `_${appState.playerComparisonDateFilter}`
      : '_Total';
    return exportTableContainerVisual({
      actionKey: 'playerCompPNG',
      modalLabel: 'Komparasi Pemain (PNG)',
      format: 'png',
      label: 'PNG Tabel Komparasi',
      targetResolver: () => document.querySelector('#comparisonTableTitle')?.closest('.table-box'),
      wrapperSelector: '.table-wrapper',
      tableSelector: '.pubg-clean-table',
      minWidth: 1050,
      scalePng: 2.2,
      isMatrix: false,
      ignoreCompFilter: true,
      getFilename: (th) => `Komparasi_Pemain${filterPart}_${th}_${new Date().toISOString().substring(0, 10)}.png`
    }, exportTheme);
  }

  async function exportPlayerComparisonPDF(exportTheme) {
    const filterPart = (appState.playerComparisonDateFilter && appState.playerComparisonDateFilter !== 'all')
      ? `_${appState.playerComparisonDateFilter}`
      : '_Total';
    return exportTableContainerVisual({
      actionKey: 'playerCompPDF',
      modalLabel: 'Komparasi Pemain (PDF)',
      format: 'pdf',
      label: 'PDF Tabel Komparasi',
      targetResolver: () => document.querySelector('#comparisonTableTitle')?.closest('.table-box'),
      wrapperSelector: '.table-wrapper',
      tableSelector: '.pubg-clean-table',
      minWidth: 1050,
      scalePng: 2,
      isMatrix: false,
      ignoreCompFilter: true,
      getFilename: (th) => `Komparasi_Pemain${filterPart}_${th}_${new Date().toISOString().substring(0, 10)}.pdf`
    }, exportTheme);
  }

    function openAddPlayerStatModal() {
    if (appState.accessMode !== 'admin') {
      showToast('Silakan login sebagai Admin terlebih dahulu untuk input performa pemain.', false);
      openWelcomeGate();
      const form = document.getElementById('gateAdminForm');
      if (form) form.style.display = 'block';
      return;
    }

    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    const teamName = myTeam ? myTeam.teamName : (appState.selectedMyTeam || 'JBR');

    const lbl = document.getElementById('labelPlayerTeamName');
    if (lbl) lbl.innerText = teamName;

    const select = document.getElementById('inputPlayerStatName');
    if (select) {
      const rosterList = (myTeam && myTeam.players && myTeam.players.length > 0) ? myTeam.players : ['Zuxxy', 'Luxxy', 'Ryzen', 'Genfos'];
      select.innerHTML = '<option value="">-- Pilih Pemain Roster --</option>' + 
        rosterList.map(p => `<option value="${p}">${p}</option>`).join('');
    }

    const customInput = document.getElementById('inputCustomPlayerName');
    if (customInput) customInput.value = '';

    const todayStr = getLocalTodayYmd();
    const nextMatchKe = getNextMatchKeNumber(todayStr);
    const elMatchKe = document.getElementById('inputPlayerMatchKe');
    if (elMatchKe) elMatchKe.value = nextMatchKe;

    const elDate = document.getElementById('inputPlayerMatchDate');
    if (elDate) elDate.value = todayStr;

    const elK = document.getElementById('inputPlayerKill');
    if (elK) elK.value = 0;

    const elA = document.getElementById('inputPlayerAssist');
    if (elA) elA.value = 0;

    const elD = document.getElementById('inputPlayerDamage');
    if (elD) elD.value = 0;

    const m = document.getElementById('addPlayerStatModal');
    if (m) {
      m.classList.add('active');
    } else {
      showToast('Modal form sedang dimuat...', false);
    }
  }

  function submitPlayerStat(e) {
    e.preventDefault();
    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    const teamName = myTeam ? myTeam.teamName : (appState.selectedMyTeam || 'JBR');
    
    const selectVal = document.getElementById('inputPlayerStatName').value;
    const customVal = document.getElementById('inputCustomPlayerName').value.trim();
    const playerName = customVal || selectVal;

    if (!playerName) {
      showToast('Harap pilih atau ketik nama pemain!', false);
      return;
    }

    const payload = {
      matchKe: Number(document.getElementById('inputPlayerMatchKe').value),
      date: document.getElementById('inputPlayerMatchDate').value,
      teamName: teamName,
      playerName: playerName,
      kill: Number(document.getElementById('inputPlayerKill').value || 0),
      assist: Number(document.getElementById('inputPlayerAssist').value || 0),
      damage: Number(document.getElementById('inputPlayerDamage').value || 0),
      recordedBy: appState.adminUser ? appState.adminUser.username : 'admin'
    };

    const btn = document.getElementById('btnSavePlayerStat');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Performa';
          if (res && res.success) {
            closeModal('addPlayerStatModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal menyimpan.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Performa';
          showToast('Error: ' + err.toString(), false);
        })
        .addPlayerStat(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Performa';
        const store = getDemoStore();
        const sid = 'PS' + Date.now().toString().slice(-6);
        store.playerStats.push({
          statId: sid,
          matchKe: payload.matchKe,
          date: payload.date,
          teamName: payload.teamName,
          playerName: payload.playerName,
          kill: payload.kill,
          assist: payload.assist,
          damage: payload.damage
        });
        const foundTeam = store.teams.find(t => t.teamName.toLowerCase() === payload.teamName.toLowerCase());
        if (foundTeam) {
          const allRoster = [...(foundTeam.inti || []), ...(foundTeam.cadangan || [])];
          if (!allRoster.some(p => String(p).trim().toLowerCase() === payload.playerName.toLowerCase())) {
            const emptyIdx = (foundTeam.cadangan || []).findIndex(p => !p || p === '-');
            if (emptyIdx !== -1) foundTeam.cadangan[emptyIdx] = payload.playerName;
          }
        }
        saveDemoStore();
        closeModal('addPlayerStatModal');
        showToast(`Statistik ${payload.playerName} Match ${payload.matchKe} disimpan! (Demo)`, true);
        loadDashboardData();
      }, 250);
    }
  }

  function openSelectMyTeamModal() {
    if (appState.accessMode !== 'admin') {
      showToast('Hanya Admin yang dapat mengubah tim utama.', false);
      openWelcomeGate();
      return;
    }
    const m = document.getElementById('selectMyTeamModal');
    if (m) m.classList.add('active');
  }

  function submitSetMyTeam(e) {
    e.preventDefault();
    const newTeam = document.getElementById('selectMyTeamOption').value;
    const btn = document.getElementById('btnSaveSetMyTeam');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Terapkan Tim Utama';
          if (res && res.success) {
            closeModal('selectMyTeamModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal mengubah.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Terapkan Tim Utama';
          showToast('Error: ' + err.toString(), false);
        })
        .setMyTeam(appState.adminToken, newTeam);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Terapkan Tim Utama';
        closeModal('selectMyTeamModal');
        showToast(`Tim utama diubah menjadi: ${newTeam} (Demo)`, true);
      }, 300);
    }
  }

  // 5. FILTER PERIODE & SORT
  // ========================================================================
  function setPeriodFilter(p) {
    appState.period = p;
    appState.startDate = '';
    appState.endDate = '';

    document.querySelectorAll('.period-buttons-cluster .btn-period').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-period') === p);
    });

    loadDashboardData();
  }

  function toggleCustomDateInput(isChecked) {
    const box = document.getElementById('customDateRangeBox');
    if (box) box.classList.toggle('visible', isChecked);
    if (!isChecked) {
      appState.startDate = '';
      appState.endDate = '';
      loadDashboardData();
    }
  }

  function applyCustomDateFilter() {
    const s = document.getElementById('dateRangeStart').value;
    const e = document.getElementById('dateRangeEnd').value;

    if (!s || !e) {
      showToast('Harap pilih kedua tanggal!', false);
      return;
    }

    if (s > e) {
      showToast('Tanggal awal tidak boleh lebih besar dari tanggal akhir!', false);
      return;
    }

    appState.startDate = s;
    appState.endDate = e;
    appState.period = 'custom';

    document.querySelectorAll('.period-buttons-cluster .btn-period').forEach(btn => btn.classList.remove('active'));
    loadDashboardData();
  }

  function resetCustomDateFilter() {
    const cb = document.getElementById('cbCustomDateRange');
    if (cb) cb.checked = false;
    toggleCustomDateInput(false);
    setPeriodFilter('all');
  }

  function handleSortChange(val) {
    appState.sortField = val;
    if (appState.data && appState.data.leaderboard) {
      renderLeaderboardTables(appState.data.leaderboard);
    }
  }

  // ========================================================================
  // 6. ADMIN MODAL ACTIONS
  // ========================================================================
  // Helper Global Buka & Tutup Modal
  function openModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) {
      m.classList.remove('closing');
      m.classList.add('active');
    }
  }

  function closeModal(id) {
    if (id === 'welcomeGateModal' && appState.accessMode !== 'admin' && appState.accessMode !== 'guest') {
      // Pilihan mode akses (Admin atau Viewer/Tamu) wajib dipilih dan tidak dapat di-skip
      return;
    }
    const m = document.getElementById(id);
    if (!m) return;

    // Jika modal login/welcome gate ditutup, berikan efek transisi pembuka mulus ke workspace dashboard
    if (id === 'welcomeGateModal') {
      const mc = document.querySelector('.main-content');
      if (mc) {
        mc.classList.remove('portal-reveal-enter');
        void mc.offsetWidth; // Reflow
        mc.classList.add('portal-reveal-enter');
        setTimeout(() => mc.classList.remove('portal-reveal-enter'), 400);
      }
    }

    m.classList.add('closing');
    setTimeout(() => {
      m.classList.remove('active', 'closing');
    }, 200);
  }

  // A. Tambah Match (Permintaan #1: Otomatis Poin 0 Tanpa Checkbox)
  function openAddMatchModal() {
    if (appState.accessMode !== 'admin') {
      showToast('Hanya Admin yang dapat menambahkan match.', false);
      openWelcomeGate();
      return;
    }

    const todayStr = getLocalTodayYmd();
    const nextMatchKe = getNextMatchKeNumber(todayStr);
    document.getElementById('inputMatchKe').value = nextMatchKe;
    document.getElementById('inputMatchDate').value = todayStr;

    const m = document.getElementById('addMatchModal');
    if (m) m.classList.add('active');
  }

    function submitSimpleMatch(e) {
    e.preventDefault();
    const matchKe = document.getElementById('inputMatchKe').value;
    const matchDate = document.getElementById('inputMatchDate').value;

    const cTeam = document.getElementById('selectChickenTeam').value;
    const rTeam = document.getElementById('selectRunnerUpTeam').value;
    const t3Team = document.getElementById('selectTop3Team').value;

    if (cTeam && rTeam && rTeam === cTeam) {
      showToast('Tim Juara 2 tidak boleh sama dengan Juara 1!', false);
      return;
    }
    if (t3Team && ((cTeam && t3Team === cTeam) || (rTeam && t3Team === rTeam))) {
      showToast('Tim Juara 3 tidak boleh sama dengan Juara 1 atau 2!', false);
      return;
    }

    const payload = {
      matchKe: matchKe,
      date: matchDate,
      chickenTeam: cTeam || "",
      runnerUpTeam: rTeam || "",
      top3Team: t3Team || "",
      recordedBy: appState.adminUser ? appState.adminUser.username : 'admin'
    };

    const btn = document.getElementById('btnSaveMatch');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Match';
          if (res && res.success) {
            closeModal('addMatchModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal menyimpan.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Match';
          showToast('Error: ' + err.toString(), false);
        })
        .addMatchResult(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Match';
        const store = getDemoStore();
        const mKe = Number(matchKe) || 1;
        const mMonth = String(matchDate || '').slice(0, 7);
        store.matches = store.matches.filter(m => !(Number(m.matchKe) === mKe && String(m.date || '').slice(0, 7) === mMonth));
        store.matches.push({
          matchKe: mKe,
          date: matchDate,
          chickenTeam: payload.chickenTeam,
          top2Team: payload.runnerUpTeam || '-',
          top3Team: payload.top3Team || '-',
          totalTeams: store.teams.length
        });
        saveDemoStore();
        closeModal('addMatchModal');
        showToast(`Match ke-${matchKe} berhasil disimpan! Tim lain otomatis 0 poin. (Demo)`, true);
        loadDashboardData();
      }, 250);
    }
  }

  // B. Edit Header Turnamen
  function openEditHeaderModal() {
    if (appState.accessMode !== 'admin') {
      showToast('Hanya Admin yang dapat mengedit header turnamen.', false);
      openWelcomeGate();
      return;
    }

    document.getElementById('inputEditMainTitle').value = document.getElementById('displayHeaderTitle').innerText;
    document.getElementById('inputEditSubTitle').value = document.getElementById('displayHeaderSub').innerText;

    const m = document.getElementById('editHeaderModal');
    if (m) m.classList.add('active');
  }

  function submitEditHeader(e) {
    e.preventDefault();
    const newTitle = document.getElementById('inputEditMainTitle').value.trim();
    const newSub = document.getElementById('inputEditSubTitle').value.trim();
    const btn = document.getElementById('btnSaveHeader');

    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Perubahan';
          if (res && res.success) {
            document.getElementById('displayHeaderTitle').innerText = newTitle;
            document.getElementById('displayHeaderSub').innerText = newSub;
            closeModal('editHeaderModal');
            showToast('Judul turnamen berhasil diperbarui!', true);
          } else {
            showToast(res ? res.message : 'Gagal memperbarui.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Perubahan';
          showToast('Error: ' + err.toString(), false);
        })
        .updateTournamentHeader(appState.adminToken, newTitle, newSub);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Perubahan';
        const store = getDemoStore();
        store.settings.title = newTitle;
        store.settings.subHeader = newSub;
        saveDemoStore();
        document.getElementById('displayHeaderTitle').innerText = newTitle;
        document.getElementById('displayHeaderSub').innerText = newSub;
        closeModal('editHeaderModal');
        showToast('Judul turnamen berhasil disimpan (Demo)!', true);
      }, 250);
    }
  }

  // C. Edit Roster Tim (Tanpa Tag Tim)
  function openEditRosterModal(teamName) {
    if (appState.accessMode !== 'admin') {
      showToast('Hanya Admin yang dapat mengedit roster.', false);
      openWelcomeGate();
      return;
    }

    const team = (appState.data && appState.data.teams) ? appState.data.teams.find(t => t.teamName === teamName) : null;
    if (!team) return;

    document.getElementById('editRosterTeamId').value = team.teamId || team.teamName;
    document.getElementById('editRosterOldName').value = team.teamName;
    document.getElementById('editRosterTeamName').value = team.teamName;

    const inti = team.inti || ["", "", "", ""];
    const cad = team.cadangan || ["", "", "", ""];

    document.getElementById('rosterInti1').value = inti[0] !== '-' ? inti[0] : '';
    document.getElementById('rosterInti2').value = inti[1] !== '-' ? inti[1] : '';
    document.getElementById('rosterInti3').value = inti[2] !== '-' ? inti[2] : '';
    document.getElementById('rosterInti4').value = inti[3] !== '-' ? inti[3] : '';

    document.getElementById('rosterCad1').value = cad[0] !== '-' ? cad[0] : '';
    document.getElementById('rosterCad2').value = cad[1] !== '-' ? cad[1] : '';
    document.getElementById('rosterCad3').value = cad[2] !== '-' ? cad[2] : '';
    document.getElementById('rosterCad4').value = cad[3] !== '-' ? cad[3] : '';

    const m = document.getElementById('editRosterModal');
    if (m) m.classList.add('active');
  }

  function submitEditRoster(e) {
    e.preventDefault();
    const payload = {
      teamId: document.getElementById('editRosterTeamId').value,
      teamNameOld: document.getElementById('editRosterOldName').value,
      teamName: document.getElementById('editRosterTeamName').value.trim(),
      inti: [
        document.getElementById('rosterInti1').value.trim() || '-',
        document.getElementById('rosterInti2').value.trim() || '-',
        document.getElementById('rosterInti3').value.trim() || '-',
        document.getElementById('rosterInti4').value.trim() || '-'
      ],
      cadangan: [
        document.getElementById('rosterCad1').value.trim() || '-',
        document.getElementById('rosterCad2').value.trim() || '-',
        document.getElementById('rosterCad3').value.trim() || '-',
        document.getElementById('rosterCad4').value.trim() || '-'
      ]
    };

    const btn = document.getElementById('btnSaveRoster');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Roster';
          if (res && res.success) {
            closeModal('editRosterModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal menyimpan.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Roster';
          showToast('Error: ' + err.toString(), false);
        })
        .updateTeamRoster(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Roster';
        const store = getDemoStore();
        const targetT = store.teams.find(t => t.teamId === payload.teamId || t.teamName.toLowerCase() === String(payload.teamNameOld || '').toLowerCase());
        if (targetT) {
          const oldName = targetT.teamName;
          targetT.teamName = payload.teamName;
          targetT.inti = payload.inti;
          targetT.cadangan = payload.cadangan;
          if (oldName.toLowerCase() !== payload.teamName.toLowerCase()) {
            demoCascadeRename(store, oldName, payload.teamName);
          }
          saveDemoStore();
        }
        closeModal('editRosterModal');
        showToast('Roster tim berhasil diperbarui (Demo)!', true);
        loadDashboardData();
      }, 250);
    }
  }

  // C2. Ubah Nama Tim Langsung
  function openRenameTeamModal(selectedTeamName) {
    if (appState.accessMode !== 'admin') {
      showToast('Hanya Admin yang dapat mengubah nama tim.', false);
      openWelcomeGate();
      return;
    }

    const select = document.getElementById('renameTeamSelect');
    const input = document.getElementById('renameTeamNewName');
    if (!select || !input) return;

    // Ambil daftar tim resmi
    const teams = (appState.data && appState.data.teams) 
      ? appState.data.teams.filter(t => !isAdditionalTeam(t.teamName)) 
      : [];

    if (teams.length === 0) {
      showToast('Belum ada tim yang terdaftar di database.', false);
      return;
    }

    select.innerHTML = teams.map(t => `<option value="${t.teamName}">${t.teamName}</option>`).join('');

    const targetTeam = selectedTeamName || (teams[0] ? teams[0].teamName : '');
    select.value = targetTeam;
    input.value = targetTeam;

    const m = document.getElementById('renameTeamModal');
    if (m) {
      m.classList.add('active');
      setTimeout(() => {
        input.focus();
        input.select();
      }, 100);
    }
  }

  function onRenameTeamSelectChange(val) {
    const input = document.getElementById('renameTeamNewName');
    if (input) {
      input.value = val;
      input.focus();
      input.select();
    }
  }

  function submitRenameTeam(e) {
    e.preventDefault();
    if (appState.accessMode !== 'admin') {
      showToast('Akses ditolak! Anda harus login sebagai Admin.', false);
      return;
    }

    const select = document.getElementById('renameTeamSelect');
    const input = document.getElementById('renameTeamNewName');
    const btn = document.getElementById('btnSaveRenameTeam');
    if (!select || !input || !btn) return;

    const oldName = select.value.trim();
    const newName = input.value.trim();

    if (!oldName || !newName) {
      showToast('Nama tim tidak boleh kosong.', false);
      return;
    }

    if (oldName.toLowerCase() === newName.toLowerCase()) {
      showToast('Nama tim baru sama dengan nama saat ini.', false);
      return;
    }

    // Cek duplikasi nama tim di client
    const existing = (appState.data && appState.data.teams)
      ? appState.data.teams.find(t => t.teamName.toLowerCase() === newName.toLowerCase() && t.teamName.toLowerCase() !== oldName.toLowerCase())
      : null;
    if (existing) {
      showToast(`Nama tim "${newName}" sudah terdaftar!`, false);
      return;
    }

    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Perubahan';
          if (res && res.success) {
            closeModal('renameTeamModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal mengubah nama tim.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Perubahan';
          showToast('Error: ' + err.toString(), false);
        })
        .renameTeam(appState.adminToken, oldName, newName);
    } else {
      // Demo / standalone preview fallback cascade update
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Perubahan';
        const store = getDemoStore();
        const foundT = store.teams.find(t => t.teamName.toLowerCase() === oldName.toLowerCase());
        if (foundT) {
          foundT.teamName = newName;
          demoCascadeRename(store, oldName, newName);
          saveDemoStore();
        }
        closeModal('renameTeamModal');
        showToast(`Nama tim berhasil diubah menjadi "${newName}" (Demo)!`, true);
        loadDashboardData();
      }, 250);
    }
  }

  // D. Tambah Tim Baru
  function openAddTeamModal() {
    if (appState.accessMode !== 'admin') {
      showToast('Hanya Admin yang dapat mendaftarkan tim.', false);
      openWelcomeGate();
      return;
    }
    const m = document.getElementById('addTeamModal');
    if (m) m.classList.add('active');
  }

  function submitAddTeam(e) {
    e.preventDefault();
    const payload = {
      teamName: document.getElementById('newTeamName').value.trim(),
      inti: [
        document.getElementById('newInti1').value.trim() || '-',
        document.getElementById('newInti2').value.trim() || '-',
        document.getElementById('newInti3').value.trim() || '-',
        document.getElementById('newInti4').value.trim() || '-'
      ],
      cadangan: [
        document.getElementById('newCad1').value.trim() || '-',
        document.getElementById('newCad2').value.trim() || '-',
        document.getElementById('newCad3').value.trim() || '-',
        document.getElementById('newCad4').value.trim() || '-'
      ]
    };

    const btn = document.getElementById('btnSaveNewTeam');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Tim';
          if (res && res.success) {
            closeModal('addTeamModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal menambah tim.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Tim';
          showToast('Error: ' + err.toString(), false);
        })
        .addTeamWithRoster(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Tim';
        const store = getDemoStore();
        const nextNum = store.teams.length + 1;
        store.teams.push({
          teamId: 'T' + String(nextNum).padStart(2, '0'),
          teamName: payload.teamName,
          inti: payload.inti,
          cadangan: payload.cadangan
        });
        saveDemoStore();
        closeModal('addTeamModal');
        showToast(`Tim ${payload.teamName} berhasil didaftarkan (Demo)!`, true);
        loadDashboardData();
      }, 250);
    }
  }

  // ========================================================================
  // 6B. FITUR BARU: REVISI DASHBOARD, REVISI MY TEAM, BACKUP TEAM, ADMIN & RESET
  // ========================================================================
  function toggleInputVisibility(inputId) {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.type = el.type === 'password' ? 'text' : 'password';
  }

  function buildTeamSelectOptionsHtml(teams, includeEmptyOpt, emptyLabel) {
    const list = teams || [];
    const officialList = list.filter(t => !isAdditionalTeam(t.teamName));
    const extraList = list.filter(t => isAdditionalTeam(t.teamName));
    let html = includeEmptyOpt ? `<option value="">${escapeHtml(emptyLabel || '-- Tidak Ada / Kosong --')}</option>` : '';
    if (officialList.length > 0) {
      html += '<optgroup label="-- Tim Resmi Peserta --">' +
        officialList.map(t => `<option value="${escapeHtml(t.teamName)}">${escapeHtml(t.teamName)}</option>`).join('') +
        '</optgroup>';
    }
    if (extraList.length > 0) {
      html += '<optgroup label="-- Tim Tambahan --">' +
        extraList.map(t => `<option value="${escapeHtml(t.teamName)}">${escapeHtml(t.teamName)}</option>`).join('') +
        '</optgroup>';
    }
    return html;
  }

  // --- FITUR 1: REVISI MATCH & PELANGGARAN (DASHBOARD) ---
  let activeReviseDashTab = 'match';
  let currentReviseMatchMeta = null;
  let currentRevisePenaltyMeta = null;

  function openReviseDashboardModal(defaultTab) {
    if (!isAdminSession()) {
      showToast('Hanya Admin yang dapat merevisi hasil pertandingan.', false);
      openWelcomeGate();
      return;
    }
    populateReviseMatchList();
    populateRevisePenaltyList();
    switchReviseDashboardTab(defaultTab || 'match');
    openModal('reviseDashboardModal');
  }

  function switchReviseDashboardTab(tab) {
    activeReviseDashTab = tab === 'penalty' ? 'penalty' : 'match';
    const bMatch = document.getElementById('tabReviseMatchBtn');
    const bPen = document.getElementById('tabRevisePenaltyBtn');
    const fMatch = document.getElementById('reviseMatchForm');
    const fPen = document.getElementById('revisePenaltyForm');
    if (bMatch) bMatch.classList.toggle('active', activeReviseDashTab === 'match');
    if (bPen) bPen.classList.toggle('active', activeReviseDashTab === 'penalty');
    if (fMatch) fMatch.style.display = activeReviseDashTab === 'match' ? 'block' : 'none';
    if (fPen) fPen.style.display = activeReviseDashTab === 'penalty' ? 'block' : 'none';
  }

  function populateReviseMatchList() {
    const sel = document.getElementById('reviseMatchSelect');
    const wrap = document.getElementById('reviseMatchFieldsWrap');
    const btnSave = document.getElementById('btnSaveReviseMatch');
    const btnDel = document.getElementById('btnDeleteMatchRevise');
    if (!sel) return;

    const allTeams = (appState.data && appState.data.allTeamsForMatch && appState.data.allTeamsForMatch.length > 0)
      ? appState.data.allTeamsForMatch
      : ((appState.data && appState.data.teams) || []);

    const s1 = document.getElementById('reviseChickenTeam');
    const s2 = document.getElementById('reviseRunnerUpTeam');
    const s3 = document.getElementById('reviseTop3Team');
    if (s1) s1.innerHTML = buildTeamSelectOptionsHtml(allTeams, true, '-- Pilih Tim Juara 1 (WWCD) --');
    if (s2) s2.innerHTML = buildTeamSelectOptionsHtml(allTeams, true, '-- (Opsional) Tidak Ada / Kosong --');
    if (s3) s3.innerHTML = buildTeamSelectOptionsHtml(allTeams, true, '-- (Opsional) Tidak Ada / Kosong --');

    const matches = (appState.data && Array.isArray(appState.data.matches)) ? appState.data.matches : [];
    if (matches.length === 0) {
      sel.innerHTML = '<option value="">-- Belum ada match tersimpan --</option>';
      currentReviseMatchMeta = null;
      if (wrap) wrap.style.display = 'none';
      if (btnSave) btnSave.disabled = true;
      if (btnDel) btnDel.disabled = true;
      return;
    }

    if (wrap) wrap.style.display = 'block';
    if (btnSave) btnSave.disabled = false;
    if (btnDel) btnDel.disabled = false;

    sel.innerHTML = matches.map((m, idx) =>
      `<option value="${idx}">Match ${m.matchKe} • ${escapeHtml(m.date)} (WWCD: ${escapeHtml(m.chickenTeam || '-')})</option>`
    ).join('');
    sel.value = '0';
    onSelectReviseMatch('0');
  }

  function onSelectReviseMatch(idxStr) {
    const matches = (appState.data && Array.isArray(appState.data.matches)) ? appState.data.matches : [];
    const m = matches[Number(idxStr)];
    if (!m) {
      currentReviseMatchMeta = null;
      return;
    }
    currentReviseMatchMeta = { origMatchKe: m.matchKe, origDate: m.date };
    const elKe = document.getElementById('reviseMatchKe');
    const elDate = document.getElementById('reviseMatchDate');
    const s1 = document.getElementById('reviseChickenTeam');
    const s2 = document.getElementById('reviseRunnerUpTeam');
    const s3 = document.getElementById('reviseTop3Team');

    if (elKe) elKe.value = m.matchKe;
    if (elDate) elDate.value = normalizeGlobalDateYmd(m.date) || m.date;
    if (s1) s1.value = (m.chickenTeam && m.chickenTeam !== '-') ? m.chickenTeam : '';
    if (s2) s2.value = (m.top2Team && m.top2Team !== '-') ? m.top2Team : '';
    if (s3) s3.value = (m.top3Team && m.top3Team !== '-') ? m.top3Team : '';
  }

  function submitReviseMatch(e) {
    e.preventDefault();
    if (!isAdminSession() || !currentReviseMatchMeta) return;

    const matchKe = Number(document.getElementById('reviseMatchKe').value);
    const matchDate = document.getElementById('reviseMatchDate').value;
    const cTeam = document.getElementById('reviseChickenTeam').value;
    const rTeam = document.getElementById('reviseRunnerUpTeam').value;
    const t3Team = document.getElementById('reviseTop3Team').value;

    if (!cTeam) {
      showToast('Harap tentukan Juara 1 (Chicken Dinner / WWCD)!', false);
      return;
    }
    if (rTeam && rTeam.toLowerCase() === cTeam.toLowerCase()) {
      showToast('Tim Juara 2 tidak boleh sama dengan Juara 1!', false);
      return;
    }
    if (t3Team && (t3Team.toLowerCase() === cTeam.toLowerCase() || (rTeam && t3Team.toLowerCase() === rTeam.toLowerCase()))) {
      showToast('Tim Juara 3 tidak boleh sama dengan Juara 1 atau 2!', false);
      return;
    }

    const payload = {
      origMatchKe: currentReviseMatchMeta.origMatchKe,
      origDate: currentReviseMatchMeta.origDate,
      matchKe: matchKe,
      date: matchDate,
      chickenTeam: cTeam,
      runnerUpTeam: rTeam || '',
      top3Team: t3Team || '',
      recordedBy: appState.adminUser ? appState.adminUser.username : 'admin'
    };

    const btn = document.getElementById('btnSaveReviseMatch');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Revisi Match';
          if (res && res.success) {
            closeModal('reviseDashboardModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal merevisi match.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Revisi Match';
          showToast('Error: ' + err.toString(), false);
        })
        .reviseMatchResult(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Revisi Match';
        const store = getDemoStore();
        const origMonth = String(payload.origDate || '').slice(0, 7);
        const newMonth = String(payload.date || '').slice(0, 7);
        const idx = store.matches.findIndex(m => Number(m.matchKe) === Number(payload.origMatchKe) && String(m.date || '').slice(0, 7) === origMonth);
        if (idx === -1) {
          showToast('Match asal tidak ditemukan.', false);
          return;
        }
        const conflict = store.matches.some((m, i) => i !== idx && Number(m.matchKe) === Number(payload.matchKe) && String(m.date || '').slice(0, 7) === newMonth);
        if (conflict) {
          showToast(`Match ke-${payload.matchKe} pada bulan ${newMonth} sudah ada!`, false);
          return;
        }
        store.matches[idx] = {
          matchKe: Number(payload.matchKe),
          date: payload.date,
          chickenTeam: payload.chickenTeam,
          top2Team: payload.runnerUpTeam || '-',
          top3Team: payload.top3Team || '-',
          totalTeams: store.teams.length
        };
        store.penalties.forEach(p => {
          if (Number(p.matchKe) === Number(payload.origMatchKe) && String(p.date || '').slice(0, 7) === origMonth) {
            p.matchKe = Number(payload.matchKe);
            p.date = payload.date;
          }
        });
        saveDemoStore();
        closeModal('reviseDashboardModal');
        showToast(`Revisi Match ke-${payload.matchKe} berhasil disimpan (Demo)!`, true);
        loadDashboardData();
      }, 250);
    }
  }

  function handleDeleteMatchFromRevise() {
    if (!isAdminSession() || !currentReviseMatchMeta) return;
    const btn = document.getElementById('btnDeleteMatchRevise');
    if (btn.dataset.armed !== '1') {
      btn.dataset.armed = '1';
      btn.innerText = 'Klik Lagi untuk Hapus';
      setTimeout(() => {
        if (btn) {
          btn.dataset.armed = '';
          btn.innerText = 'Hapus Match';
        }
      }, 3000);
      return;
    }
    btn.dataset.armed = '';
    btn.disabled = true;
    btn.innerText = 'Menghapus...';

    const payload = {
      matchKe: currentReviseMatchMeta.origMatchKe,
      date: currentReviseMatchMeta.origDate
    };

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Hapus Match';
          if (res && res.success) {
            closeModal('reviseDashboardModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal menghapus match.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Hapus Match';
          showToast('Error: ' + err.toString(), false);
        })
        .deleteMatchResult(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Hapus Match';
        const store = getDemoStore();
        const origMonth = String(payload.date || '').slice(0, 7);
        store.matches = store.matches.filter(m => !(Number(m.matchKe) === Number(payload.matchKe) && String(m.date || '').slice(0, 7) === origMonth));
        saveDemoStore();
        closeModal('reviseDashboardModal');
        showToast(`Match ke-${payload.matchKe} berhasil dihapus (Demo)!`, true);
        loadDashboardData();
      }, 250);
    }
  }

  function populateRevisePenaltyList() {
    const sel = document.getElementById('revisePenaltySelect');
    const wrap = document.getElementById('revisePenaltyFieldsWrap');
    const emptyNote = document.getElementById('revisePenaltyEmptyNote');
    const btnSave = document.getElementById('btnSaveRevisePenalty');
    const btnDel = document.getElementById('btnDeletePenaltyRevise');
    const teamSel = document.getElementById('revisePenaltyTeam');
    if (!sel) return;

    const officialTeams = (appState.data && Array.isArray(appState.data.teams))
      ? appState.data.teams.filter(t => !isAdditionalTeam(t.teamName))
      : [];
    if (teamSel) {
      teamSel.innerHTML = officialTeams.map(t => `<option value="${escapeHtml(t.teamName)}">${escapeHtml(t.teamName)}</option>`).join('');
    }

    const penalties = (appState.data && Array.isArray(appState.data.penalties)) ? appState.data.penalties : [];
    if (penalties.length === 0) {
      sel.innerHTML = '<option value="">-- Belum ada catatan pelanggaran --</option>';
      currentRevisePenaltyMeta = null;
      if (wrap) wrap.style.display = 'none';
      if (emptyNote) emptyNote.style.display = 'block';
      if (btnSave) btnSave.disabled = true;
      if (btnDel) btnDel.disabled = true;
      return;
    }

    if (wrap) wrap.style.display = 'block';
    if (emptyNote) emptyNote.style.display = 'none';
    if (btnSave) btnSave.disabled = false;
    if (btnDel) btnDel.disabled = false;

    sel.innerHTML = penalties.map((p, idx) =>
      `<option value="${idx}">Match ${p.matchKe} • ${escapeHtml(p.teamName)} (-${p.points} Pts) • ${escapeHtml(p.reason || '-')}</option>`
    ).join('');
    sel.value = '0';
    onSelectRevisePenalty('0');
  }

  function onSelectRevisePenalty(idxStr) {
    const penalties = (appState.data && Array.isArray(appState.data.penalties)) ? appState.data.penalties : [];
    const p = penalties[Number(idxStr)];
    if (!p) {
      currentRevisePenaltyMeta = null;
      return;
    }
    currentRevisePenaltyMeta = {
      penaltyId: p.penaltyId || '',
      origMatchKe: p.matchKe,
      origDate: p.date,
      origTeamName: p.teamName,
      origPoints: p.points
    };
    const teamSel = document.getElementById('revisePenaltyTeam');
    const elKe = document.getElementById('revisePenaltyMatchKe');
    const elDate = document.getElementById('revisePenaltyDate');
    const elPts = document.getElementById('revisePenaltyPoints');
    const elReason = document.getElementById('revisePenaltyReason');

    if (teamSel) {
      if (![...teamSel.options].some(o => o.value === p.teamName)) {
        const opt = document.createElement('option');
        opt.value = p.teamName;
        opt.textContent = p.teamName;
        teamSel.appendChild(opt);
      }
      teamSel.value = p.teamName;
    }
    if (elKe) elKe.value = p.matchKe;
    if (elDate) elDate.value = normalizeGlobalDateYmd(p.date) || p.date;
    if (elPts) elPts.value = p.points;
    if (elReason) elReason.value = p.reason || '';
  }

  function setRevisePenaltyPoints(val) {
    const el = document.getElementById('revisePenaltyPoints');
    if (el) el.value = Math.abs(Number(val) || 5);
  }

  function submitRevisePenalty(e) {
    e.preventDefault();
    if (!isAdminSession() || !currentRevisePenaltyMeta) return;

    const payload = {
      penaltyId: currentRevisePenaltyMeta.penaltyId,
      origMatchKe: currentRevisePenaltyMeta.origMatchKe,
      origDate: currentRevisePenaltyMeta.origDate,
      origTeamName: currentRevisePenaltyMeta.origTeamName,
      origPoints: currentRevisePenaltyMeta.origPoints,
      teamName: document.getElementById('revisePenaltyTeam').value,
      matchKe: Number(document.getElementById('revisePenaltyMatchKe').value || 1),
      date: document.getElementById('revisePenaltyDate').value,
      points: Math.abs(Number(document.getElementById('revisePenaltyPoints').value || 0)),
      reason: document.getElementById('revisePenaltyReason').value.trim() || 'Pelanggaran Turnamen',
      recordedBy: appState.adminUser ? appState.adminUser.username : 'admin'
    };

    if (!payload.teamName || payload.points <= 0) {
      showToast('Harap pilih tim dan masukkan nilai pengurangan poin > 0!', false);
      return;
    }

    const btn = document.getElementById('btnSaveRevisePenalty');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Revisi Pelanggaran';
          if (res && res.success) {
            closeModal('reviseDashboardModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal merevisi pelanggaran.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Revisi Pelanggaran';
          showToast('Error: ' + err.toString(), false);
        })
        .revisePenalty(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Revisi Pelanggaran';
        const store = getDemoStore();
        const target = store.penalties.find(p =>
          (payload.penaltyId && p.penaltyId === payload.penaltyId) ||
          (Number(p.matchKe) === Number(payload.origMatchKe) && p.teamName === payload.origTeamName && Number(p.points) === Number(payload.origPoints))
        );
        if (target) {
          target.teamName = payload.teamName;
          target.matchKe = payload.matchKe;
          target.date = payload.date;
          target.points = payload.points;
          target.deductedPoints = -payload.points;
          target.reason = payload.reason;
          saveDemoStore();
        }
        closeModal('reviseDashboardModal');
        showToast(`Revisi pelanggaran ${payload.teamName} berhasil disimpan (Demo)!`, true);
        loadDashboardData();
      }, 250);
    }
  }

  function handleDeletePenaltyFromRevise() {
    if (!isAdminSession() || !currentRevisePenaltyMeta) return;
    const btn = document.getElementById('btnDeletePenaltyRevise');
    if (btn.dataset.armed !== '1') {
      btn.dataset.armed = '1';
      btn.innerText = 'Klik Lagi untuk Hapus';
      setTimeout(() => {
        if (btn) {
          btn.dataset.armed = '';
          btn.innerText = 'Hapus Pelanggaran';
        }
      }, 3000);
      return;
    }
    btn.dataset.armed = '';
    btn.disabled = true;
    btn.innerText = 'Menghapus...';

    const payload = {
      penaltyId: currentRevisePenaltyMeta.penaltyId,
      matchKe: currentRevisePenaltyMeta.origMatchKe,
      date: currentRevisePenaltyMeta.origDate,
      teamName: currentRevisePenaltyMeta.origTeamName,
      points: currentRevisePenaltyMeta.origPoints
    };

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Hapus Pelanggaran';
          if (res && res.success) {
            closeModal('reviseDashboardModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal menghapus pelanggaran.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Hapus Pelanggaran';
          showToast('Error: ' + err.toString(), false);
        })
        .deletePenalty(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Hapus Pelanggaran';
        const store = getDemoStore();
        store.penalties = store.penalties.filter(p => !(
          (payload.penaltyId && p.penaltyId === payload.penaltyId) ||
          (Number(p.matchKe) === Number(payload.matchKe) && p.teamName === payload.teamName && Number(p.points) === Number(payload.points))
        ));
        saveDemoStore();
        closeModal('reviseDashboardModal');
        showToast(`Pelanggaran ${payload.teamName} berhasil dihapus (Demo)!`, true);
        loadDashboardData();
      }, 250);
    }
  }

  // --- FITUR 4: REVISI STATISTIK INDIVIDUAL PEMAIN (MY TEAM) ---
  let reviseStatLogsPool = [];
  let currentReviseStatMeta = null;

  function openRevisePlayerStatFromRow(btnEl) {
    if (!btnEl) return;
    openRevisePlayerStatModal({
      playerName: btnEl.dataset.player || '',
      statId: btnEl.dataset.statId || '',
      matchKe: Number(btnEl.dataset.matchKe || 0),
      date: btnEl.dataset.date || ''
    });
  }

  function openRevisePlayerStatModal(preset) {
    if (!isAdminSession()) {
      showToast('Hanya Admin yang dapat merevisi statistik pemain.', false);
      openWelcomeGate();
      return;
    }

    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    const teamName = myTeam ? myTeam.teamName : (appState.selectedMyTeam || '');
    const lbl = document.getElementById('labelReviseStatTeamName');
    if (lbl) lbl.innerText = teamName || 'My Team';

    const summaries = (myTeam && myTeam.playerSummaries) ? myTeam.playerSummaries : {};
    const players = (myTeam && Array.isArray(myTeam.players)) ? myTeam.players : Object.keys(summaries);

    const filterSel = document.getElementById('reviseStatPlayerFilter');
    const nameSel = document.getElementById('reviseStatPlayerName');
    const customInput = document.getElementById('reviseStatCustomPlayerName');
    if (customInput) customInput.value = '';

    if (filterSel) {
      filterSel.innerHTML = '<option value="__ALL__">Semua Pemain</option>' +
        players.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
      const initialPlayer = (preset && preset.playerName) ? preset.playerName : (appState.activePlayerName || '__ALL__');
      filterSel.value = [...filterSel.options].some(o => o.value === initialPlayer) ? initialPlayer : '__ALL__';
    }
    if (nameSel) {
      nameSel.innerHTML = '<option value="">-- Pilih Pemain Roster --</option>' +
        players.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
    }

    populateReviseStatLogs(filterSel ? filterSel.value : '__ALL__', preset);
    openModal('revisePlayerStatModal');
  }

  function onReviseStatFilterPlayerChange(playerFilter) {
    populateReviseStatLogs(playerFilter, null);
  }

  function populateReviseStatLogs(playerFilter, preset) {
    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    const summaries = (myTeam && myTeam.playerSummaries) ? myTeam.playerSummaries : {};
    const teamName = myTeam ? myTeam.teamName : '';

    const pool = [];
    Object.values(summaries).forEach(ps => {
      if (playerFilter && playerFilter !== '__ALL__' && ps.playerName !== playerFilter) return;
      (ps.matchHistory || []).forEach(m => {
        pool.push({
          statId: m.statId || '',
          teamName: teamName,
          playerName: ps.playerName,
          matchKe: Number(m.matchKe || 0),
          date: normalizeGlobalDateYmd(m.date) || m.date || '',
          kill: Number(m.kill || 0),
          assist: Number(m.assist || 0),
          damage: Number(m.damage || 0)
        });
      });
    });

    pool.sort((a, b) => {
      if (b.date !== a.date) return String(b.date).localeCompare(String(a.date));
      if (b.matchKe !== a.matchKe) return b.matchKe - a.matchKe;
      return a.playerName.localeCompare(b.playerName);
    });
    reviseStatLogsPool = pool;

    const logSel = document.getElementById('reviseStatLogSelect');
    const wrap = document.getElementById('reviseStatFieldsWrap');
    const emptyNote = document.getElementById('reviseStatEmptyNote');
    const btnSave = document.getElementById('btnSaveRevisePlayerStat');
    const btnDel = document.getElementById('btnDeleteRevisePlayerStat');
    if (!logSel) return;

    if (pool.length === 0) {
      logSel.innerHTML = '<option value="">-- Tidak ada log statistik --</option>';
      currentReviseStatMeta = null;
      if (wrap) wrap.style.display = 'none';
      if (emptyNote) emptyNote.style.display = 'block';
      if (btnSave) btnSave.disabled = true;
      if (btnDel) btnDel.disabled = true;
      return;
    }

    if (wrap) wrap.style.display = 'block';
    if (emptyNote) emptyNote.style.display = 'none';
    if (btnSave) btnSave.disabled = false;
    if (btnDel) btnDel.disabled = false;

    logSel.innerHTML = pool.map((item, idx) =>
      `<option value="${idx}">Match ${item.matchKe} (${escapeHtml(item.date)}) • ${escapeHtml(item.playerName)} [${item.kill}K / ${item.assist}A / ${item.damage} DMG]</option>`
    ).join('');

    let targetIdx = 0;
    if (preset) {
      const foundIdx = pool.findIndex(item =>
        (preset.statId && item.statId === preset.statId) ||
        (item.playerName === preset.playerName && item.matchKe === Number(preset.matchKe) && (!preset.date || item.date === preset.date))
      );
      if (foundIdx !== -1) targetIdx = foundIdx;
    }
    logSel.value = String(targetIdx);
    onSelectReviseStatLog(String(targetIdx));
  }

  function onSelectReviseStatLog(idxStr) {
    const item = reviseStatLogsPool[Number(idxStr)];
    if (!item) {
      currentReviseStatMeta = null;
      return;
    }
    currentReviseStatMeta = {
      statId: item.statId || '',
      origMatchKe: item.matchKe,
      origDate: item.date,
      origTeamName: item.teamName,
      origPlayerName: item.playerName
    };
    document.getElementById('reviseStatMatchKe').value = item.matchKe;
    document.getElementById('reviseStatDate').value = item.date;
    const nameSel = document.getElementById('reviseStatPlayerName');
    const customInput = document.getElementById('reviseStatCustomPlayerName');
    if (nameSel) {
      if (![...nameSel.options].some(o => o.value === item.playerName)) {
        const opt = document.createElement('option');
        opt.value = item.playerName;
        opt.textContent = item.playerName;
        nameSel.appendChild(opt);
      }
      nameSel.value = item.playerName;
    }
    if (customInput) customInput.value = '';
    document.getElementById('reviseStatKill').value = item.kill;
    document.getElementById('reviseStatAssist').value = item.assist;
    document.getElementById('reviseStatDamage').value = item.damage;
  }

  function submitRevisePlayerStat(e) {
    e.preventDefault();
    if (!isAdminSession() || !currentReviseStatMeta) return;

    const customName = (document.getElementById('reviseStatCustomPlayerName').value || '').trim();
    const selectName = document.getElementById('reviseStatPlayerName').value;
    const playerName = customName || selectName;
    if (!playerName) {
      showToast('Nama pemain wajib diisi!', false);
      return;
    }

    const payload = {
      statId: currentReviseStatMeta.statId,
      origMatchKe: currentReviseStatMeta.origMatchKe,
      origDate: currentReviseStatMeta.origDate,
      origTeamName: currentReviseStatMeta.origTeamName,
      origPlayerName: currentReviseStatMeta.origPlayerName,
      matchKe: Number(document.getElementById('reviseStatMatchKe').value || 1),
      date: document.getElementById('reviseStatDate').value,
      teamName: currentReviseStatMeta.origTeamName,
      playerName: playerName,
      kill: Math.max(0, Number(document.getElementById('reviseStatKill').value || 0)),
      assist: Math.max(0, Number(document.getElementById('reviseStatAssist').value || 0)),
      damage: Math.max(0, Number(document.getElementById('reviseStatDamage').value || 0)),
      recordedBy: appState.adminUser ? appState.adminUser.username : 'admin'
    };

    const btn = document.getElementById('btnSaveRevisePlayerStat');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Revisi';
          if (res && res.success) {
            appState.activePlayerName = payload.playerName;
            closeModal('revisePlayerStatModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal merevisi statistik.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Revisi';
          showToast('Error: ' + err.toString(), false);
        })
        .revisePlayerStat(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Revisi';
        const store = getDemoStore();
        const found = store.playerStats.find(ps =>
          (payload.statId && ps.statId === payload.statId) ||
          (Number(ps.matchKe) === Number(payload.origMatchKe) && ps.teamName.toLowerCase() === payload.origTeamName.toLowerCase() && ps.playerName.toLowerCase() === payload.origPlayerName.toLowerCase() && (!payload.origDate || ps.date === payload.origDate))
        );
        if (found) {
          found.matchKe = payload.matchKe;
          found.date = payload.date;
          found.playerName = payload.playerName;
          found.kill = payload.kill;
          found.assist = payload.assist;
          found.damage = payload.damage;
          saveDemoStore();
        }
        appState.activePlayerName = payload.playerName;
        closeModal('revisePlayerStatModal');
        showToast(`Revisi statistik ${payload.playerName} Match ${payload.matchKe} disimpan (Demo)!`, true);
        loadDashboardData();
      }, 250);
    }
  }

  function handleDeletePlayerStatFromRevise() {
    if (!isAdminSession() || !currentReviseStatMeta) return;
    const btn = document.getElementById('btnDeleteRevisePlayerStat');
    if (btn.dataset.armed !== '1') {
      btn.dataset.armed = '1';
      btn.innerText = 'Klik Lagi untuk Hapus';
      setTimeout(() => {
        if (btn) {
          btn.dataset.armed = '';
          btn.innerText = 'Hapus Log';
        }
      }, 3000);
      return;
    }
    btn.dataset.armed = '';
    btn.disabled = true;
    btn.innerText = 'Menghapus...';

    const payload = {
      statId: currentReviseStatMeta.statId,
      origMatchKe: currentReviseStatMeta.origMatchKe,
      origDate: currentReviseStatMeta.origDate,
      origTeamName: currentReviseStatMeta.origTeamName,
      origPlayerName: currentReviseStatMeta.origPlayerName
    };

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Hapus Log';
          if (res && res.success) {
            closeModal('revisePlayerStatModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal menghapus log.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Hapus Log';
          showToast('Error: ' + err.toString(), false);
        })
        .deletePlayerStat(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Hapus Log';
        const store = getDemoStore();
        store.playerStats = store.playerStats.filter(ps => !(
          (payload.statId && ps.statId === payload.statId) ||
          (Number(ps.matchKe) === Number(payload.origMatchKe) && ps.teamName.toLowerCase() === payload.origTeamName.toLowerCase() && ps.playerName.toLowerCase() === payload.origPlayerName.toLowerCase() && (!payload.origDate || ps.date === payload.origDate))
        ));
        saveDemoStore();
        closeModal('revisePlayerStatModal');
        showToast('Log statistik pemain berhasil dihapus (Demo)!', true);
        loadDashboardData();
      }, 250);
    }
  }

  // --- FITUR 5: EDIT BACKUP TEAM (TEAM TAMBAHAN <-> TIM AKTIF) ---
  let activeBackupTeamMode = 'to_active';

  function openBackupTeamModal() {
    if (!isAdminSession()) {
      showToast('Hanya Admin yang dapat mengelola Backup Team.', false);
      openWelcomeGate();
      return;
    }

    const allTeams = (appState.data && appState.data.allTeamsForMatch && appState.data.allTeamsForMatch.length > 0)
      ? appState.data.allTeamsForMatch
      : ((appState.data && appState.data.teams) || []);

    const extraTeams = allTeams.filter(t => isAdditionalTeam(t.teamName));
    const officialTeams = allTeams.filter(t => !isAdditionalTeam(t.teamName));

    const srcExtraSel = document.getElementById('backupSourceSlotSelect');
    if (srcExtraSel) {
      if (extraTeams.length === 0) {
        srcExtraSel.innerHTML = '<option value="">-- Tidak ada slot Team Tambahan tersedia --</option>';
      } else {
        srcExtraSel.innerHTML = extraTeams.map(t => `<option value="${escapeHtml(t.teamName)}">${escapeHtml(t.teamName)}</option>`).join('');
      }
    }

    const srcActiveSel = document.getElementById('backupActiveTeamSelect');
    if (srcActiveSel) {
      if (officialTeams.length === 0) {
        srcActiveSel.innerHTML = '<option value="">-- Tidak ada tim aktif tersedia --</option>';
      } else {
        srcActiveSel.innerHTML = officialTeams.map(t => `<option value="${escapeHtml(t.teamName)}">${escapeHtml(t.teamName)}</option>`).join('');
      }
    }

    // Cari slot (Team Tambahan A..Z) berikutnya yang belum dipakai
    const existingKeys = new Set(allTeams.map(t => String(t.teamName || '').trim().toLowerCase()));
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let nextSlot = '(Team Tambahan A)';
    for (let i = 0; i < alphabet.length; i++) {
      const cand = `(Team Tambahan ${alphabet[i]})`;
      if (!existingKeys.has(cand.toLowerCase())) {
        nextSlot = cand;
        break;
      }
    }
    const slotInput = document.getElementById('backupTargetSlotInput');
    if (slotInput) slotInput.value = nextSlot;

    document.getElementById('backupNewTeamName').value = '';
    ['backupInti1','backupInti2','backupInti3','backupInti4','backupCad1','backupCad2','backupCad3','backupCad4'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const cbCarry = document.getElementById('backupCarryHistoryCheck');
    if (cbCarry) cbCarry.checked = false;
    const cbClear = document.getElementById('backupClearRosterCheck');
    if (cbClear) cbClear.checked = false;

    switchBackupTeamMode(extraTeams.length > 0 ? 'to_active' : 'to_backup');
    openModal('backupTeamModal');
  }

  function switchBackupTeamMode(mode) {
    activeBackupTeamMode = mode === 'to_backup' ? 'to_backup' : 'to_active';
    const b1 = document.getElementById('tabBackupToActiveBtn');
    const b2 = document.getElementById('tabBackupToSlotBtn');
    const p1 = document.getElementById('backupToActiveFields');
    const p2 = document.getElementById('backupToSlotFields');
    if (b1) b1.classList.toggle('active', activeBackupTeamMode === 'to_active');
    if (b2) b2.classList.toggle('active', activeBackupTeamMode === 'to_backup');
    if (p1) p1.style.display = activeBackupTeamMode === 'to_active' ? 'block' : 'none';
    if (p2) p2.style.display = activeBackupTeamMode === 'to_backup' ? 'block' : 'none';
  }

  function submitBackupTeamChange(e) {
    e.preventDefault();
    if (!isAdminSession()) return;

    const payload = { mode: activeBackupTeamMode };
    if (activeBackupTeamMode === 'to_active') {
      payload.sourceTeamName = document.getElementById('backupSourceSlotSelect').value;
      payload.targetTeamName = document.getElementById('backupNewTeamName').value.trim();
      payload.inti = [
        document.getElementById('backupInti1').value.trim() || '-',
        document.getElementById('backupInti2').value.trim() || '-',
        document.getElementById('backupInti3').value.trim() || '-',
        document.getElementById('backupInti4').value.trim() || '-'
      ];
      payload.cadangan = [
        document.getElementById('backupCad1').value.trim() || '-',
        document.getElementById('backupCad2').value.trim() || '-',
        document.getElementById('backupCad3').value.trim() || '-',
        document.getElementById('backupCad4').value.trim() || '-'
      ];
      payload.carryHistory = !!document.getElementById('backupCarryHistoryCheck').checked;
      if (!payload.sourceTeamName) {
        showToast('Tidak ada slot Team Tambahan yang bisa dipilih.', false);
        return;
      }
      if (!payload.targetTeamName) {
        showToast('Nama Tim Aktif Baru wajib diisi!', false);
        return;
      }
    } else {
      payload.sourceTeamName = document.getElementById('backupActiveTeamSelect').value;
      payload.targetTeamName = document.getElementById('backupTargetSlotInput').value.trim();
      payload.clearRoster = !!document.getElementById('backupClearRosterCheck').checked;
      if (!payload.sourceTeamName) {
        showToast('Tidak ada tim aktif yang bisa dipilih.', false);
        return;
      }
    }

    const btn = document.getElementById('btnSaveBackupTeam');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan Perubahan';
          if (res && res.success) {
            closeModal('backupTeamModal');
            showToast(res.message, true);
            loadDashboardData();
          } else {
            showToast(res ? res.message : 'Gagal mengubah status backup team.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan Perubahan';
          showToast('Error: ' + err.toString(), false);
        })
        .convertBackupTeam(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan Perubahan';
        const store = getDemoStore();
        const srcTeam = store.teams.find(t => t.teamName.toLowerCase() === payload.sourceTeamName.toLowerCase());
        if (!srcTeam) {
          showToast('Tim asal tidak ditemukan.', false);
          return;
        }
        if (payload.mode === 'to_active') {
          if (isAdditionalTeam(payload.targetTeamName)) {
            showToast("Nama tim aktif baru tidak boleh memakai pola 'Team Tambahan'.", false);
            return;
          }
          if (store.teams.some(t => t !== srcTeam && t.teamName.toLowerCase() === payload.targetTeamName.toLowerCase())) {
            showToast(`Nama tim "${payload.targetTeamName}" sudah terdaftar!`, false);
            return;
          }
          const oldName = srcTeam.teamName;
          srcTeam.teamName = payload.targetTeamName;
          srcTeam.inti = payload.inti;
          srcTeam.cadangan = payload.cadangan;
          if (payload.carryHistory) demoCascadeRename(store, oldName, payload.targetTeamName);
        } else {
          let targetSlot = payload.targetTeamName;
          if (!targetSlot || !isAdditionalTeam(targetSlot)) {
            const keys = new Set(store.teams.map(t => t.teamName.toLowerCase()));
            const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
            for (let i = 0; i < abc.length; i++) {
              const cand = `(Team Tambahan ${abc[i]})`;
              if (!keys.has(cand.toLowerCase())) { targetSlot = cand; break; }
            }
          }
          if (store.teams.some(t => t !== srcTeam && t.teamName.toLowerCase() === targetSlot.toLowerCase())) {
            showToast(`Slot "${targetSlot}" sudah digunakan.`, false);
            return;
          }
          const oldName = srcTeam.teamName;
          srcTeam.teamName = targetSlot;
          if (payload.clearRoster) {
            srcTeam.inti = ['-', '-', '-', '-'];
            srcTeam.cadangan = ['-', '-', '-', '-'];
          }
          demoCascadeRename(store, oldName, targetSlot);
        }
        saveDemoStore();
        closeModal('backupTeamModal');
        showToast('Status Backup Team berhasil diperbarui (Demo)!', true);
        loadDashboardData();
      }, 250);
    }
  }

  // --- FITUR 2 & 3: PENGATURAN ADMIN (GANTI ID/PASS, TAMBAH ADMIN, RESET DB) ---
  function renderAdminAccountsList(admins) {
    const container = document.getElementById('adminAccountsList');
    if (!container) return;
    const list = admins || [];
    if (list.length === 0) {
      container.innerHTML = '<div style="font-size:12px; color:var(--text-muted); padding:6px 0;">Belum ada daftar admin.</div>';
      return;
    }
    const activeUser = appState.adminUser ? String(appState.adminUser.username || '').toLowerCase() : '';
    container.innerHTML = list.map(a => {
      const isSelf = String(a.username || '').toLowerCase() === activeUser;
      return `
        <div class="admin-account-item">
          <div>
            <strong>${escapeHtml(a.username)}</strong>
            <span style="color:var(--text-muted); margin-left:6px;">(${escapeHtml(a.name || a.username)})</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            ${isSelf ? '<span class="access-pill admin" style="font-size:10px; padding:2px 7px;">Aktif</span>' : ''}
            <span style="font-size:11px; font-weight:700; color:var(--primary);">${escapeHtml(a.role || 'Admin')}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function loadAdminAccountsList() {
    if (!isAdminSession()) return;
    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          if (res && res.success) renderAdminAccountsList(res.admins || []);
        })
        .getAdminAccounts(appState.adminToken);
    } else {
      const store = getDemoStore();
      renderAdminAccountsList(store.admins.map(a => ({
        adminId: a.adminId,
        username: a.username,
        name: a.name,
        role: a.role
      })));
    }
  }

  function submitChangeAdminCredentials(e) {
    e.preventDefault();
    if (!isAdminSession()) return;

    const currentUsername = document.getElementById('changeCredCurrentUser').value.trim();
    const currentPassword = document.getElementById('changeCredCurrentPass').value.trim();
    const newUsername = document.getElementById('changeCredNewUser').value.trim();
    const newName = document.getElementById('changeCredNewName').value.trim();
    const newPassword = document.getElementById('changeCredNewPass').value.trim();
    const confirmPassword = document.getElementById('changeCredConfirmPass').value.trim();

    if (newPassword !== confirmPassword) {
      showToast('Konfirmasi password baru tidak cocok!', false);
      return;
    }

    const payload = { currentUsername, currentPassword, newUsername, newPassword, newName };
    const btn = document.getElementById('btnSaveAdminCreds');
    btn.disabled = true;
    btn.innerText = 'Menyimpan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Simpan ID & Password';
          if (res && res.success) {
            appState.adminToken = res.token;
            appState.adminUser = res.admin;
            // token in memory only
            // user in memory only
            document.getElementById('changeAdminCredsForm').reset();
            updateAccessModeUI();
            showToast(res.message, true);
          } else {
            showToast(res ? res.message : 'Gagal mengubah kredensial.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Simpan ID & Password';
          showToast('Error: ' + err.toString(), false);
        })
        .changeAdminCredentials(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Simpan ID & Password';
        const store = getDemoStore();
        const curSessionUser = appState.adminUser ? appState.adminUser.username : 'admin';
        if (currentUsername.toLowerCase() !== curSessionUser.toLowerCase()) {
          showToast('ID Admin saat ini harus sesuai dengan akun yang sedang login.', false);
          return;
        }
        const target = store.admins.find(a => a.username.toLowerCase() === currentUsername.toLowerCase() && a.passwordHash === currentPassword);
        if (!target) {
          showToast('ID Admin atau Password saat ini salah!', false);
          return;
        }
        if (store.admins.some(a => a !== target && a.username.toLowerCase() === newUsername.toLowerCase())) {
          showToast(`ID Admin "${newUsername}" sudah digunakan admin lain.`, false);
          return;
        }
        target.username = newUsername;
        target.passwordHash = newPassword;
        if (newName) target.name = newName;
        saveDemoStore();

        appState.adminToken = 'mock-token:' + target.username;
        appState.adminUser = { adminId: target.adminId, username: target.username, name: target.name, role: target.role };
        // token in memory only
        // user in memory only
        document.getElementById('changeAdminCredsForm').reset();
        updateAccessModeUI();
        showToast(`ID & Password Admin diperbarui menjadi "${newUsername}" (Demo)!`, true);
      }, 250);
    }
  }

  function submitAddAdminAccount(e) {
    e.preventDefault();
    if (!isAdminSession()) return;

    const payload = {
      newUsername: document.getElementById('addAdminUsername').value.trim(),
      newName: document.getElementById('addAdminFullName').value.trim(),
      newPassword: document.getElementById('addAdminPassword').value.trim(),
      newRole: document.getElementById('addAdminRole').value,
      authPassword: document.getElementById('addAdminAuthPassword').value.trim()
    };

    const btn = document.getElementById('btnAddAdminSubmit');
    btn.disabled = true;
    btn.innerText = 'Menambahkan...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = '+ Tambah Admin';
          if (res && res.success) {
            document.getElementById('addAdminAccountForm').reset();
            if (res.admins) renderAdminAccountsList(res.admins);
            else loadAdminAccountsList();
            showToast(res.message, true);
          } else {
            showToast(res ? res.message : 'Gagal menambah admin.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = '+ Tambah Admin';
          showToast('Error: ' + err.toString(), false);
        })
        .addAdminAccount(appState.adminToken, payload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = '+ Tambah Admin';
        const store = getDemoStore();
        const curUser = appState.adminUser ? appState.adminUser.username : 'admin';
        const authAdmin = store.admins.find(a => a.username.toLowerCase() === curUser.toLowerCase() && a.passwordHash === payload.authPassword);
        if (!authAdmin) {
          showToast('Password otorisasi admin saat ini salah!', false);
          return;
        }
        if (store.admins.some(a => a.username.toLowerCase() === payload.newUsername.toLowerCase())) {
          showToast(`ID Admin "${payload.newUsername}" sudah terdaftar!`, false);
          return;
        }
        store.admins.push({
          adminId: 'ADM' + String(store.admins.length + 1).padStart(3, '0'),
          username: payload.newUsername,
          passwordHash: payload.newPassword,
          name: payload.newName || payload.newUsername,
          role: payload.newRole || 'Admin'
        });
        saveDemoStore();
        document.getElementById('addAdminAccountForm').reset();
        loadAdminAccountsList();
        showToast(`Admin baru "${payload.newUsername}" berhasil ditambahkan (Demo)!`, true);
      }, 250);
    }
  }

  function submitResetAllDatabase(e) {
    e.preventDefault();
    if (!isAdminSession()) {
      showToast('Akses ditolak! Anda harus login sebagai Admin.', false);
      return;
    }

    const confirmUser = document.getElementById('resetConfirmUsername').value.trim();
    const confirmPass = document.getElementById('resetConfirmPassword').value.trim();
    const checked = document.getElementById('resetConfirmCheck').checked;

    if (!checked) {
      showToast('Harap centang konfirmasi reset database terlebih dahulu.', false);
      return;
    }
    if (!confirmUser || !confirmPass) {
      showToast('ID Admin dan Password konfirmasi wajib diisi!', false);
      return;
    }

    const btn = document.getElementById('btnResetDatabaseSubmit');
    btn.disabled = true;
    btn.innerText = 'Mereset Database...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Reset Seluruh Database';
          if (res && res.success) {
            document.getElementById('resetDatabaseForm').reset();
            appState.selectedMyTeam = '';
            appState.activePlayerName = '';
            appState.globalFilter = { mode: 'all', value: '' };
            if (typeof updateGlobalFilterLabel === 'function') updateGlobalFilterLabel();
            loadAdminAccountsList();
            loadDashboardData();
            showToast(res.message, true);
          } else {
            showToast(res ? res.message : 'Gagal mereset database.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Reset Seluruh Database';
          showToast('Error: ' + err.toString(), false);
        })
        .resetAllDatabase(appState.adminToken, confirmUser, confirmPass);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Reset Seluruh Database';
        const store = getDemoStore();
        const curUser = appState.adminUser ? appState.adminUser.username : 'admin';
        if (confirmUser.toLowerCase() !== curUser.toLowerCase()) {
          showToast('ID Admin konfirmasi harus sesuai dengan akun Admin yang sedang login.', false);
          return;
        }
        const matched = store.admins.find(a => a.username.toLowerCase() === confirmUser.toLowerCase() && a.passwordHash === confirmPass);
        if (!matched) {
          showToast('ID Admin atau Password konfirmasi salah!', false);
          return;
        }
        store.teams = [];
        store.matches = [];
        store.penalties = [];
        store.playerStats = [];
        store.admins = [matched];
        store.settings = {
          title: 'PUBG Mobile Indonesia Championship 2026',
          subHeader: 'Rekapitulasi akumulasi poin, perolehan WWCD, dan evaluasi performa turnamen.',
          myTeamName: ''
        };
        saveDemoStore();
        document.getElementById('resetDatabaseForm').reset();
        appState.selectedMyTeam = '';
        appState.activePlayerName = '';
        loadAdminAccountsList();
        loadDashboardData();
        showToast('Seluruh database berhasil direset (Demo)! Hanya akun Admin aktif yang dipertahankan.', true);
      }, 300);
    }
  }

  // ========================================================================
  // 6C. BACKUP & RESTORE MULTI-PLATFORM (.ZIP: JSON + CSV + SQL + XLSX)
  // ========================================================================
  const ZipEngine = (() => {
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      crcTable[i] = c >>> 0;
    }

    function crc32(bytes) {
      let crc = 0xFFFFFFFF;
      for (let i = 0; i < bytes.length; i++) {
        crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
      }
      return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function toBytes(input) {
      if (input instanceof Uint8Array) return input;
      if (input instanceof ArrayBuffer) return new Uint8Array(input);
      return new TextEncoder().encode(String(input === undefined || input === null ? '' : input));
    }

    function createZip(entries) {
      const localParts = [];
      const centralParts = [];
      let offset = 0;
      const now = new Date();
      const dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | ((now.getSeconds() >> 1) & 0x1F);
      const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0x0F) << 5) | (now.getDate() & 0x1F);

      entries.forEach(entry => {
        const nameBytes = toBytes(entry.name);
        const dataBytes = toBytes(entry.data);
        const crc = crc32(dataBytes);
        const size = dataBytes.length;

        const lfh = new Uint8Array(30 + nameBytes.length);
        const lv = new DataView(lfh.buffer);
        lv.setUint32(0, 0x04034B50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, 0x0800, true);
        lv.setUint16(8, 0, true);
        lv.setUint16(10, dosTime, true);
        lv.setUint16(12, dosDate, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, size, true);
        lv.setUint32(22, size, true);
        lv.setUint16(26, nameBytes.length, true);
        lv.setUint16(28, 0, true);
        lfh.set(nameBytes, 30);

        localParts.push(lfh, dataBytes);

        const cdh = new Uint8Array(46 + nameBytes.length);
        const cv = new DataView(cdh.buffer);
        cv.setUint32(0, 0x02014B50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0x0800, true);
        cv.setUint16(10, 0, true);
        cv.setUint16(12, dosTime, true);
        cv.setUint16(14, dosDate, true);
        cv.setUint32(16, crc, true);
        cv.setUint32(20, size, true);
        cv.setUint32(24, size, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, offset, true);
        cdh.set(nameBytes, 46);

        centralParts.push(cdh);
        offset += lfh.length + dataBytes.length;
      });

      const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
      const eocd = new Uint8Array(22);
      const ev = new DataView(eocd.buffer);
      ev.setUint32(0, 0x06054B50, true);
      ev.setUint16(4, 0, true);
      ev.setUint16(6, 0, true);
      ev.setUint16(8, entries.length, true);
      ev.setUint16(10, entries.length, true);
      ev.setUint32(12, cdSize, true);
      ev.setUint32(16, offset, true);
      ev.setUint16(20, 0, true);

      const totalLen = offset + cdSize + eocd.length;
      const out = new Uint8Array(totalLen);
      let cursor = 0;
      localParts.forEach(p => { out.set(p, cursor); cursor += p.length; });
      centralParts.forEach(p => { out.set(p, cursor); cursor += p.length; });
      out.set(eocd, cursor);
      return out;
    }

    async function extractBackupJsonFromZip(arrayBuffer) {
      const bytes = new Uint8Array(arrayBuffer);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

      let eocdOffset = -1;
      for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
        if (view.getUint32(i, true) === 0x06054B50) {
          eocdOffset = i;
          break;
        }
      }
      if (eocdOffset === -1) {
        throw new Error('File ZIP tidak valid (EOCD tidak ditemukan).');
      }

      const totalEntries = view.getUint16(eocdOffset + 10, true);
      let cdOffset = view.getUint32(eocdOffset + 16, true);
      const decoder = new TextDecoder('utf-8');
      const candidates = [];

      for (let idx = 0; idx < totalEntries; idx++) {
        if (cdOffset + 46 > bytes.length || view.getUint32(cdOffset, true) !== 0x02014B50) break;
        const method = view.getUint16(cdOffset + 10, true);
        const compSize = view.getUint32(cdOffset + 20, true);
        const nameLen = view.getUint16(cdOffset + 28, true);
        const extraLen = view.getUint16(cdOffset + 30, true);
        const commentLen = view.getUint16(cdOffset + 32, true);
        const localOffset = view.getUint32(cdOffset + 42, true);
        const fileName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
        cdOffset += 46 + nameLen + extraLen + commentLen;

        if (/\.json$/i.test(fileName)) {
          candidates.push({ fileName, method, compSize, localOffset });
        }
      }

      if (candidates.length === 0) {
        throw new Error('Tidak ditemukan file backup .json di dalam arsip ZIP.');
      }

      candidates.sort((a, b) => {
        const aExact = /backup_universal\.json$/i.test(a.fileName) ? 0 : 1;
        const bExact = /backup_universal\.json$/i.test(b.fileName) ? 0 : 1;
        return aExact - bExact;
      });

      const target = candidates[0];
      if (view.getUint32(target.localOffset, true) !== 0x04034B50) {
        throw new Error('Header entri ZIP rusak.');
      }
      const lNameLen = view.getUint16(target.localOffset + 26, true);
      const lExtraLen = view.getUint16(target.localOffset + 28, true);
      const dataStart = target.localOffset + 30 + lNameLen + lExtraLen;
      const rawSlice = bytes.subarray(dataStart, dataStart + target.compSize);

      let jsonText = '';
      if (target.method === 0) {
        jsonText = decoder.decode(rawSlice);
      } else if (target.method === 8) {
        if (typeof DecompressionStream === 'undefined') {
          throw new Error('Browser ini tidak mendukung dekompresi DEFLATE. Gunakan file .json atau ZIP uncompressed.');
        }
        const ds = new DecompressionStream('deflate-raw');
        const decompressedStream = new Blob([rawSlice]).stream().pipeThrough(ds);
        const buf = await new Response(decompressedStream).arrayBuffer();
        jsonText = decoder.decode(buf);
      } else {
        throw new Error('Metode kompresi ZIP tidak didukung (kode: ' + target.method + ').');
      }

      return JSON.parse(jsonText);
    }

    return { crc32, createZip, extractBackupJsonFromZip };
  })();

  function buildBackupFromDemoStore() {
    const store = getDemoStore();
    const nowStr = new Date().toISOString().slice(0, 19);
    const createdAt = nowStr.replace('T', ' ');
    const teamList = store.teams || [];

    const settingsRows = [
      ['NAMA_TURNAMEN', (store.settings && store.settings.title) || 'PUBG Mobile Indonesia Championship 2026', 'Judul utama turnamen'],
      ['SUB_HEADER', (store.settings && store.settings.subHeader) || '', 'Sub judul turnamen'],
      ['MY_TEAM_NAME', (store.settings && store.settings.myTeamName) || '', 'Tim utama My Team'],
      ['POINT_CHICKEN', '3', 'Poin Juara 1'],
      ['POINT_TOP2', '2', 'Poin Juara 2'],
      ['POINT_TOP3', '1', 'Poin Juara 3'],
      ['POINT_LAINNYA', '0', 'Poin #4+']
    ];

    const adminsRows = (store.admins || []).map(a => [
      a.adminId || 'ADM001',
      a.username || 'admin',
      a.passwordHash || 'admin123',
      a.role || 'Super Admin',
      a.name || a.username || 'Admin Utama',
      createdAt
    ]);

    const teamsRows = teamList.map(t => [
      t.teamId || '',
      t.teamName || '',
      (t.inti && t.inti[0]) || '-',
      (t.inti && t.inti[1]) || '-',
      (t.inti && t.inti[2]) || '-',
      (t.inti && t.inti[3]) || '-',
      (t.cadangan && t.cadangan[0]) || '-',
      (t.cadangan && t.cadangan[1]) || '-',
      (t.cadangan && t.cadangan[2]) || '-',
      (t.cadangan && t.cadangan[3]) || '-',
      createdAt.slice(0, 10)
    ]);

    const matchesRows = (store.matches || []).map(m => [m.matchKe, m.date, 'admin', createdAt]);

    const matchDetailsRows = [];
    (store.matches || []).forEach(m => {
      const podium = new Set();
      if (m.chickenTeam) {
        matchDetailsRows.push([m.matchKe, m.chickenTeam, 1, 'Chicken Dinner (WWCD)', 3, m.date]);
        podium.add(m.chickenTeam.toLowerCase());
      }
      if (m.top2Team && m.top2Team !== '-') {
        matchDetailsRows.push([m.matchKe, m.top2Team, 2, 'Runner Up (#2)', 2, m.date]);
        podium.add(m.top2Team.toLowerCase());
      }
      if (m.top3Team && m.top3Team !== '-') {
        matchDetailsRows.push([m.matchKe, m.top3Team, 3, 'Peringkat #3', 1, m.date]);
        podium.add(m.top3Team.toLowerCase());
      }
      let rOther = 4;
      teamList.forEach(t => {
        if (t.teamName && !podium.has(t.teamName.toLowerCase())) {
          matchDetailsRows.push([m.matchKe, t.teamName, rOther++, 'Peringkat #4+', 0, m.date]);
        }
      });
    });

    (store.penalties || []).forEach(p => {
      const mag = Math.abs(Number(p.points || 0));
      matchDetailsRows.push([p.matchKe, p.teamName, 0, `Sanksi Pelanggaran: ${p.reason || 'Pelanggaran'} (-${mag} Poin)`, -mag, p.date]);
    });

    const playerStatsRows = (store.playerStats || []).map((ps, idx) => [
      ps.statId || ('PS' + String(idx + 1).padStart(3, '0')),
      ps.matchKe,
      ps.date,
      ps.teamName,
      ps.playerName,
      ps.kill,
      ps.assist,
      ps.damage,
      'admin',
      createdAt
    ]);

    const penaltiesRows = (store.penalties || []).map((p, idx) => [
      p.penaltyId || ('PEN' + String(idx + 1).padStart(3, '0')),
      p.matchKe,
      p.date,
      p.teamName,
      -Math.abs(Number(p.points || 0)),
      p.reason || 'Pelanggaran Turnamen',
      p.recordedBy || 'admin',
      createdAt
    ]);

    return {
      schema: 'pubg-rekap-backup-v1',
      version: '1.0',
      exportedAt: nowStr,
      exportedBy: (appState.adminUser && appState.adminUser.username) || 'admin',
      source: 'web-standalone',
      sheets: {
        Settings: { headers: ['Kunci', 'Nilai', 'Keterangan'], rows: settingsRows },
        Admins: { headers: ['AdminID', 'Username', 'PasswordHash', 'Peran', 'NamaLengkap', 'DibuatPada'], rows: adminsRows },
        Teams: { headers: ['TeamID', 'NamaTim', 'Inti1', 'Inti2', 'Inti3', 'Inti4', 'Cadangan1', 'Cadangan2', 'Cadangan3', 'Cadangan4', 'DibuatPada'], rows: teamsRows },
        Matches: { headers: ['MatchKe', 'Tanggal', 'DicatatOleh', 'DibuatPada'], rows: matchesRows },
        MatchDetails: { headers: ['MatchKe', 'NamaTim', 'Peringkat', 'KeteranganHasil', 'Poin', 'Tanggal'], rows: matchDetailsRows },
        PlayerStats: { headers: ['StatID', 'MatchKe', 'Tanggal', 'NamaTim', 'NamaPlayer', 'Kill', 'Assist', 'Damage', 'DicatatOleh', 'DibuatPada'], rows: playerStatsRows },
        Penalties: { headers: ['PenaltyID', 'MatchKe', 'Tanggal', 'NamaTim', 'PoinPengurangan', 'Keterangan', 'DicatatOleh', 'DibuatPada'], rows: penaltiesRows }
      }
    };
  }

  function buildCsvWithBom(headers, rows) {
    const escapeCell = (val) => {
      const s = val === undefined || val === null ? '' : String(val);
      return /[",\r\n]/.test(s) ? ('"' + s.replace(/"/g, '""') + '"') : s;
    };
    const lines = [headers.map(escapeCell).join(',')];
    (rows || []).forEach(r => lines.push(r.map(escapeCell).join(',')));
    return '\uFEFF' + lines.join('\r\n');
  }

  function buildSqlFromBackup(backup) {
    const sqlEsc = (val) => "'" + String(val === undefined || val === null ? '' : val).replace(/'/g, "''") + "'";
    const numOrZero = (val) => {
      const n = Number(val);
      return isNaN(n) || !isFinite(n) ? 0 : n;
    };
    const parts = [
      '-- ============================================================================',
      '-- BACKUP DATABASE PORTAL TURNAMEN PUBG MOBILE (POSTGRESQL / MYSQL / SQLITE)',
      `-- Diekspor pada: ${backup.exportedAt || ''} oleh ${backup.exportedBy || 'admin'}`,
      `-- Schema: ${backup.schema || 'pubg-rekap-backup-v1'}`,
      '-- ============================================================================',
      '',
      'CREATE TABLE IF NOT EXISTS settings (kunci VARCHAR(100) PRIMARY KEY, nilai TEXT, keterangan TEXT);',
      'CREATE TABLE IF NOT EXISTS admins (admin_id VARCHAR(40) PRIMARY KEY, username VARCHAR(80) UNIQUE NOT NULL, password_hash VARCHAR(255) NOT NULL, peran VARCHAR(60), nama_lengkap VARCHAR(120), dibuat_pada VARCHAR(40));',
      'CREATE TABLE IF NOT EXISTS teams (team_id VARCHAR(40) PRIMARY KEY, nama_tim VARCHAR(120) UNIQUE NOT NULL, inti1 VARCHAR(80), inti2 VARCHAR(80), inti3 VARCHAR(80), inti4 VARCHAR(80), cadangan1 VARCHAR(80), cadangan2 VARCHAR(80), cadangan3 VARCHAR(80), cadangan4 VARCHAR(80), dibuat_pada VARCHAR(40));',
      'CREATE TABLE IF NOT EXISTS matches (match_ke INT NOT NULL, tanggal VARCHAR(20) NOT NULL, dicatat_oleh VARCHAR(80), dibuat_pada VARCHAR(40));',
      'CREATE TABLE IF NOT EXISTS match_details (match_ke INT NOT NULL, nama_tim VARCHAR(120) NOT NULL, peringkat INT NOT NULL, keterangan_hasil VARCHAR(255), poin INT NOT NULL, tanggal VARCHAR(20));',
      'CREATE TABLE IF NOT EXISTS player_stats (stat_id VARCHAR(40) PRIMARY KEY, match_ke INT NOT NULL, tanggal VARCHAR(20) NOT NULL, nama_tim VARCHAR(120) NOT NULL, nama_player VARCHAR(100) NOT NULL, kills INT NOT NULL, assists INT NOT NULL, damage INT NOT NULL, dicatat_oleh VARCHAR(80), dibuat_pada VARCHAR(40));',
      'CREATE TABLE IF NOT EXISTS penalties (penalty_id VARCHAR(40) PRIMARY KEY, match_ke INT NOT NULL, tanggal VARCHAR(20) NOT NULL, nama_tim VARCHAR(120) NOT NULL, poin_pengurangan INT NOT NULL, keterangan TEXT, dicatat_oleh VARCHAR(80), dibuat_pada VARCHAR(40));',
      ''
    ];

    const s = backup.sheets || {};
    const emit = (sheetKey, tableName, cols, numericIdxs) => {
      const entry = s[sheetKey];
      if (!entry || !Array.isArray(entry.rows) || entry.rows.length === 0) return;
      parts.push(`-- Data ${sheetKey} (${entry.rows.length} baris)`);
      entry.rows.forEach(r => {
        const vals = cols.map((_, idx) => numericIdxs.has(idx) ? numOrZero(r[idx]) : sqlEsc(r[idx]));
        parts.push(`INSERT INTO ${tableName} (${cols.join(', ')}) VALUES (${vals.join(', ')});`);
      });
      parts.push('');
    };

    emit('Settings', 'settings', ['kunci', 'nilai', 'keterangan'], new Set());
    emit('Admins', 'admins', ['admin_id', 'username', 'password_hash', 'peran', 'nama_lengkap', 'dibuat_pada'], new Set());
    emit('Teams', 'teams', ['team_id', 'nama_tim', 'inti1', 'inti2', 'inti3', 'inti4', 'cadangan1', 'cadangan2', 'cadangan3', 'cadangan4', 'dibuat_pada'], new Set());
    emit('Matches', 'matches', ['match_ke', 'tanggal', 'dicatat_oleh', 'dibuat_pada'], new Set([0]));
    emit('MatchDetails', 'match_details', ['match_ke', 'nama_tim', 'peringkat', 'keterangan_hasil', 'poin', 'tanggal'], new Set([0, 2, 4]));
    emit('PlayerStats', 'player_stats', ['stat_id', 'match_ke', 'tanggal', 'nama_tim', 'nama_player', 'kills', 'assists', 'damage', 'dicatat_oleh', 'dibuat_pada'], new Set([1, 5, 6, 7]));
    emit('Penalties', 'penalties', ['penalty_id', 'match_ke', 'tanggal', 'nama_tim', 'poin_pengurangan', 'keterangan', 'dicatat_oleh', 'dibuat_pada'], new Set([1, 4]));

    return parts.join('\n');
  }

  function buildXlsxUint8ArrayFromBackup(backup) {
    if (typeof XLSX === 'undefined') return null;
    try {
      const wb = XLSX.utils.book_new();
      const sheets = backup.sheets || {};
      Object.keys(sheets).forEach(sName => {
        const entry = sheets[sName];
        const aoa = [entry.headers || [], ...(entry.rows || [])];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        XLSX.utils.book_append_sheet(wb, ws, sName.slice(0, 31));
      });
      const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
      return new Uint8Array(out);
    } catch (e) {
      return null;
    }
  }

  function buildBackupReadme(backup) {
    const sheets = backup.sheets || {};
    const counts = Object.keys(sheets).map(k => `- ${k}: ${(sheets[k].rows || []).length} baris`).join('\n');
    return [
      'PORTAL REKAP TURNAMEN PUBG MOBILE - ARSIP BACKUP LINTAS VERSI',
      '================================================================',
      `Diekspor pada : ${backup.exportedAt || ''}`,
      `Admin         : ${backup.exportedBy || 'admin'}`,
      `Sumber        : ${backup.source || ''}`,
      `Schema        : ${backup.schema || 'pubg-rekap-backup-v1'}`,
      '',
      'RINGKASAN DATA:',
      counts,
      '',
      'ISI ARSIP ZIP:',
      '1. backup_universal.json -> File utama untuk Restore otomatis di menu Pengaturan Admin (Google Apps Script maupun Web Vercel).',
      '2. sheets_csv/*.csv      -> 7 file CSV UTF-8 untuk impor manual ke Google Sheets / Microsoft Excel.',
      '3. database_web.sql      -> Skrip SQL (PostgreSQL / MySQL / SQLite) siap pakai untuk Web Deploy (Vercel + Supabase/Neon).',
      '4. PUBG_Backup_Workbook.xlsx -> Workbook Excel lengkap 7 sheet (jika SheetJS tersedia).',
      '',
      'CATATAN KEAMANAN:',
      'Arsip ini berisi data kredensial admin di sheet Admins. Simpan di tempat yang aman.'
    ].join('\n');
  }

  function buildBackupZipEntries(backup) {
    const entries = [
      { name: 'backup_universal.json', data: JSON.stringify(backup, null, 2) },
      { name: 'database_web.sql', data: buildSqlFromBackup(backup) },
      { name: 'README_RESTORE.txt', data: buildBackupReadme(backup) }
    ];
    const sheets = backup.sheets || {};
    Object.keys(sheets).forEach(sName => {
      const entry = sheets[sName];
      entries.push({
        name: `sheets_csv/${sName}.csv`,
        data: buildCsvWithBom(entry.headers || [], entry.rows || [])
      });
    });
    const xlsxBytes = buildXlsxUint8ArrayFromBackup(backup);
    if (xlsxBytes) {
      entries.push({ name: 'PUBG_Backup_Workbook.xlsx', data: xlsxBytes });
    }
    return entries;
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function fetchBackupSnapshotForClient(onDone, onFail) {
    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          if (res && res.success && res.backup) onDone(res.backup);
          else onFail(res ? res.message : 'Gagal mengambil data backup.');
        })
        .withFailureHandler(err => onFail('Error koneksi server: ' + err.toString()))
        .exportFullBackupSnapshot(appState.adminToken);
    } else {
      setTimeout(() => onDone(buildBackupFromDemoStore()), 150);
    }
  }

  function downloadFullBackupZip() {
    if (!isAdminSession()) {
      showToast('Hanya Admin yang dapat mengunduh backup database.', false);
      return;
    }
    const btn = document.getElementById('btnDownloadBackupZip');
    if (btn) { btn.disabled = true; btn.innerText = 'Menyiapkan Arsip...'; }

    fetchBackupSnapshotForClient(
      backup => {
        try {
          const entries = buildBackupZipEntries(backup);
          const zipBytes = ZipEngine.createZip(entries);
          const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
          triggerBlobDownload(new Blob([zipBytes], { type: 'application/zip' }), `PUBG_Backup_${stamp}.zip`);
          showToast(`Arsip backup multi-format (.zip, ${entries.length} file) berhasil diunduh!`, true);
        } catch (err) {
          showToast('Gagal membuat arsip ZIP: ' + err.toString(), false);
        } finally {
          if (btn) { btn.disabled = false; btn.innerText = 'Download Backup (.zip)'; }
        }
      },
      errMsg => {
        if (btn) { btn.disabled = false; btn.innerText = 'Download Backup (.zip)'; }
        showToast(errMsg, false);
      }
    );
  }

  function downloadFullBackupJson() {
    if (!isAdminSession()) {
      showToast('Hanya Admin yang dapat mengunduh backup database.', false);
      return;
    }
    const btn = document.getElementById('btnDownloadBackupJson');
    if (btn) { btn.disabled = true; btn.innerText = 'Menyiapkan JSON...'; }

    fetchBackupSnapshotForClient(
      backup => {
        if (btn) { btn.disabled = false; btn.innerText = 'Download JSON Saja'; }
        const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
        triggerBlobDownload(blob, `PUBG_Backup_${stamp}.json`);
        showToast('Backup JSON universal berhasil diunduh!', true);
      },
      errMsg => {
        if (btn) { btn.disabled = false; btn.innerText = 'Download JSON Saja'; }
        showToast(errMsg, false);
      }
    );
  }

  let pendingRestoreBackupPayload = null;

  async function handleRestoreFileSelect(inputEl) {
    const preview = document.getElementById('restoreFilePreviewInfo');
    pendingRestoreBackupPayload = null;
    if (!inputEl || !inputEl.files || inputEl.files.length === 0) {
      if (preview) preview.style.display = 'none';
      return;
    }

    const file = inputEl.files[0];
    try {
      let parsed = null;
      if (/\.json$/i.test(file.name)) {
        const txt = await file.text();
        parsed = JSON.parse(txt);
      } else {
        const buf = await file.arrayBuffer();
        parsed = await ZipEngine.extractBackupJsonFromZip(buf);
      }

      if (!parsed || !parsed.sheets || typeof parsed.sheets !== 'object') {
        throw new Error('Struktur backup tidak valid (bagian sheets tidak ditemukan).');
      }

      pendingRestoreBackupPayload = parsed;
      const sh = parsed.sheets;
      const countOf = (k) => (sh[k] && Array.isArray(sh[k].rows)) ? sh[k].rows.length : 0;
      if (preview) {
        preview.style.display = 'block';
        preview.innerHTML = `
          <div><strong>File siap dipulihkan:</strong> ${escapeHtml(file.name)}</div>
          <div style="color:var(--text-muted); margin-top:4px;">
            Sumber: <strong>${escapeHtml(parsed.source || '-')}</strong> • Tanggal Ekspor: <strong>${escapeHtml(parsed.exportedAt || '-')}</strong><br>
            Isi: <strong>${countOf('Teams')}</strong> Tim • <strong>${countOf('Matches')}</strong> Match • <strong>${countOf('PlayerStats')}</strong> Log Pemain • <strong>${countOf('Penalties')}</strong> Pelanggaran
          </div>
        `;
      }
    } catch (err) {
      pendingRestoreBackupPayload = null;
      if (preview) {
        preview.style.display = 'block';
        preview.innerHTML = `<span style="color:#EF4444;">Gagal membaca file backup: ${escapeHtml(err.message || err.toString())}</span>`;
      }
      showToast('File backup tidak valid: ' + (err.message || err.toString()), false);
    }
  }

  function restoreDemoStoreFromBackup(store, backupPayload, activeAdmin) {
    const sh = backupPayload.sheets || {};
    const toObjs = (key) => {
      const entry = sh[key];
      if (!entry || !Array.isArray(entry.rows)) return [];
      const hdrs = Array.isArray(entry.headers) ? entry.headers : [];
      return entry.rows.map(r => {
        if (Array.isArray(r)) {
          const obj = {};
          hdrs.forEach((h, i) => { obj[h] = r[i] !== undefined ? r[i] : ''; });
          return obj;
        }
        return r && typeof r === 'object' ? r : {};
      });
    };

    const setMap = {};
    toObjs('Settings').forEach(s => {
      const k = String(s.Kunci || '').toUpperCase();
      if (k) setMap[k] = String(s.Nilai || '');
    });
    store.settings = {
      title: setMap.NAMA_TURNAMEN || 'PUBG Mobile Indonesia Championship 2026',
      subHeader: setMap.SUB_HEADER || 'Rekapitulasi akumulasi poin, perolehan WWCD, dan evaluasi performa turnamen.',
      myTeamName: setMap.MY_TEAM_NAME || ''
    };

    const admins = toObjs('Admins')
      .filter(a => String(a.Username || '').trim() && String(a.PasswordHash || '').trim())
      .map(a => ({
        adminId: String(a.AdminID || 'ADM001'),
        username: String(a.Username).trim(),
        passwordHash: String(a.PasswordHash).trim(),
        role: String(a.Peran || 'Admin'),
        name: String(a.NamaLengkap || a.Username).trim()
      }));
    if (activeAdmin && !admins.some(a => a.username.toLowerCase() === activeAdmin.username.toLowerCase())) {
      admins.unshift(activeAdmin);
    }
    store.admins = admins;

    store.teams = toObjs('Teams').filter(t => String(t.NamaTim || '').trim()).map((t, idx) => ({
      teamId: String(t.TeamID || ('T' + String(idx + 1).padStart(2, '0'))),
      teamName: String(t.NamaTim).trim(),
      inti: [t.Inti1 || '-', t.Inti2 || '-', t.Inti3 || '-', t.Inti4 || '-'],
      cadangan: [t.Cadangan1 || '-', t.Cadangan2 || '-', t.Cadangan3 || '-', t.Cadangan4 || '-']
    }));

    const details = toObjs('MatchDetails');
    store.matches = toObjs('Matches').filter(m => Number(m.MatchKe) > 0).map(m => {
      const mKe = Number(m.MatchKe);
      const mDate = normalizeGlobalDateYmd(m.Tanggal) || String(m.Tanggal || '').slice(0, 10);
      const mMonth = mDate.slice(0, 7);
      const dets = details.filter(d => {
        if (Number(d.MatchKe) !== mKe) return false;
        const dDate = normalizeGlobalDateYmd(d.Tanggal);
        return !dDate || dDate.slice(0, 7) === mMonth;
      });
      const r1 = dets.find(d => Number(d.Peringkat) === 1);
      const r2 = dets.find(d => Number(d.Peringkat) === 2);
      const r3 = dets.find(d => Number(d.Peringkat) === 3);
      return {
        matchKe: mKe,
        date: mDate,
        chickenTeam: r1 ? String(r1.NamaTim || '').trim() : '-',
        top2Team: r2 ? String(r2.NamaTim || '').trim() : '-',
        top3Team: r3 ? String(r3.NamaTim || '').trim() : '-'
      };
    });

    store.penalties = toObjs('Penalties').filter(p => String(p.NamaTim || '').trim()).map(p => ({
      penaltyId: String(p.PenaltyID || ''),
      matchKe: Number(p.MatchKe || 1),
      date: normalizeGlobalDateYmd(p.Tanggal) || String(p.Tanggal || '').slice(0, 10),
      teamName: String(p.NamaTim).trim(),
      points: Math.abs(Number(p.PoinPengurangan || 0)),
      deductedPoints: -Math.abs(Number(p.PoinPengurangan || 0)),
      reason: String(p.Keterangan || '').trim(),
      recordedBy: String(p.DicatatOleh || 'admin').trim()
    }));

    store.playerStats = toObjs('PlayerStats').filter(ps => String(ps.NamaPlayer || '').trim()).map((ps, idx) => ({
      statId: String(ps.StatID || ('PS' + String(idx + 1).padStart(3, '0'))),
      matchKe: Number(ps.MatchKe || 1),
      date: normalizeGlobalDateYmd(ps.Tanggal) || String(ps.Tanggal || '').slice(0, 10),
      teamName: String(ps.NamaTim || '').trim(),
      playerName: String(ps.NamaPlayer).trim(),
      kill: Number(ps.Kill || 0),
      assist: Number(ps.Assist || 0),
      damage: Number(ps.Damage || 0)
    }));
  }

  function submitRestoreDatabase(e) {
    e.preventDefault();
    if (!isAdminSession()) {
      showToast('Akses ditolak! Anda harus login sebagai Admin.', false);
      return;
    }
    if (!pendingRestoreBackupPayload) {
      showToast('Harap pilih file backup .zip atau .json yang valid terlebih dahulu!', false);
      return;
    }
    const confirmUser = document.getElementById('restoreConfirmUsername').value.trim();
    const confirmPass = document.getElementById('restoreConfirmPassword').value.trim();
    const checked = document.getElementById('restoreConfirmCheck').checked;

    if (!checked) {
      showToast('Harap centang konfirmasi restore database.', false);
      return;
    }

    const btn = document.getElementById('btnRestoreDatabaseSubmit');
    btn.disabled = true;
    btn.innerText = 'Memulihkan Data...';

    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(res => {
          btn.disabled = false;
          btn.innerText = 'Restore Database Sekarang';
          if (res && res.success) {
            document.getElementById('restoreDatabaseForm').reset();
            const preview = document.getElementById('restoreFilePreviewInfo');
            if (preview) preview.style.display = 'none';
            pendingRestoreBackupPayload = null;
            appState.selectedMyTeam = '';
            appState.activePlayerName = '';
            loadAdminAccountsList();
            loadDashboardData();
            showToast(res.message, true);
          } else {
            showToast(res ? res.message : 'Gagal merestore database.', false);
          }
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          btn.innerText = 'Restore Database Sekarang';
          showToast('Error: ' + err.toString(), false);
        })
        .restoreDatabaseFromBackup(appState.adminToken, confirmUser, confirmPass, pendingRestoreBackupPayload);
    } else {
      setTimeout(() => {
        btn.disabled = false;
        btn.innerText = 'Restore Database Sekarang';
        const store = getDemoStore();
        const curUser = appState.adminUser ? appState.adminUser.username : 'admin';
        if (confirmUser.toLowerCase() !== curUser.toLowerCase()) {
          showToast('ID Admin konfirmasi harus sesuai dengan akun Admin yang sedang login.', false);
          return;
        }
        const matched = store.admins.find(a => a.username.toLowerCase() === confirmUser.toLowerCase() && a.passwordHash === confirmPass);
        if (!matched) {
          showToast('ID Admin atau Password konfirmasi salah!', false);
          return;
        }
        restoreDemoStoreFromBackup(store, pendingRestoreBackupPayload, matched);
        saveDemoStore();
        document.getElementById('restoreDatabaseForm').reset();
        const preview = document.getElementById('restoreFilePreviewInfo');
        if (preview) preview.style.display = 'none';
        pendingRestoreBackupPayload = null;
        appState.selectedMyTeam = '';
        appState.activePlayerName = '';
        loadAdminAccountsList();
        loadDashboardData();
        showToast(`Restore database berhasil (Demo)! (${store.teams.length} tim, ${store.matches.length} match dipulihkan).`, true);
      }, 300);
    }
  }

  // ========================================================================
  // 7. TEMA, TOAST, & DATA MOCK
  // ========================================================================
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    const lbl = document.getElementById('themeToggleLabel');
    if (lbl) {
      if (t === 'light') lbl.innerText = 'Mode Gelap';
      else if (t === 'dark') lbl.innerText = 'Mode AMOLED';
      else lbl.innerText = 'Mode Terang';
    }
  }

  function toggleDarkLightTheme() {
    if (appState.theme === 'light') appState.theme = 'dark';
    else if (appState.theme === 'dark') appState.theme = 'amoled';
    else appState.theme = 'light';
    localStorage.setItem('pubg_theme', appState.theme);
    applyTheme(appState.theme);
    const myTeam = (appState.data && appState.data.myTeam) ? appState.data.myTeam : null;
    if (myTeam && myTeam.playerSummaries && appState.activePlayerName) {
      renderPlayerChart(myTeam.playerSummaries[appState.activePlayerName], appState.activeChartMetric);
    }
    if (appState.data) {
      renderDashboardTeamPointsChart(appState.data.leaderboard || [], appState.data.teamPointsTrend || null, appState.dashboardChartMode);
    }
    showToast('Beralih ke ' + (appState.theme === 'amoled' ? 'Mode AMOLED (Pitch Black)' : (appState.theme === 'dark' ? 'Mode Gelap' : 'Mode Terang')), true);
  }

  function setLoginTab(tab) {
    const adminTab = document.getElementById('tabLoginAdmin');
    const guestTab = document.getElementById('tabLoginGuest');
    const adminPanel = document.getElementById('loginAdminPanel');
    const guestPanel = document.getElementById('loginGuestPanel');
    if (!adminTab || !guestTab || !adminPanel || !guestPanel) return;

    if (tab === 'admin') {
      adminTab.style.background = 'var(--bg-surface)';
      adminTab.style.color = 'var(--primary)';
      adminTab.style.boxShadow = '0 2px 6px rgba(0,0,0,0.06)';
      guestTab.style.background = 'transparent';
      guestTab.style.color = 'var(--text-muted)';
      guestTab.style.boxShadow = 'none';
      adminPanel.style.display = 'block';
      guestPanel.style.display = 'none';
    } else {
      guestTab.style.background = 'var(--bg-surface)';
      guestTab.style.color = 'var(--primary)';
      guestTab.style.boxShadow = '0 2px 6px rgba(0,0,0,0.06)';
      adminTab.style.background = 'transparent';
      adminTab.style.color = 'var(--text-muted)';
      adminTab.style.boxShadow = 'none';
      adminPanel.style.display = 'none';
      guestPanel.style.display = 'block';
    }
  }

  function showToast(msg, isSuccess = true) {
    const bubble = document.getElementById('appToast');
    const icon = document.getElementById('toastIcon');
    const txt = document.getElementById('toastMsg');
    if (!bubble) return;

    icon.innerHTML = isSuccess ? '<svg viewBox="0 0 256 256" width="16" height="16" fill="currentColor"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm45.66,85.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z"/></svg>' : '<svg viewBox="0 0 256 256" width="16" height="16" fill="currentColor"><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm-8-80V80a8,8,0,0,1,16,0v56a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,172Z"/></svg>';
    txt.innerText = msg;
    bubble.style.display = 'flex';

    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => {
      bubble.style.display = 'none';
    }, 3500);
  }

  let _demoStoreCache = null;

  function createDefaultDemoStore() {
    const playerStats = [];
    const rawH = {
      "Zuxxy": [
        { matchKe: 1, date: "2026-11-21", kill: 4, assist: 2, damage: 620 },
        { matchKe: 2, date: "2026-11-21", kill: 2, assist: 1, damage: 390 },
        { matchKe: 3, date: "2026-11-22", kill: 3, assist: 3, damage: 520 },
        { matchKe: 4, date: "2026-11-22", kill: 5, assist: 2, damage: 710 },
        { matchKe: 5, date: "2026-11-22", kill: 1, assist: 2, damage: 280 },
        { matchKe: 6, date: "2026-11-23", kill: 6, assist: 3, damage: 810 },
        { matchKe: 7, date: "2026-11-23", kill: 4, assist: 2, damage: 590 },
        { matchKe: 8, date: "2026-11-23", kill: 3, assist: 2, damage: 470 }
      ],
      "Luxxy": [
        { matchKe: 1, date: "2026-11-21", kill: 3, assist: 3, damage: 510 },
        { matchKe: 2, date: "2026-11-21", kill: 4, assist: 2, damage: 580 },
        { matchKe: 3, date: "2026-11-22", kill: 2, assist: 1, damage: 340 },
        { matchKe: 4, date: "2026-11-22", kill: 4, assist: 4, damage: 630 },
        { matchKe: 5, date: "2026-11-22", kill: 2, assist: 1, damage: 310 },
        { matchKe: 6, date: "2026-11-23", kill: 3, assist: 2, damage: 480 },
        { matchKe: 7, date: "2026-11-23", kill: 5, assist: 3, damage: 690 },
        { matchKe: 8, date: "2026-11-23", kill: 3, assist: 2, damage: 440 }
      ],
      "Ryzen": [
        { matchKe: 1, date: "2026-11-21", kill: 5, assist: 1, damage: 740 },
        { matchKe: 2, date: "2026-11-21", kill: 3, assist: 2, damage: 490 },
        { matchKe: 3, date: "2026-11-22", kill: 6, assist: 2, damage: 850 },
        { matchKe: 4, date: "2026-11-22", kill: 7, assist: 1, damage: 920 },
        { matchKe: 5, date: "2026-11-22", kill: 3, assist: 2, damage: 460 },
        { matchKe: 6, date: "2026-11-23", kill: 5, assist: 3, damage: 760 },
        { matchKe: 7, date: "2026-11-23", kill: 6, assist: 2, damage: 830 },
        { matchKe: 8, date: "2026-11-23", kill: 4, assist: 1, damage: 580 }
      ],
      "Genfos": [
        { matchKe: 1, date: "2026-11-21", kill: 2, assist: 4, damage: 380 },
        { matchKe: 2, date: "2026-11-21", kill: 1, assist: 3, damage: 260 },
        { matchKe: 3, date: "2026-11-22", kill: 2, assist: 3, damage: 410 },
        { matchKe: 4, date: "2026-11-22", kill: 3, assist: 2, damage: 450 },
        { matchKe: 5, date: "2026-11-22", kill: 1, assist: 1, damage: 210 },
        { matchKe: 6, date: "2026-11-23", kill: 4, assist: 1, damage: 520 },
        { matchKe: 7, date: "2026-11-23", kill: 2, assist: 4, damage: 390 },
        { matchKe: 8, date: "2026-11-23", kill: 2, assist: 3, damage: 360 }
      ]
    };
    let psCounter = 1;
    Object.keys(rawH).forEach(pName => {
      rawH[pName].forEach(r => {
        playerStats.push({
          statId: 'PS' + String(psCounter++).padStart(3, '0'),
          matchKe: r.matchKe,
          date: r.date,
          teamName: 'Bigetron Red Aliens',
          playerName: pName,
          kill: r.kill,
          assist: r.assist,
          damage: r.damage
        });
      });
    });

    return {
      settings: {
        title: "PUBG Mobile Indonesia Championship 2026",
        subHeader: "Rekapitulasi akumulasi poin, perolehan WWCD, dan evaluasi performa turnamen.",
        myTeamName: "Bigetron Red Aliens"
      },
      admins: [
        { adminId: "ADM001", username: "admin", passwordHash: "admin123", name: "Kevin Hutomo Hardjoso", role: "Super Admin" }
      ],
      teams: [
        { teamId: "T01", teamName: "Bigetron Red Aliens", inti: ["Zuxxy", "Luxxy", "Ryzen", "Genfos"], cadangan: ["UHigh", "Misery", "-", "-"] },
        { teamId: "T02", teamName: "Alter Ego Ares", inti: ["Rosemary", "Okta", "Alva", "Hans4you"], cadangan: ["Badru", "Zasbe", "-", "-"] },
        { teamId: "T03", teamName: "RRQ Ryu", inti: ["Nerpehko", "Asaa", "Noerc2", "Hexaz"], cadangan: ["Valdemort", "-", "-", "-"] },
        { teamId: "T04", teamName: "Morph Team", inti: ["Boboho", "Frenzzy", "Rocky", "Yummy"], cadangan: ["Mabro", "-", "-", "-"] },
        { teamId: "T05", teamName: "BOOM Esports", inti: ["Reizy", "Ponbit", "Flyboy", "Kent"], cadangan: ["Keymine", "-", "-", "-"] },
        { teamId: "T06", teamName: "EVOS Reborn", inti: ["Microboy", "RedFace", "Linxx", "Lapar"], cadangan: ["S1nyo", "-", "-", "-"] },
        { teamId: "T07", teamName: "Genesis Dogma", inti: ["Satar", "Nicesss", "Daybot", "Booms"], cadangan: ["Bangky", "-", "-", "-"] },
        { teamId: "T08", teamName: "Dewa United", inti: ["Ucup", "Spade", "Steve", "2you"], cadangan: ["Jo", "-", "-", "-"] },
        { teamId: "T09", teamName: "(Team Tambahan A)", inti: ["-", "-", "-", "-"], cadangan: ["-", "-", "-", "-"] },
        { teamId: "T10", teamName: "(Team Tambahan B)", inti: ["-", "-", "-", "-"], cadangan: ["-", "-", "-", "-"] },
        { teamId: "T11", teamName: "(Team Tambahan C)", inti: ["-", "-", "-", "-"], cadangan: ["-", "-", "-", "-"] },
        { teamId: "T12", teamName: "(Team Tambahan D)", inti: ["-", "-", "-", "-"], cadangan: ["-", "-", "-", "-"] },
        { teamId: "T13", teamName: "(Team Tambahan E)", inti: ["-", "-", "-", "-"], cadangan: ["-", "-", "-", "-"] },
        { teamId: "T14", teamName: "(Team Tambahan F)", inti: ["-", "-", "-", "-"], cadangan: ["-", "-", "-", "-"] },
        { teamId: "T15", teamName: "(Team Tambahan G)", inti: ["-", "-", "-", "-"], cadangan: ["-", "-", "-", "-"] },
        { teamId: "T16", teamName: "(Team Tambahan H)", inti: ["-", "-", "-", "-"], cadangan: ["-", "-", "-", "-"] }
      ],
      matches: [
        { matchKe: 8, date: "2026-11-23", chickenTeam: "RRQ Ryu", top2Team: "Bigetron Red Aliens", top3Team: "Alter Ego Ares" },
        { matchKe: 7, date: "2026-11-23", chickenTeam: "Bigetron Red Aliens", top2Team: "BOOM Esports", top3Team: "RRQ Ryu" },
        { matchKe: 6, date: "2026-11-23", chickenTeam: "Bigetron Red Aliens", top2Team: "Alter Ego Ares", top3Team: "BOOM Esports" },
        { matchKe: 5, date: "2026-11-22", chickenTeam: "EVOS Reborn", top2Team: "Alter Ego Ares", top3Team: "Bigetron Red Aliens" },
        { matchKe: 4, date: "2026-11-22", chickenTeam: "Bigetron Red Aliens", top2Team: "Alter Ego Ares", top3Team: "RRQ Ryu" },
        { matchKe: 3, date: "2026-11-22", chickenTeam: "Alter Ego Ares", top2Team: "Bigetron Red Aliens", top3Team: "Genesis Dogma" },
        { matchKe: 2, date: "2026-11-21", chickenTeam: "Alter Ego Ares", top2Team: "Bigetron Red Aliens", top3Team: "RRQ Ryu" },
        { matchKe: 1, date: "2026-11-21", chickenTeam: "Morph Team", top2Team: "Bigetron Red Aliens", top3Team: "BOOM Esports" }
      ],
      penalties: [],
      playerStats: playerStats
    };
  }

  function getDemoStore() {
    if (_demoStoreCache) return _demoStoreCache;
    try {
      const saved = null;
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.teams) && Array.isArray(parsed.matches)) {
          _demoStoreCache = parsed;
          return _demoStoreCache;
        }
      }
    } catch (e) {}
    _demoStoreCache = createDefaultDemoStore();
    return _demoStoreCache;
  }

  function saveDemoStore() {
    if (!_demoStoreCache) return;
    try {
      // demo localStorage disabled
    } catch (e) {}
  }

  function demoCascadeRename(store, oldName, newName) {
    const cleanOld = String(oldName || '').trim().toLowerCase();
    if (!cleanOld) return;
    (store.matches || []).forEach(m => {
      if (String(m.chickenTeam || '').toLowerCase() === cleanOld) m.chickenTeam = newName;
      if (String(m.top2Team || '').toLowerCase() === cleanOld) m.top2Team = newName;
      if (String(m.top3Team || '').toLowerCase() === cleanOld) m.top3Team = newName;
    });
    (store.penalties || []).forEach(p => {
      if (String(p.teamName || '').toLowerCase() === cleanOld) p.teamName = newName;
    });
    (store.playerStats || []).forEach(ps => {
      if (String(ps.teamName || '').toLowerCase() === cleanOld) ps.teamName = newName;
    });
    if (store.settings && String(store.settings.myTeamName || '').toLowerCase() === cleanOld) {
      if (isAdditionalTeam(newName)) {
        const firstOfficial = (store.teams || []).find(t => !isAdditionalTeam(t.teamName));
        store.settings.myTeamName = firstOfficial ? firstOfficial.teamName : '';
      } else {
        store.settings.myTeamName = newName;
      }
    }
  }

  function getMockIndonesianDataset() {
    const store = getDemoStore();
    const allRegisteredTeams = (store.teams || []).map(t => Object.assign({}, t));
    const officialTeams = allRegisteredTeams.filter(t => !isAdditionalTeam(t.teamName));
    const gf = appState.globalFilter || { mode: 'all', value: '' };

    const rawMatches = [...(store.matches || [])]
      .sort((a, b) => (b.date !== a.date ? String(b.date).localeCompare(String(a.date)) : Number(b.matchKe) - Number(a.matchKe)))
      .map(m => Object.assign({}, m, { totalTeams: officialTeams.length }));

    const rawPenalties = [...(store.penalties || [])]
      .sort((a, b) => (b.date !== a.date ? String(b.date).localeCompare(String(a.date)) : Number(b.matchKe) - Number(a.matchKe)));

    // 1. Terapkan Filter Global
    const globalMatches = rawMatches.filter(m => isMatchInGlobalFilter(m.date, gf.mode, gf.value));
    const globalPenalties = rawPenalties.filter(p => isMatchInGlobalFilter(p.date, gf.mode, gf.value));

    // 2. Terapkan Filter Lokal Dashboard (.filter-strip) di atas Global Scope
    const refDateStr = globalMatches.length > 0 ? globalMatches[0].date : getLocalTodayYmd();
    function inPeriod(dateStr) {
      if (appState.period === 'custom' && appState.startDate && appState.endDate) {
        return dateStr >= appState.startDate && dateStr <= appState.endDate;
      }
      if (appState.period === 'today' || appState.period === 'daily') return dateStr === refDateStr;
      if (appState.period === 'week' || appState.period === 'weekly') {
        const refD = new Date(refDateStr + 'T00:00:00');
        const mD = new Date(dateStr + 'T00:00:00');
        const diffDays = (refD - mD) / 86400000;
        return diffDays >= 0 && diffDays <= 7;
      }
      if (appState.period === 'month' || appState.period === 'monthly') return dateStr.slice(0, 7) === refDateStr.slice(0, 7);
      if (appState.period === 'year' || appState.period === 'yearly') return dateStr.slice(0, 4) === refDateStr.slice(0, 4);
      return true;
    }

    const periodFilteredMatches = globalMatches.filter(m => inPeriod(m.date));
    const periodFilteredPenalties = globalPenalties.filter(p => inPeriod(p.date));

    function computeLeaderboardFromMatches(matchList, penaltyList) {
      const statsMap = {};
      officialTeams.forEach(t => {
        statsMap[t.teamName.toLowerCase()] = {
          teamId: t.teamId,
          teamName: t.teamName,
          matchesPlayed: matchList.length,
          chickenCount: 0,
          top2Count: 0,
          top3Count: 0,
          totalPoints: 0,
          winRate: 0,
          todayPoints: 0,
          prevRank: 0,
          rankDiff: 0,
          rankTrend: 'same'
        };
      });
      const latestDay = matchList.length > 0 ? matchList[0].date : refDateStr;
      matchList.forEach(m => {
        const k1 = String(m.chickenTeam || '').toLowerCase();
        const k2 = String(m.top2Team || '').toLowerCase();
        const k3 = String(m.top3Team || '').toLowerCase();
        if (statsMap[k1]) {
          statsMap[k1].chickenCount++;
          statsMap[k1].totalPoints += 3;
          if (m.date === latestDay) statsMap[k1].todayPoints += 3;
        }
        if (statsMap[k2]) {
          statsMap[k2].top2Count++;
          statsMap[k2].totalPoints += 2;
          if (m.date === latestDay) statsMap[k2].todayPoints += 2;
        }
        if (statsMap[k3]) {
          statsMap[k3].top3Count++;
          statsMap[k3].totalPoints += 1;
          if (m.date === latestDay) statsMap[k3].todayPoints += 1;
        }
      });
      (penaltyList || []).forEach(p => {
        const pk = String(p.teamName || '').toLowerCase();
        const ded = Math.abs(Number(p.points || 0));
        if (statsMap[pk]) {
          statsMap[pk].totalPoints -= ded;
          if (p.date === latestDay) statsMap[pk].todayPoints -= ded;
        }
      });
      const list = Object.values(statsMap).map(s => {
        s.winRate = s.matchesPlayed > 0 ? Number(((Math.max(0, s.totalPoints) / (s.matchesPlayed * 3)) * 100).toFixed(1)) : 0;
        return s;
      });
      list.sort((a, b) => (b.totalPoints - a.totalPoints) || (b.chickenCount - a.chickenCount) || a.teamName.localeCompare(b.teamName));
      return list.map((item, idx) => Object.assign({ rank: idx + 1 }, item));
    }

    const leaderboard = computeLeaderboardFromMatches(periodFilteredMatches, periodFilteredPenalties);
    if (periodFilteredMatches.length > 0) {
      const latestDay = periodFilteredMatches[0].date;
      const olderMatches = periodFilteredMatches.filter(m => m.date !== latestDay);
      const olderPens = periodFilteredPenalties.filter(p => p.date !== latestDay);
      if (olderMatches.length > 0) {
        const prevLb = computeLeaderboardFromMatches(olderMatches, olderPens);
        const prevRankMap = {};
        prevLb.forEach(p => { prevRankMap[p.teamName] = p.rank; });
        leaderboard.forEach(item => {
          const prevR = prevRankMap[item.teamName] || item.rank;
          item.prevRank = prevR;
          item.rankDiff = prevR - item.rank;
          item.rankTrend = item.rankDiff > 0 ? 'up' : (item.rankDiff < 0 ? 'down' : 'same');
        });
      }
    }

    const totalChickens = leaderboard.reduce((acc, t) => acc + t.chickenCount, 0);
    const activeTeamsWithWin = leaderboard.filter(t => t.matchesPlayed > 0);
    const avgWinRate = activeTeamsWithWin.length > 0
      ? Number((activeTeamsWithWin.reduce((acc, t) => acc + t.winRate, 0) / activeTeamsWithWin.length).toFixed(1))
      : 0;

    // 3. My Team Summaries & Comparison Table
    let activeMyTeamName = appState.selectedMyTeam || (store.settings && store.settings.myTeamName) || '';
    let myTeamInfo = officialTeams.find(t => t.teamName.toLowerCase() === String(activeMyTeamName).toLowerCase());
    if (!myTeamInfo) {
      myTeamInfo = officialTeams[0] || { teamName: '', inti: [], cadangan: [] };
      activeMyTeamName = myTeamInfo.teamName || '';
    }

    const intiSet = new Set((myTeamInfo.inti || []).filter(p => p && p !== '-'));
    const cadSet = new Set((myTeamInfo.cadangan || []).filter(p => p && p !== '-'));
    const myTeamSummaries = {};
    [...(myTeamInfo.inti || []), ...(myTeamInfo.cadangan || [])].filter(p => p && p !== '-').forEach(pName => {
      myTeamSummaries[pName] = {
        playerName: pName,
        teamName: activeMyTeamName,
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
        matchHistory: []
      };
    });

    (store.playerStats || [])
      .filter(ps => String(ps.teamName || '').toLowerCase() === activeMyTeamName.toLowerCase() && isMatchInGlobalFilter(ps.date, gf.mode, gf.value))
      .forEach(ps => {
        if (!myTeamSummaries[ps.playerName]) {
          myTeamSummaries[ps.playerName] = {
            playerName: ps.playerName,
            teamName: activeMyTeamName,
            role: intiSet.has(ps.playerName) ? 'Inti' : (cadSet.has(ps.playerName) ? 'Cadangan' : 'Anggota'),
            matchesPlayed: 0,
            totalKills: 0,
            avgKills: 0,
            totalAssists: 0,
            avgAssists: 0,
            totalDamage: 0,
            avgDamage: 0,
            highestKills: 0,
            highestDamage: 0,
            matchHistory: []
          };
        }
        const sum = myTeamSummaries[ps.playerName];
        const k = Number(ps.kill || 0);
        const a = Number(ps.assist || 0);
        const d = Number(ps.damage || 0);
        sum.matchesPlayed += 1;
        sum.totalKills += k;
        sum.totalAssists += a;
        sum.totalDamage += d;
        sum.highestKills = Math.max(sum.highestKills, k);
        sum.highestDamage = Math.max(sum.highestDamage, d);
        sum.matchHistory.push({
          statId: ps.statId,
          matchKe: Number(ps.matchKe || 1),
          date: ps.date,
          kill: k,
          assist: a,
          damage: d
        });
      });

    const playersObjList = Object.values(myTeamSummaries);
    const teamTotalKillsAll = playersObjList.reduce((s, p) => s + p.totalKills, 0);
    const teamTotalAssistsAll = playersObjList.reduce((s, p) => s + p.totalAssists, 0);
    const teamTotalDamageAll = playersObjList.reduce((s, p) => s + p.totalDamage, 0);

    playersObjList.forEach(ps => {
      if (ps.matchesPlayed > 0) {
        ps.avgKills = Number((ps.totalKills / ps.matchesPlayed).toFixed(2));
        ps.avgAssists = Number((ps.totalAssists / ps.matchesPlayed).toFixed(2));
        ps.avgDamage = Math.round(ps.totalDamage / ps.matchesPlayed);
      }
      ps.killContribution = teamTotalKillsAll > 0 ? Number(((ps.totalKills / teamTotalKillsAll) * 100).toFixed(1)) : 0;
      ps.assistContribution = teamTotalAssistsAll > 0 ? Number(((ps.totalAssists / teamTotalAssistsAll) * 100).toFixed(1)) : 0;
      ps.damageContribution = teamTotalDamageAll > 0 ? Number(((ps.totalDamage / teamTotalDamageAll) * 100).toFixed(1)) : 0;
      let activeAspects = 0, sumAspects = 0;
      if (teamTotalKillsAll > 0) { activeAspects++; sumAspects += ps.killContribution; }
      if (teamTotalAssistsAll > 0) { activeAspects++; sumAspects += ps.assistContribution; }
      if (teamTotalDamageAll > 0) { activeAspects++; sumAspects += ps.damageContribution; }
      ps.teamContribution = activeAspects > 0 ? Number((sumAspects / activeAspects).toFixed(1)) : 0;
      ps.matchHistory.sort((a, b) => a.matchKe - b.matchKe);
    });

    const comparisonTable = [...playersObjList]
      .sort((a, b) => (b.totalKills - a.totalKills) || (b.totalDamage - a.totalDamage))
      .map((row, i) => Object.assign({}, row, { rank: i + 1 }));

    // 4. Matrix Kalender Harian
    const calMatches = appState.calendarMonthMode === 'custom' ? globalMatches : periodFilteredMatches;
    const calPens = appState.calendarMonthMode === 'custom' ? globalPenalties : periodFilteredPenalties;
    const calTarget = resolveEffectiveCalendarYearMonth(calMatches);
    const calYear = calTarget.year || 2026;
    const calMonth = calTarget.month || 11;
    const daysInMonth = new Date(calYear, calMonth, 0).getDate();
    const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const monthNamesId = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const calPrefix = `${calYear}-${String(calMonth).padStart(2, '0')}-`;

    const matchDaysInCal = new Set();
    const dailyTeamPts = {};
    officialTeams.forEach(t => { dailyTeamPts[t.teamName.toLowerCase()] = {}; });

    calMatches.forEach(m => {
      if (String(m.date || '').startsWith(calPrefix)) {
        const dNum = parseInt(m.date.slice(8, 10), 10);
        matchDaysInCal.add(dNum);
        const k1 = String(m.chickenTeam || '').toLowerCase();
        const k2 = String(m.top2Team || '').toLowerCase();
        const k3 = String(m.top3Team || '').toLowerCase();
        if (dailyTeamPts[k1]) dailyTeamPts[k1][dNum] = (dailyTeamPts[k1][dNum] || 0) + 3;
        if (dailyTeamPts[k2]) dailyTeamPts[k2][dNum] = (dailyTeamPts[k2][dNum] || 0) + 2;
        if (dailyTeamPts[k3]) dailyTeamPts[k3][dNum] = (dailyTeamPts[k3][dNum] || 0) + 1;
      }
    });
    calPens.forEach(p => {
      if (String(p.date || '').startsWith(calPrefix)) {
        const dNum = parseInt(p.date.slice(8, 10), 10);
        const pk = String(p.teamName || '').toLowerCase();
        if (dailyTeamPts[pk]) dailyTeamPts[pk][dNum] = (dailyTeamPts[pk][dNum] || 0) - Math.abs(Number(p.points || 0));
      }
    });

    const daysHeader = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dObj = new Date(calYear, calMonth - 1, day);
      const dayOfWeek = dObj.getDay();
      daysHeader.push({
        dayNumber: day,
        dayName: dayNames[dayOfWeek],
        isSunday: dayOfWeek === 0,
        dateStr: `${calPrefix}${day < 10 ? '0' + day : day}`,
        hasMatch: matchDaysInCal.has(day)
      });
    }

    const matrixRows = officialTeams.map(t => {
      const pData = dailyTeamPts[t.teamName.toLowerCase()] || {};
      let totalPts = 0;
      const dayCells = [];
      for (let day = 1; day <= daysInMonth; day++) {
        const isMatchDay = matchDaysInCal.has(day);
        const pts = pData[day] !== undefined ? pData[day] : 0;
        totalPts += pts;
        dayCells.push({ dayNumber: day, points: pts, playedOnDay: isMatchDay, hasMatchOnDay: isMatchDay });
      }
      return { teamName: t.teamName, dayCells: dayCells, totalMonthPoints: totalPts };
    });
    matrixRows.sort((a, b) => b.totalMonthPoints - a.totalMonthPoints);

    const matchesTodayCount = globalMatches.filter(m => m.date === refDateStr).length;
    const monthMaxMatchKe = {};
    rawMatches.forEach(m => {
      const mKey = String(m.date || '').slice(0, 7);
      const mKe = Number(m.matchKe) || 0;
      if (mKey && (!monthMaxMatchKe[mKey] || mKe > monthMaxMatchKe[mKey])) {
        monthMaxMatchKe[mKey] = mKe;
      }
    });

    return {
      success: true,
      settings: Object.assign({}, store.settings || {
        title: "PUBG Mobile Indonesia Championship 2026",
        subHeader: "Rekapitulasi akumulasi poin, perolehan WWCD, dan evaluasi performa turnamen."
      }),
      summary: {
        totalMatches: periodFilteredMatches.length,
        totalChickens: totalChickens,
        avgWinRate: avgWinRate,
        topTeam: periodFilteredMatches.length > 0 ? leaderboard[0] : null
      },
      maxMatchKe: rawMatches.reduce((mx, m) => Math.max(mx, Number(m.matchKe) || 0), 0),
      monthMaxMatchKe: monthMaxMatchKe,
      leaderboard: leaderboard,
      matches: globalMatches,
      penalties: rawPenalties,
      teams: officialTeams,
      allTeamsForMatch: allRegisteredTeams,
      calendarMatrix: {
        year: calYear,
        month: calMonth,
        monthName: `${monthNamesId[calMonth - 1] || calMonth} ${calYear}`,
        daysHeader: daysHeader,
        rows: matrixRows
      },
      todayInfo: {
        targetDate: refDateStr,
        matchesToday: matchesTodayCount,
        label: "Pertandingan " + refDateStr
      },
      growthInfo: {
        targetDate: refDateStr,
        label: "Poin " + refDateStr
      },
      myTeam: {
        teamName: activeMyTeamName,
        roster: myTeamInfo,
        players: playersObjList.map(p => p.playerName),
        playerSummaries: myTeamSummaries,
        comparisonTable: comparisonTable,
        allTeamsList: officialTeams.map(t => t.teamName)
      }
    };
  }
  // ========================================================================
  // STICKY HEADER OFFSET CALCULATOR (TOP STRIP & DASHBOARD HERO PIN)
  // ========================================================================
  function updateStickyHeaderOffsets() {
    const topStrip = document.querySelector('.top-strip');
    if (topStrip) {
      const h = topStrip.offsetHeight;
      document.documentElement.style.setProperty('--top-strip-actual-height', h + 'px');
    }
  }
  window.addEventListener('resize', updateStickyHeaderOffsets);
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', updateStickyHeaderOffsets);
  }
  if (typeof ResizeObserver !== 'undefined') {
    const attachTsObserver = () => {
      const ts = document.querySelector('.top-strip');
      if (ts) new ResizeObserver(updateStickyHeaderOffsets).observe(ts);
    };
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', attachTsObserver);
    } else {
      attachTsObserver();
    }
  }
  updateStickyHeaderOffsets();

  // ========================================================================
  // WALLPAPER BACKGROUND & PARALLAX ENGINE (SEAMLESS 3D DEPTH & LERP)
  // ========================================================================
  (function initWallpaperParallax() {
    const wrap = document.getElementById('wallpaperLogoWrap');
    if (!wrap) return;

    // Hormati preferensi reduced-motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (prefersReducedMotion && prefersReducedMotion.matches) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let isTicking = false;

    // 1. Mouse Move Parallax (Desktop) - Berpusat di Dashboard (Kanan Sidebar) Bebas Lag
    function onMouseMove(e) {
      const sidebarEl = document.querySelector('.sidebar');
      const sidebarW = (sidebarEl && window.innerWidth > 900) ? sidebarEl.offsetWidth : 0;
      const dashW = window.innerWidth - sidebarW;
      const dashH = window.innerHeight;
      const normX = ((e.clientX - sidebarW) - dashW / 2) / (dashW / 2 || 1);
      const normY = (e.clientY - dashH / 2) / (dashH / 2 || 1);

      targetX = normX * 10;
      targetY = normY * 8;
      requestTick();
    }

    function requestTick() {
      if (!isTicking) {
        requestAnimationFrame(updateParallax);
        isTicking = true;
      }
    }

    function updateParallax() {
      // Lerp (Linear Interpolation) 0.08 untuk kelembutan ekstra tanpa membebani GPU
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;

      const finalY = currentY.toFixed(2);
      const finalX = currentX.toFixed(2);

      wrap.style.transform = `perspective(1000px) translate3d(${finalX}px, ${finalY}px, 0)`;

      const diffX = Math.abs(targetX - currentX);
      const diffY = Math.abs(targetY - currentY);

      if (diffX > 0.05 || diffY > 0.05) {
        requestAnimationFrame(updateParallax);
      } else {
        isTicking = false;
      }
    }

    window.addEventListener('mousemove', onMouseMove, { passive: true });
  })();

  // ========================================================================
  // 8. DONASI KOPI KE DEVELOPER (FORM VALIDASI + QRIS)
  // ========================================================================
  function isValidDonateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
  }

  function validateDonateForm() {
    const nameEl = document.getElementById('donateNameInput');
    const emailEl = document.getElementById('donateEmailInput');
    const btnPay = document.getElementById('btnDonatePay');
    const hint = document.getElementById('donateValidationHint');
    if (!nameEl || !emailEl || !btnPay) return false;

    const nameVal = nameEl.value.trim();
    const emailVal = emailEl.value.trim();
    const nameOk = nameVal.length > 0;
    const emailOk = isValidDonateEmail(emailVal);
    const valid = nameOk && emailOk;

    btnPay.disabled = !valid;
    if (hint) {
      if (valid) {
        hint.className = 'donate-validation-hint ready';
        hint.innerText = 'Data lengkap. Klik Bayar untuk menampilkan kode QRIS.';
      } else if (nameOk && emailVal.length > 0 && !emailOk) {
        hint.className = 'donate-validation-hint';
        hint.innerText = 'Masukkan format alamat email yang valid (contoh: nama@email.com).';
      } else {
        hint.className = 'donate-validation-hint';
        hint.innerText = 'Lengkapi nama dan email yang valid untuk mengaktifkan tombol Bayar.';
      }
    }
    return valid;
  }

  function backDonateToForm() {
    const stepForm = document.getElementById('donateFormStep');
    const stepQris = document.getElementById('donateQrisStep');
    if (stepQris) stepQris.style.display = 'none';
    if (stepForm) stepForm.style.display = 'block';
    validateDonateForm();
  }

  function openDonateCoffeeModal() {
    const sidebar = document.getElementById('sidebarElement');
    if (sidebar) sidebar.classList.remove('open');

    const nameEl = document.getElementById('donateNameInput');
    const emailEl = document.getElementById('donateEmailInput');
    if (nameEl) nameEl.value = '';
    if (emailEl) emailEl.value = '';

    backDonateToForm();
    openModal('donateCoffeeModal');
    sendClientActivityLog('DONATION_OPEN', {
      actor: (isAdminSession() && appState.adminUser && appState.adminUser.username) ? appState.adminUser.username : 'Tamu',
      deviceHint: getClientDeviceHint()
    });
    setTimeout(() => {
      if (nameEl) nameEl.focus();
    }, 60);
  }

  function submitDonateCoffeeForm(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (!validateDonateForm()) {
      showToast('Isi nama dan alamat email yang valid terlebih dahulu.', false);
      return false;
    }

    const nameVal = document.getElementById('donateNameInput').value.trim();
    const emailVal = document.getElementById('donateEmailInput').value.trim();
    const supName = document.getElementById('donateSupporterName');
    const supEmail = document.getElementById('donateSupporterEmail');
    if (supName) supName.innerText = nameVal;
    if (supEmail) supEmail.innerText = emailVal;

    const stepForm = document.getElementById('donateFormStep');
    const stepQris = document.getElementById('donateQrisStep');
    if (stepForm) stepForm.style.display = 'none';
    if (stepQris) stepQris.style.display = 'block';
    return true;
  }

  // Keyboard Accessibility: tutup modal aktif dengan tombol Escape
  document.addEventListener('keydown', function(e) {
    if (e.key !== 'Escape') return;
    const donateModal = document.getElementById('donateCoffeeModal');
    if (donateModal && donateModal.classList.contains('active')) {
      closeModal('donateCoffeeModal');
    }
  });

  // ========================================================================
  // DYNAMIC BUTTON EFFECTS ENGINE (RIPPLE FEEDBACK)
  // ========================================================================
  (function initDynamicButtonEffects() {
    document.addEventListener('pointerdown', function(e) {
      const btn = e.target.closest('.btn-ui, .btn-period, .btn-chart-metric, .btn-player-chip, .btn-sidebar-switch, .theme-toggle, .btn-edit-header, .btn-close-modal, .btn-action-icon');
      if (!btn || btn.disabled) return;

      const rect = btn.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'btn-dynamic-ripple';
      const size = Math.max(rect.width, rect.height) * 2;
      const x = e.clientX - rect.left - size / 2;
      const y = e.clientY - rect.top - size / 2;

      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;

      btn.appendChild(ripple);

      setTimeout(() => {
        if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
      }, 550);
    }, { passive: true });
  })();
  window.bootPortalApp = bootPortalApp;
  window.onDashboardChartTeamChange = onDashboardChartTeamChange;
  window.switchLoginModalTab = switchLoginModalTab;
  window.toggleThemeCircular = toggleThemeCircular;
  window.filterDashboardStandings = filterDashboardStandings;
  window.filterStandings = filterStandings;
  window.filterRounds = filterRounds;
  window.filterRosterTab = filterRosterTab;
  window.filterNotifView = filterNotifView;
  window.selectNominal = selectNominal;
  window.submitDonationPage = submitDonationPage;
  window.openDonateModal = openDonateCoffeeModal;
  window.openDonateCoffeeModal = openDonateCoffeeModal;
  function logInitialWebAccess() {
    try {
      const sid = getClientTabSessionId();
      if (!sessionStorage.getItem('vinnart_web_access_logged')) {
        sessionStorage.setItem('vinnart_web_access_logged', '1');
        sendClientActivityLog('WEB_ACCESS', {
          mode: 'pengunjung',
          sessionId: sid,
          deviceHint: getClientDeviceHint()
        });
      }
    } catch (e) {}
  }
  function sendWebAccessDurationBeacon() {
    try {
      const sid = sessionStorage.getItem('vinnart_tab_session_id');
      const startMs = Number(sessionStorage.getItem('vinnart_tab_start_ms') || 0);
      if (!sid || !startMs) return;
      const durationSec = Math.max(1, Math.round((Date.now() - startMs) / 1000));
      const payload = JSON.stringify({
        method: 'recordClientLog',
        args: ['WEB_ACCESS_END', { sessionId: sid, durationSec, deviceHint: getClientDeviceHint() }]
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/rpc', new Blob([payload], { type: 'application/json' }));
      }
    } catch (e) {}
  }
  window.addEventListener('pagehide', sendWebAccessDurationBeacon);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') sendWebAccessDurationBeacon();
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      bootPortalApp();
      logInitialWebAccess();
    });
  } else {
    bootPortalApp();
    logInitialWebAccess();
  }
