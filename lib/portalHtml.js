// Design System 2.0 Portal Markup (1:1 Reference Design 2.0 + Full Live App Contracts)
export const PORTAL_BODY_HTML = `
  <!-- Ambient FX & Mouse Spotlight (Reference Design 2.0) -->
  <div id="ambient-fx" class="fixed inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden="true">
    <div class="ambient-orbit"></div>
  </div>
  <div id="mouse-spotlight" class="fixed inset-0 z-0 pointer-events-none" aria-hidden="true"></div>
  <div id="appWallpaperContainer" class="hidden" aria-hidden="true"><div id="wallpaperLogoWrap"><img id="wallpaperLogoImg" src="/logo.png" alt="" /></div></div>

  <!-- Top Redirect & Page Loading Progress Indicator -->
  <div id="pageRedirectProgress" class="page-redirect-progress"></div>

  <div class="min-h-screen flex flex-col lg:flex-row relative z-10">

    <!-- Mobile Sidebar Backdrop -->
    <div id="sidebar-backdrop" class="fixed inset-0 bg-dark-surface-dim/80 z-30 lg:hidden hidden" onclick="toggleSidebarMenu(false)"></div>

    <!-- Persistent Left Sidebar -->
    <aside id="sidebarElement" class="sidebar fixed lg:sticky lg:top-0 inset-y-0 left-0 z-40 w-60 shrink-0 h-screen overflow-y-auto bg-dark-surface-container-lowest border-r border-dark-outline-variant flex flex-col justify-between p-4 -translate-x-full lg:translate-x-0 transition-transform duration-surface-enter ease-surface-enter">
      <div class="flex flex-col gap-6">
        <!-- Brand Header -->
        <div class="flex items-center justify-between px-2 pt-1">
          <div class="flex items-center gap-2.5 min-w-0">
            <img src="/logo.png" alt="Logo VinnArt Turnamen PUBG" class="w-9 h-9 object-contain shrink-0" />
            <div class="flex flex-col min-w-0">
              <span class="font-headline text-label-lg text-dark-on-surface tracking-tight leading-tight whitespace-nowrap">Dashboard PUBG</span>
              <span class="font-label text-label-sm text-dark-on-surface-variant tracking-wide leading-tight">by VINNART</span>
            </div>
          </div>
          <button type="button" class="lg:hidden text-dark-on-surface-variant hover:text-dark-on-surface p-1 rounded" aria-label="Tutup menu" onclick="toggleSidebarMenu(false)">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
          </button>
        </div>

        <!-- Navigation Groups -->
        <nav aria-label="Navigasi Utama" class="flex flex-col gap-5">
          <!-- Main Menu -->
          <div class="flex flex-col gap-1">
            <div class="px-2.5 pb-1 flex items-center gap-1 text-dark-on-surface-variant">
              <span class="font-label text-label-md">Menu Utama</span>
              <span class="material-symbols-outlined text-[14px]" aria-hidden="true">expand_more</span>
            </div>

            <button type="button" id="nav-dashboard" onclick="redirectToPage('dashboard')" class="nav-item active">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">dashboard</span>
              <span>Dashboard</span>
            </button>

            <button type="button" id="nav-notifikasi" onclick="redirectToPage('notifikasi')" class="nav-item admin-only-nav justify-between">
              <span class="flex items-center gap-3">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">notifications</span>
                <span>Notifikasi</span>
              </span>
              <span id="sidebarNotifCount" class="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-info-container text-on-info-container font-mono text-mono-sm tabular-nums">0</span>
            </button>

            <button type="button" id="nav-calendar" onclick="redirectToPage('calendar')" class="nav-item">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">calendar_month</span>
              <span>Matrix Kalender</span>
            </button>

            <button type="button" id="nav-leaderboard" onclick="redirectToPage('leaderboard')" class="nav-item admin-only-nav">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">leaderboard</span>
              <span>Klasemen Tim</span>
            </button>

            <button type="button" id="nav-myteam" onclick="redirectToPage('myteam')" class="nav-item admin-only-nav">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">groups</span>
              <span>My Team</span>
            </button>

            <button type="button" id="nav-matches" onclick="redirectToPage('matches')" class="nav-item">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">history</span>
              <span>Riwayat Ronde</span>
            </button>

            <button type="button" id="nav-teams" onclick="redirectToPage('teams')" class="nav-item">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">badge</span>
              <span>Database &amp; Roster</span>
            </button>
          </div>

          <!-- General Menu -->
          <div class="flex flex-col gap-1">
            <div class="px-2.5 pb-1 flex items-center gap-1 text-dark-on-surface-variant">
              <span class="font-label text-label-md">Umum</span>
              <span class="material-symbols-outlined text-[14px]" aria-hidden="true">expand_more</span>
            </div>

            <button type="button" id="nav-admin" onclick="redirectToPage('admin')" class="nav-item admin-only-nav">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">settings</span>
              <span>Pengaturan Admin</span>
            </button>

            <button type="button" id="nav-contact" onclick="redirectToPage('contact')" class="nav-item">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">help_outline</span>
              <span>Contact Us</span>
            </button>

            <button type="button" id="nav-donate" onclick="redirectToPage('donate')" class="nav-item">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">local_cafe</span>
              <span>Donasi Kopi</span>
            </button>
          </div>
        </nav>
      </div>

      <!-- Sidebar Access Status & Switcher -->
      <div class="pt-4 border-t border-dark-outline-variant flex flex-col gap-2.5">
        <div class="flex items-center gap-2.5 px-2">
          <span id="topUserStatusDot" class="w-2 h-2 rounded-full bg-accent-violet shrink-0"></span>
          <div class="flex flex-col min-w-0">
            <span id="sidebarUserStatus" class="font-label text-label-md text-dark-on-surface truncate">Tamu (Guest)</span>
            <span id="sidebarRoleDetail" class="font-body text-label-sm text-dark-on-surface-variant truncate">Akses Baca Saja</span>
          </div>
        </div>
        <div id="sidebarViewerFooter" class="px-1">
          <button type="button" onclick="openWelcomeGate()" class="btn-sidebar-switch w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-md hover:bg-dark-surface-container-high transition duration-state-change">
            Masuk Admin
          </button>
        </div>
      </div>
    </aside>

    <!-- Main Workspace Area -->
    <div class="flex-1 min-w-0 flex flex-col main-content">

      <!-- Top Header Bar -->
      <header class="h-16 border-b border-dark-outline-variant px-4 sm:px-6 flex items-center justify-between gap-3 bg-dark-surface sticky top-0 z-20">
        <div class="flex items-center gap-3 min-w-0">
          <button type="button" class="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface" aria-label="Buka menu navigasi" onclick="toggleSidebarMenu(true)">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">menu</span>
          </button>
          <span class="material-symbols-outlined text-[20px] text-dark-on-surface-variant hidden sm:inline-block" aria-hidden="true">grid_view</span>
          <h1 id="breadcrumbCurrentPage" class="font-headline text-title-lg text-dark-on-surface shrink-0">Dashboard</h1>

          <!-- Global Period Filter -->
          <div id="globalFilterControl" class="relative hidden md:flex items-center ml-2 pl-3 border-l border-dark-outline-variant shrink-0">
            <button type="button" id="btnGlobalMatchFilter" onclick="toggleGlobalFilterPopover(event)" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-md hover:bg-dark-surface-container-high transition duration-state-change whitespace-nowrap">
              <span class="material-symbols-outlined text-[16px] text-dark-primary shrink-0" aria-hidden="true">date_range</span>
              <span id="globalFilterLabel" class="whitespace-nowrap">Seluruh Match</span>
              <span class="material-symbols-outlined text-[14px] text-dark-on-surface-variant shrink-0" aria-hidden="true">expand_more</span>
            </button>
            <div id="globalFilterPopover" class="global-filter-popover">
              <div class="flex flex-col gap-3">
                <span class="font-label text-label-md text-dark-on-surface">Filter Periode Pertandingan</span>
                <div class="grid grid-cols-2 gap-1.5">
                  <button type="button" onclick="selectGlobalFilterMode('all'); applyGlobalMatchFilter();" class="px-2.5 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface font-label text-label-sm hover:border-dark-primary">Seluruh Match</button>
                  <button type="button" onclick="selectGlobalFilterMode('today'); applyGlobalMatchFilter();" class="px-2.5 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface font-label text-label-sm hover:border-dark-primary">Hari Ini</button>
                  <button type="button" onclick="selectGlobalFilterMode('month'); applyGlobalMatchFilter();" class="px-2.5 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface font-label text-label-sm hover:border-dark-primary">Bulan Ini</button>
                  <button type="button" onclick="selectGlobalFilterMode('year'); applyGlobalMatchFilter();" class="px-2.5 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface font-label text-label-sm hover:border-dark-primary">Tahun Ini</button>
                </div>
                <div id="gfInputDateWrap" class="flex flex-col gap-1">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">Pilih Tanggal</span>
                  <input type="date" id="gfDateInput" class="form-control" onchange="selectGlobalFilterMode('date'); applyGlobalMatchFilter();" />
                </div>
                <div id="gfInputMonthWrap" class="flex flex-col gap-1">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">Pilih Bulan</span>
                  <input type="month" id="gfMonthInput" class="form-control" onchange="selectGlobalFilterMode('month'); applyGlobalMatchFilter();" />
                </div>
                <div id="gfInputYearWrap" class="flex flex-col gap-1">
                  <span class="font-label text-label-sm text-dark-on-surface-variant">Pilih Tahun</span>
                  <input type="number" id="gfYearInput" min="2024" max="2035" placeholder="2026" class="form-control" onchange="selectGlobalFilterMode('year'); applyGlobalMatchFilter();" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <!-- Global Search -->
          <label class="relative hidden xl:flex items-center">
            <span class="material-symbols-outlined text-[16px] text-dark-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">search</span>
            <input type="search" id="global-search" oninput="filterDashboardStandings(this.value)" placeholder="Cari tim atau ronde..." class="w-44 pl-9 pr-10 py-1.5 rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-sm focus:border-dark-primary focus:ring-0" />
            <span class="absolute right-2 px-1.5 py-0.5 rounded-sm bg-dark-surface-container-high text-dark-on-surface-variant font-mono text-label-sm">⌘K</span>
          </label>

          <!-- Admin Action Buttons -->
          <button type="button" onclick="openModal('addMatchModal')" class="admin-only-btn inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-dark-surface-container text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:bg-dark-surface-container-high transition duration-state-change whitespace-nowrap shrink-0">
            <span>Tambah Match</span>
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
          </button>

          <button type="button" onclick="openAddPenaltyModal()" class="admin-only-btn hidden sm:inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-dark-surface-container text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:bg-dark-surface-container-high transition duration-state-change whitespace-nowrap shrink-0">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">gavel</span>
            <span>Pelanggaran</span>
          </button>

          <!-- Theme Toggle -->
          <button type="button" id="theme-toggle-btn" onclick="toggleThemeCircular(event)" class="w-9 h-9 rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-container-high inline-flex items-center justify-center transition duration-state-change shrink-0" aria-label="Ganti tema gelap atau terang" title="Ganti Tema">
            <span class="material-symbols-outlined text-[18px]" id="theme-toggle-icon" aria-hidden="true">light_mode</span>
          </button>
          <span id="themeToggleLabel" class="sr-only">Mode Gelap</span>

          <!-- Profile / Access Mode Pill -->
          <div id="topUserAccessPanel" class="flex items-center">
            <button type="button" id="topAccessBadge" onclick="isAdminSession() ? logoutAdmin() : openWelcomeGate()" class="access-pill guest" title="Klik untuk ganti mode akses">
              Mode Tamu
            </button>
          </div>
        </div>
      </header>

      <!-- Main Content Container -->
      <main class="flex-1 p-4 sm:p-6 flex flex-col gap-5 max-w-[1440px] w-full mx-auto">

        <!-- ================================================================
             VIEW 1: DASHBOARD
             ================================================================ -->
        <div id="view-dashboard" class="tab-view-container flex flex-col gap-5">

          <!-- Tournament Title & Running Text -->
          <section id="tournament-hero" aria-label="Judul Turnamen dan Informasi Berjalan" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant overflow-hidden flex flex-col transition duration-state-change">
            <div class="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div class="flex items-center gap-3.5 min-w-0">
                <img src="/logo.png" alt="Logo VinnArt Turnamen PUBG" class="w-11 h-11 object-contain shrink-0" />
                <div class="flex flex-col min-w-0">
                  <div class="flex items-center gap-2">
                    <h2 id="displayHeaderTitle" class="hero-tournament-title font-headline text-headline-lg text-dark-on-surface text-balance truncate">Rekap Turnamen PUBG Mobile</h2>
                    <button type="button" onclick="openModal('editHeaderModal')" class="admin-only-btn p-1 rounded text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-container-high" title="Edit Judul Turnamen">
                      <span class="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
                    </button>
                  </div>
                  <p id="displayHeaderSub" class="font-body text-body-sm text-dark-on-surface-variant text-pretty">VINNART x JBR Squad · Monitoring Klasemen &amp; WWCD Real-Time</p>
                </div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="px-2.5 py-1 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">LIVE MONITORING</span>
              </div>
            </div>

            <!-- Running Text Ticker -->
            <div class="border-t border-dark-outline-variant bg-dark-surface-container-low px-4 py-2 flex items-center gap-3 overflow-hidden">
              <span class="px-2 py-0.5 rounded-sm bg-tag-purple-container text-on-tag-purple-container font-label text-label-sm shrink-0">INFO</span>
              <div class="flex-1 overflow-hidden">
                <div class="ticker-track flex items-center gap-10 whitespace-nowrap w-max">
                  <span class="font-body text-body-sm text-dark-on-surface">Selamat datang di Portal Rekap Turnamen PUBG Mobile (VINNART x JBR Squad) • Klasemen tim, riwayat ronde (WWCD), matrix kalender, dan roster resmi diperbarui secara real-time</span>
                  <span class="font-body text-body-sm text-dark-on-surface" aria-hidden="true">Selamat datang di Portal Rekap Turnamen PUBG Mobile (VINNART x JBR Squad) • Klasemen tim, riwayat ronde (WWCD), matrix kalender, dan roster resmi diperbarui secara real-time</span>
                </div>
              </div>
            </div>
          </section>

          <!-- Filter & Action Toolbar -->
          <section aria-label="Filter Periode dan Aksi" class="flex flex-wrap items-center justify-between gap-3">
            <div class="inline-flex items-center p-1 rounded bg-dark-surface-container-low border border-dark-outline-variant" role="tablist">
              <button type="button" onclick="selectGlobalFilterMode('all'); applyGlobalMatchFilter();" class="px-3 py-1.5 rounded-sm bg-dark-surface-container-high text-dark-on-surface font-label text-label-lg transition duration-state-change">Semua Ronde</button>
              <button type="button" onclick="selectGlobalFilterMode('month'); applyGlobalMatchFilter();" class="px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg transition duration-state-change">Bulan Ini</button>
              <button type="button" onclick="selectGlobalFilterMode('today'); applyGlobalMatchFilter();" class="px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg transition duration-state-change">Hari Ini</button>
            </div>

            <div class="flex items-center gap-2.5">
              <button type="button" onclick="openExportThemeModal('dashboard')" class="btn-ghost-arrow inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-dark-surface-container text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:bg-dark-surface-container-high">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>
                <span>Ekspor</span>
                <span class="arrow-nudge font-mono text-label-sm" aria-hidden="true">↗</span>
              </button>

              <button type="button" onclick="openReviseDashboardModal()" class="admin-only-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-cta-light text-on-cta-light font-label text-label-lg hover:opacity-90 active:scale-[0.98] transition duration-state-change">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">edit_note</span>
                <span>Revisi Hasil</span>
              </button>
            </div>
          </section>

          <!-- 4-Column KPI Stat Cards -->
          <section aria-label="Ringkasan Metrik Utama" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-3">
              <header class="flex items-center gap-2 text-dark-on-surface-variant">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">emoji_events</span>
                <h2 class="font-label text-label-lg text-dark-on-surface-variant">Pemuncak Klasemen</h2>
              </header>
              <div class="flex flex-col gap-1">
                <p id="statTopTeamName" class="font-headline text-headline-lg text-dark-on-surface truncate">-</p>
                <p id="statTopTeamScore" class="font-body text-body-sm text-on-success-container tabular-nums">0 Poin</p>
              </div>
            </article>

            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-3">
              <header class="flex items-center gap-2 text-dark-on-surface-variant">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">sports_esports</span>
                <h2 class="font-label text-label-lg text-dark-on-surface-variant">Ronde Selesai</h2>
              </header>
              <div class="flex flex-col gap-1">
                <p id="statTotalMatches" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</p>
                <p id="podiumMatchSummary" class="font-body text-body-sm text-dark-on-surface-variant tabular-nums">Menunggu data ronde</p>
              </div>
            </article>

            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-3">
              <header class="flex items-center gap-2 text-dark-on-surface-variant">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">military_tech</span>
                <h2 class="font-label text-label-lg text-dark-on-surface-variant">Total WWCD</h2>
              </header>
              <div class="flex flex-col gap-1">
                <p id="statTotalWWCD" class="font-headline text-headline-lg text-dark-primary tabular-nums">0</p>
                <p class="font-body text-body-sm text-dark-on-surface-variant">Winner Winner Chicken Dinner</p>
              </div>
            </article>

            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-3">
              <header class="flex items-center gap-2 text-dark-on-surface-variant">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">trending_up</span>
                <h2 class="font-label text-label-lg text-dark-on-surface-variant">Rata-rata Winrate</h2>
              </header>
              <div class="flex flex-col gap-1">
                <p id="statAvgWinrate" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0%</p>
                <p class="font-body text-body-sm text-dark-on-surface-variant">Rasio kemenangan tim resmi</p>
              </div>
            </article>
          </section>

          <!-- Team Points Trend Chart (Above Standings Table) -->
          <section id="dashboardTeamChartCard" aria-label="Grafik Tren Poin Tim" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="font-title text-title-lg text-dark-on-surface">Grafik Tren Poin Tim</h2>
                <p class="font-body text-body-sm text-dark-on-surface-variant">Pergerakan poin kumulatif maupun harian seluruh tim peserta.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <select id="dashboardChartTeamFilter" onchange="onDashboardChartTeamChange(this.value)" class="rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface font-label text-label-md py-1.5 pl-2.5 pr-7 focus:border-dark-primary focus:ring-0">
                  <option value="all">Semua Tim</option>
                </select>
                <div class="inline-flex items-center p-1 rounded bg-dark-surface-container-low border border-dark-outline-variant">
                  <button type="button" id="btnDashTrendCumulative" onclick="switchDashboardTrendMode('cumulative')" class="px-2.5 py-1 rounded-sm bg-dark-surface-container-high text-dark-on-surface font-label text-label-md">Kumulatif</button>
                  <button type="button" id="btnDashTrendDaily" onclick="switchDashboardTrendMode('daily')" class="px-2.5 py-1 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-md">Harian</button>
                </div>
              </div>
            </div>
            <div class="w-full h-64 rounded bg-dark-surface-container-low border border-dark-outline-variant p-3">
              <canvas id="dashboardTeamPointsChart"></canvas>
            </div>
            <div id="customDateRangeBox" class="hidden flex-wrap items-center gap-2 pt-2 border-t border-dark-outline-variant">
              <label class="inline-flex items-center gap-2 font-label text-label-sm text-dark-on-surface-variant">
                <input type="checkbox" id="cbCustomDateRange" onchange="toggleCustomDateInput()" class="rounded-sm bg-dark-surface-container-low border-dark-outline-variant text-accent-violet" />
                <span>Rentang Tanggal Kustom</span>
              </label>
              <input type="date" id="dateRangeStart" class="form-control !w-auto" />
              <span class="text-dark-on-surface-variant">-</span>
              <input type="date" id="dateRangeEnd" class="form-control !w-auto" />
            </div>
          </section>

          <!-- Bottom Data Table Card: Klasemen & Daftar Tim -->
          <section aria-label="Klasemen dan Daftar Tim Aktif" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="font-title text-title-lg text-dark-on-surface">Klasemen &amp; Daftar Tim Resmi</h2>
              <div class="flex flex-wrap items-center gap-2">
                <label class="relative flex items-center">
                  <span class="material-symbols-outlined text-[16px] text-dark-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">search</span>
                  <input type="search" id="team-search" oninput="filterDashboardStandings(this.value)" placeholder="Cari nama tim..." class="w-56 pl-9 pr-11 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-sm focus:border-dark-primary focus:ring-0" />
                  <span class="absolute right-2.5 px-1.5 py-0.5 rounded-sm bg-dark-surface-container-high text-dark-on-surface-variant font-mono text-label-sm">⌘K</span>
                </label>
              </div>
            </div>

            <div class="w-full overflow-x-auto rounded border border-dark-outline-variant">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-dark-outline-variant bg-dark-surface-container-low text-dark-on-surface-variant">
                    <th scope="col" class="py-3 px-4 font-label text-label-md">Nama Team</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Peringkat</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Line Chart</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Total WWCD</th>
                    <th scope="col" id="colHeaderGrowth" class="py-3 px-4 text-center font-label text-label-md">Perolehan Point Hari Ini</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Total Point</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Tanggal Ronde Terakhir</th>
                  </tr>
                </thead>
                <tbody id="dashboardTableBody" class="divide-y divide-dark-outline-variant">
                  <tr><td colspan="7" class="py-8 text-center text-dark-on-surface-variant">Memuat data klasemen...</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <!-- ================================================================
             VIEW 1B: NOTIFIKASI (1:1 REFERENCE NOTIFIKASI DESIGN)
             ================================================================ -->
        <div id="view-notifikasi" class="tab-view-container hidden flex-col gap-5">
          <section class="flex flex-wrap items-center justify-between gap-3">
            <div class="inline-flex items-center p-1 rounded bg-dark-surface-container-low border border-dark-outline-variant" role="tablist">
              <button type="button" onclick="filterNotifView('ALL', this)" class="notif-view-tab px-3 py-1.5 rounded-sm bg-dark-surface-container-high text-dark-on-surface font-label text-label-lg">Semua</button>
              <button type="button" onclick="filterNotifView('CHANGE', this)" class="notif-view-tab px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg">Perubahan</button>
              <button type="button" onclick="filterNotifView('DONATION', this)" class="notif-view-tab px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg">Donasi</button>
              <button type="button" onclick="filterNotifView('ACCESS', this)" class="notif-view-tab px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg">Akses</button>
            </div>
            <button type="button" onclick="markAdminNotifsRead()" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-lg hover:bg-dark-surface-container-high">
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">done_all</span>
              <span>Tandai Semua Dibaca</span>
            </button>
          </section>

          <section class="rounded-lg bg-dark-surface-container border border-dark-outline-variant overflow-hidden">
            <div class="w-full overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-dark-outline-variant bg-dark-surface-container-low text-dark-on-surface-variant">
                    <th class="py-2 px-3 font-label text-label-md">Waktu</th>
                    <th class="py-2 px-3 font-label text-label-md">Kategori</th>
                    <th class="py-2 px-3 font-label text-label-md">Aktor / Perangkat</th>
                    <th class="py-2 px-3 font-label text-label-md">Aktivitas</th>
                    <th class="py-2 px-3 font-label text-label-md">IP / Durasi</th>
                  </tr>
                </thead>
                <tbody id="notifikasiFeedList" class="divide-y divide-dark-outline-variant">
                  <tr><td colspan="5" class="py-6 text-center text-dark-on-surface-variant font-body text-body-sm">Memuat log notifikasi...</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <!-- ================================================================
             VIEW 2: MATRIX KALENDER
             ================================================================ -->
        <div id="view-calendar" class="tab-view-container hidden flex-col gap-5">
          <!-- Summary KPI Row -->
          <section aria-label="Ringkasan Jadwal" class="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Rekap Matrix Bulanan</span>
              <p id="kpiCalTeams" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">-</p>
              <p class="font-body text-body-sm text-on-success-container">Tim resmi aktif terpantau</p>
            </article>
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Total Ronde Terdata</span>
              <p id="kpiCalMatches" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">-</p>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Akumulasi seluruh sesi</p>
            </article>
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Periode Aktif</span>
              <p id="kpiCalPeriod" class="font-headline text-headline-lg text-dark-primary tabular-nums">-</p>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Sinkron dengan Google Sheets</p>
            </article>
          </section>
          <section class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col gap-4">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div class="flex flex-col gap-1">
                <h2 class="font-title text-title-lg text-dark-on-surface">Matrix Rekap Poin Harian Kalender</h2>
                <p class="font-body text-body-sm text-dark-on-surface-variant">Tabel rekapitulasi poin seluruh tim per tanggal harian dalam satu bulan penuh (Hari Minggu ditandai warna merah).</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" id="btnCalModeSync" onclick="setCalendarMonthMode('sync')" class="px-3 py-1.5 rounded bg-dark-surface-container-high border border-dark-primary text-dark-on-surface font-label text-label-md">Ikut Dashboard Utama</button>
                <button type="button" id="btnCalModeCustom" onclick="setCalendarMonthMode('custom')" class="px-3 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-md">Custom Bulan</button>
                <div id="calCustomControlsWrap" class="hidden items-center gap-2">
                  <input type="month" id="calendarCustomMonthInput" onchange="onCalendarCustomMonthPick(this.value)" class="form-control !w-auto" />
                </div>
                <span id="calendarCurrentMonthLabel" class="px-3 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface font-label text-label-md">-</span>
              </div>
            </div>

            <!-- Legend -->
            <div class="flex flex-wrap items-center gap-4 pt-1 pb-2 border-b border-dark-outline-variant">
              <span class="font-label text-label-md text-dark-on-surface-variant">Keterangan Poin:</span>
              <span class="inline-flex items-center gap-1.5 font-label text-label-sm text-dark-on-surface-variant">
                <span class="inline-flex items-center justify-center min-w-[24px] h-5 px-1 rounded-sm bg-success-container text-on-success-container font-mono text-mono-sm">5+</span>
                Tertinggi
              </span>
              <span class="inline-flex items-center gap-1.5 font-label text-label-sm text-dark-on-surface-variant">
                <span class="inline-flex items-center justify-center min-w-[28px] h-5 px-1.5 rounded-sm bg-dark-tertiary-container/25 text-dark-tertiary font-mono text-mono-sm">2-4</span>
                Tengah
              </span>
              <span class="inline-flex items-center gap-1.5 font-label text-label-sm text-dark-on-surface-variant">
                <span class="inline-flex items-center justify-center min-w-[28px] h-5 px-1.5 rounded-sm bg-danger-container text-on-danger-container font-mono text-mono-sm">0-1</span>
                Terdikit
              </span>
              <span class="inline-flex items-center gap-1.5 font-label text-label-sm text-danger">
                <span class="inline-flex items-center justify-center w-5 h-5 rounded-sm bg-danger-container text-on-danger-container font-mono text-mono-sm">M</span>
                Hari Minggu
              </span>
            </div>

            <div class="w-full overflow-x-auto rounded border border-dark-outline-variant">
              <table class="w-full text-left border-collapse">
                <thead id="calendarMatrixThead"></thead>
                <tbody id="calendarMatrixTbody" class="divide-y divide-dark-outline-variant"></tbody>
              </table>
            </div>
          </section>
        </div>

        <!-- ================================================================
             VIEW 3: KLASEMEN TIM
             ================================================================ -->
        <div id="view-leaderboard" class="tab-view-container hidden flex-col gap-5">
          <section class="flex flex-wrap items-center justify-end gap-2.5">
            <button type="button" onclick="openExportThemeModal('leaderboard')" class="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-dark-surface-container text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:bg-dark-surface-container-high transition duration-state-change">
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>
              <span>Ekspor Klasemen</span>
            </button>
            <button type="button" onclick="openReviseDashboardModal()" class="admin-only-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-cta-light text-on-cta-light font-label text-label-lg hover:opacity-90">
              <span>Revisi Juara</span>
            </button>
          </section>

          <!-- Top 3 Podium Cards (1:1 Klasemen Reference + PMGC / PMPL SEA / PMPL ID Trophy Silhouettes) -->
          <section aria-label="Peringkat 3 Besar" class="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            <!-- #1 PMGC Trophy Silhouette -->
            <article class="relative overflow-hidden h-full rounded-lg bg-dark-surface-container border border-dark-primary p-5 flex flex-col justify-between gap-4">
              <svg viewBox="0 0 120 140" class="podium-trophy-svg pointer-events-none select-none absolute right-2 bottom-1 w-24 h-28 text-dark-primary opacity-[0.11]" fill="currentColor" aria-hidden="true">
                <path d="M60 12 L72 28 L92 22 L84 62 L68 82 L68 106 L86 114 L92 126 L28 126 L34 114 L52 106 L52 82 L36 62 L28 22 L48 28 Z M22 24 L10 34 L20 68 L34 74 L30 58 L20 40 Z M98 24 L110 34 L100 68 L86 74 L90 58 L100 40 Z"/>
              </svg>
              <header class="relative z-10 flex items-center justify-between">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-tag-purple-container text-on-tag-purple-container font-mono text-mono-sm">#1 PERINGKAT</span>
                <span id="podiumRank1Wwcd" class="inline-flex items-center px-2.5 py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">0x WWCD</span>
              </header>
              <div class="relative z-10 flex items-center gap-3">
                <div id="podiumRank1Avatar" class="w-10 h-10 rounded-full bg-info-container text-on-info-container flex items-center justify-center font-label text-label-lg shrink-0">-</div>
                <div>
                  <h2 id="podiumRank1Name" class="font-headline text-title-lg text-dark-on-surface">-</h2>
                  <p id="podiumRank1Stats" class="font-body text-body-sm text-dark-on-surface-variant">0 Ronde</p>
                </div>
              </div>
              <div class="relative z-10 grid grid-cols-3 gap-2 pt-2 border-t border-dark-outline-variant">
                <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Match</span><span id="podiumRank1Match" class="font-title text-title-md text-dark-on-surface tabular-nums">0</span></div>
                <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Winrate</span><span id="podiumRank1Wr" class="font-title text-title-md text-dark-on-surface tabular-nums">0%</span></div>
                <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Total</span><span id="podiumRank1Total" class="font-headline text-title-lg text-dark-primary tabular-nums">0</span></div>
              </div>
            </article>

            <!-- #2 PMPL SEA Trophy Silhouette -->
            <article class="relative overflow-hidden h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-4">
              <svg viewBox="0 0 120 140" class="podium-trophy-svg pointer-events-none select-none absolute right-2 bottom-1 w-24 h-28 text-dark-on-surface-variant opacity-[0.10]" fill="currentColor" aria-hidden="true">
                <path d="M60 16 L88 30 L80 76 L60 94 L40 76 L32 30 Z M28 32 L14 42 L22 72 L36 78 Z M92 32 L106 42 L98 72 L84 78 Z M52 94 L68 94 L72 112 L86 120 L86 128 L34 128 L34 120 L48 112 Z"/>
              </svg>
              <header class="relative z-10 flex items-center justify-between">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-dark-surface-container-high text-dark-on-surface font-mono text-mono-sm">#2 PERINGKAT</span>
                <span id="podiumRank2Wwcd" class="inline-flex items-center px-2.5 py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">0x WWCD</span>
              </header>
              <div class="relative z-10 flex items-center gap-3">
                <div id="podiumRank2Avatar" class="w-10 h-10 rounded-full bg-tag-purple-container text-on-tag-purple-container flex items-center justify-center font-label text-label-lg shrink-0">-</div>
                <div>
                  <h2 id="podiumRank2Name" class="font-headline text-title-lg text-dark-on-surface">-</h2>
                  <p id="podiumRank2Stats" class="font-body text-body-sm text-dark-on-surface-variant">0 Ronde</p>
                </div>
              </div>
              <div class="relative z-10 grid grid-cols-3 gap-2 pt-2 border-t border-dark-outline-variant">
                <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Match</span><span id="podiumRank2Match" class="font-title text-title-md text-dark-on-surface tabular-nums">0</span></div>
                <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Winrate</span><span id="podiumRank2Wr" class="font-title text-title-md text-dark-on-surface tabular-nums">0%</span></div>
                <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Total</span><span id="podiumRank2Total" class="font-headline text-title-lg text-dark-on-surface tabular-nums">0</span></div>
              </div>
            </article>

            <!-- #3 PMPL Indonesia Trophy Silhouette -->
            <article class="relative overflow-hidden h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-4">
              <svg viewBox="0 0 120 140" class="podium-trophy-svg pointer-events-none select-none absolute right-2 bottom-1 w-24 h-28 text-dark-tertiary opacity-[0.10]" fill="currentColor" aria-hidden="true">
                <path d="M38 20 L60 36 L82 20 L74 84 L60 100 L46 84 Z M50 100 L70 100 L74 114 L88 122 L88 130 L32 130 L32 122 L46 114 Z"/>
              </svg>
              <header class="relative z-10 flex items-center justify-between">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-dark-surface-container-high text-dark-on-surface font-mono text-mono-sm">#3 PERINGKAT</span>
                <span id="podiumRank3Wwcd" class="inline-flex items-center px-2.5 py-0.5 rounded-sm bg-success-container text-on-success-container font-label text-label-sm">0x WWCD</span>
              </header>
              <div class="relative z-10 flex items-center gap-3">
                <div id="podiumRank3Avatar" class="w-10 h-10 rounded-full bg-success-container text-on-success-container flex items-center justify-center font-label text-label-lg shrink-0">-</div>
                <div>
                  <h2 id="podiumRank3Name" class="font-headline text-title-lg text-dark-on-surface">-</h2>
                  <p id="podiumRank3Stats" class="font-body text-body-sm text-dark-on-surface-variant">0 Ronde</p>
                </div>
              </div>
              <div class="relative z-10 grid grid-cols-3 gap-2 pt-2 border-t border-dark-outline-variant">
                <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Match</span><span id="podiumRank3Match" class="font-title text-title-md text-dark-on-surface tabular-nums">0</span></div>
                <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Winrate</span><span id="podiumRank3Wr" class="font-title text-title-md text-dark-on-surface tabular-nums">0%</span></div>
                <div><span class="font-label text-label-sm text-dark-on-surface-variant block">Total</span><span id="podiumRank3Total" class="font-headline text-title-lg text-dark-on-surface tabular-nums">0</span></div>
              </div>
            </article>
          </section>

          <section class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="font-title text-title-lg text-dark-on-surface">Papan Klasemen Resmi</h2>
              <label class="relative flex items-center">
                <span class="material-symbols-outlined text-[16px] text-dark-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">search</span>
                <input type="search" id="standings-search" oninput="filterStandings(this.value)" placeholder="Cari tim..." class="w-56 pl-9 pr-4 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-sm focus:border-dark-primary focus:ring-0" />
              </label>
            </div>
            <div class="w-full overflow-x-auto rounded border border-dark-outline-variant">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-dark-outline-variant bg-dark-surface-container-low text-dark-on-surface-variant">
                    <th scope="col" class="py-3 px-4 font-label text-label-md">Rank</th>
                    <th scope="col" class="py-3 px-4 font-label text-label-md">Nama Tim</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Match</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">WWCD</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">#2</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">#3</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Penalti</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Total Poin</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Winrate</th>
                    <th scope="col" id="colHeaderGrowth2" class="py-3 px-4 text-center font-label text-label-md">+Poin Hari Ini</th>
                  </tr>
                </thead>
                <tbody id="fullLeaderboardTableBody" class="divide-y divide-dark-outline-variant"></tbody>
              </table>
            </div>
          </section>
        </div>

        <!-- ================================================================
             VIEW 4: MY TEAM
             ================================================================ -->
        <div id="view-myteam" class="tab-view-container hidden flex-col gap-5">
          <section class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-2.5">
              <select id="myTeamActiveSelect" onchange="onSwitchMyTeamDropdown(this.value)" class="rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-md py-2 pl-3 pr-8 focus:border-dark-primary focus:ring-0"></select>
              <button type="button" id="btnMyTeamModeSync" onclick="setMyTeamDateMode('sync')" class="px-3 py-1.5 rounded bg-dark-surface-container-high border border-dark-primary text-dark-on-surface font-label text-label-md">Ikut Dashboard</button>
              <button type="button" id="btnMyTeamModeRange" onclick="setMyTeamDateMode('range')" class="px-3 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface-variant font-label text-label-md">Rentang Tanggal</button>
              <div id="myTeamCustomRangeInputs" class="hidden items-center gap-2">
                <input type="date" id="myTeamRangeStart" class="form-control !w-auto" />
                <input type="date" id="myTeamRangeEnd" class="form-control !w-auto" />
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="openModal('selectMyTeamModal')" class="admin-only-btn inline-flex items-center gap-1.5 px-3 py-2 rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-md hover:bg-dark-surface-container-high">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">tune</span>
                <span>Pilih Tim Utama</span>
              </button>
              <button type="button" onclick="openRevisePlayerStatModal()" class="admin-only-btn inline-flex items-center gap-1.5 px-3 py-2 rounded bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface font-label text-label-md hover:bg-dark-surface-container-high">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
                <span>Revisi Statistik</span>
              </button>
              <button type="button" onclick="openAddPlayerStatModal()" class="admin-only-btn inline-flex items-center gap-1.5 px-4 py-2 rounded bg-cta-light text-on-cta-light font-label text-label-lg hover:opacity-90">
                <span>Input Statistik Pemain</span>
              </button>
            </div>
          </section>

          <!-- Player Selector Chips -->
          <div id="playerChipsContainer" class="flex flex-wrap items-center gap-2"></div>

          <!-- Team / Player KPI Summary -->
          <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Total Match Pemain</span>
              <p id="statPlayerMatches" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</p>
              <p id="statPlayerNameSub" class="font-body text-body-sm text-dark-on-surface-variant">-</p>
            </article>
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Total Eliminasi (Kill)</span>
              <p id="statPlayerKills" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</p>
              <p class="font-body text-body-sm text-on-success-container">Akumulasi Ronde</p>
            </article>
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Total Assist</span>
              <p id="statPlayerAssists" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</p>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Kontribusi Tim</p>
            </article>
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Total Damage</span>
              <p id="statPlayerDamage" class="font-headline text-headline-lg text-dark-primary tabular-nums">0</p>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Total Damage Output</p>
            </article>
          </section>

          <!-- 4-Player Roster Cards (1:1 My Team Reference) -->
          <section id="myTeamPlayerCards" aria-label="Susunan Pemain Aktif" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"></section>

          <!-- Player Performance Line Chart -->
          <section class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="chartBoxTitle" class="font-title text-title-lg text-dark-on-surface">Grafik Performa Pemain</h2>
                <p id="playerChartFocusHint" class="font-body text-body-sm text-dark-on-surface-variant">Pantau tren Kill, Assist, dan Damage per ronde.</p>
              </div>
              <div id="playerChartInsightsBar" class="flex flex-wrap items-center gap-2">
                <div id="playerChartInsightChips" class="flex flex-wrap items-center gap-2"></div>
              </div>
            </div>
            <div class="w-full h-64 rounded bg-dark-surface-container-low border border-dark-outline-variant p-3">
              <canvas id="playerPerformanceChart"></canvas>
            </div>
          </section>

          <!-- Perbandingan Performa Pemain -->
          <section class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col gap-3">
            <h2 id="comparisonTableTitle" class="font-title text-title-lg text-dark-on-surface">Perbandingan Performa Pemain</h2>
            <div class="w-full overflow-x-auto rounded border border-dark-outline-variant">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-dark-outline-variant bg-dark-surface-container-low text-dark-on-surface-variant">
                    <th class="py-2.5 px-3 text-center font-label text-label-md">#</th>
                    <th class="py-2.5 px-3 font-label text-label-md">Pemain</th>
                    <th class="py-2.5 px-3 text-center font-label text-label-md">Status</th>
                    <th class="py-2.5 px-3 text-center font-label text-label-md">Match</th>
                    <th class="py-2.5 px-3 text-center font-label text-label-md">Kill</th>
                    <th class="py-2.5 px-3 text-center font-label text-label-md">Avg K</th>
                    <th class="py-2.5 px-3 text-center font-label text-label-md">Assist</th>
                    <th class="py-2.5 px-3 text-center font-label text-label-md">Avg A</th>
                    <th class="py-2.5 px-3 text-center font-label text-label-md">Damage</th>
                    <th class="py-2.5 px-3 text-center font-label text-label-md">Avg D</th>
                    <th class="py-2.5 px-3 text-center font-label text-label-md">Kontribusi</th>
                  </tr>
                </thead>
                <tbody id="playerComparisonTableBody" class="divide-y divide-dark-outline-variant"></tbody>
              </table>
            </div>
          </section>

          <!-- Player Match Breakdown Table -->
          <section class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col gap-4">
            <h2 id="playerLogTableTitle" class="font-title text-title-lg text-dark-on-surface">Catatan Statistik Per Ronde</h2>
            <div class="w-full overflow-x-auto rounded border border-dark-outline-variant">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-dark-outline-variant bg-dark-surface-container-low text-dark-on-surface-variant">
                    <th class="py-3 px-4 font-label text-label-md">Ronde</th>
                    <th class="py-3 px-4 font-label text-label-md">Tanggal</th>
                    <th class="py-3 px-4 font-label text-label-md">Pemain</th>
                    <th class="py-3 px-4 text-center font-label text-label-md">Kill</th>
                    <th class="py-3 px-4 text-center font-label text-label-md">Assist</th>
                    <th class="py-3 px-4 text-center font-label text-label-md">Damage</th>
                    <th class="py-3 px-4 text-center font-label text-label-md">Efisiensi</th>
                    <th class="py-3 px-4 text-center font-label text-label-md">Aksi</th>
                  </tr>
                </thead>
                <tbody id="playerMatchLogTableBody" class="divide-y divide-dark-outline-variant"></tbody>
              </table>
            </div>
          </section>
        </div>

        <!-- ================================================================
             VIEW 5: RIWAYAT RONDE
             ================================================================ -->
        <div id="view-matches" class="tab-view-container hidden flex-col gap-5">
          <section class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="font-title text-title-lg text-dark-on-surface">Riwayat Ronde Pertandingan</h2>
            <div class="flex items-center gap-2.5">
              <button type="button" onclick="openExportThemeModal('matches')" class="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-dark-surface-container text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:bg-dark-surface-container-high transition duration-state-change">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>
                <span>Ekspor Log</span>
              </button>
              <button type="button" onclick="openReviseDashboardModal()" class="admin-only-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-cta-light text-on-cta-light font-label text-label-lg hover:opacity-90">
                <span>Revisi Hasil</span>
              </button>
            </div>
          </section>

          <!-- Summary KPI Row -->
          <section aria-label="Statistik Riwayat Ronde" class="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Ronde Tercatat</span>
              <p id="kpiMatchesTotal" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</p>
              <p class="font-body text-body-sm text-on-success-container">100% hasil terverifikasi</p>
            </article>
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Peraih WWCD Terbanyak</span>
              <p id="kpiMatchesTopWwcd" class="font-headline text-headline-lg text-dark-primary truncate">-</p>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Berdasarkan periode aktif</p>
            </article>
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Tim Berpartisipasi</span>
              <p id="kpiMatchesTeams" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</p>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Tim resmi aktif</p>
            </article>
          </section>

          <section class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="font-title text-title-lg text-dark-on-surface">Log Pertandingan Selesai</h2>
              <label class="relative flex items-center">
                <span class="material-symbols-outlined text-[16px] text-dark-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">search</span>
                <input type="search" id="round-search" oninput="filterRounds(this.value)" placeholder="Cari tim pemenang atau ronde..." class="w-60 pl-9 pr-4 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-sm focus:border-dark-primary focus:ring-0" />
              </label>
            </div>
            <div class="w-full overflow-x-auto rounded border border-dark-outline-variant">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-dark-outline-variant bg-dark-surface-container-low text-dark-on-surface-variant">
                    <th scope="col" class="py-3 px-4 font-label text-label-md">Ronde</th>
                    <th scope="col" class="py-3 px-4 font-label text-label-md">Tanggal</th>
                    <th scope="col" class="py-3 px-4 font-label text-label-md">Juara #1 (WWCD)</th>
                    <th scope="col" class="py-3 px-4 font-label text-label-md">Juara #2</th>
                    <th scope="col" class="py-3 px-4 font-label text-label-md">Juara #3</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Tim Ikut</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">Verifikasi</th>
                  </tr>
                </thead>
                <tbody id="matchesHistoryTableBody" class="divide-y divide-dark-outline-variant">
                  <tr><td colspan="7" class="py-8 text-center text-dark-on-surface-variant">Memuat riwayat ronde...</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <!-- ================================================================
             VIEW 6: DATABASE & ROSTER
             ================================================================ -->
        <div id="view-teams" class="tab-view-container hidden flex-col gap-5">
          <section class="flex flex-wrap items-center justify-between gap-3">
            <div class="inline-flex items-center p-1 rounded bg-dark-surface-container-low border border-dark-outline-variant" role="tablist">
              <button type="button" role="tab" onclick="filterRosterTab('all', this)" class="roster-filter-tab px-3 py-1.5 rounded-sm bg-dark-surface-container-high text-dark-on-surface font-label text-label-lg">Semua Tim</button>
              <button type="button" role="tab" onclick="filterRosterTab('cadangan', this)" class="roster-filter-tab px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg">Ada Cadangan</button>
              <button type="button" role="tab" onclick="filterRosterTab('wwcd', this)" class="roster-filter-tab px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg">Peraih WWCD</button>
            </div>
            <div class="flex flex-wrap items-center gap-2.5">
              <button type="button" onclick="openBackupTeamModal()" class="admin-only-btn inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-dark-surface-container text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:bg-dark-surface-container-high transition duration-state-change">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">swap_horiz</span>
                <span>Edit Backup Team</span>
              </button>
              <button type="button" onclick="openModal('addTeamModal')" class="admin-only-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-cta-light text-on-cta-light font-label text-label-lg hover:opacity-90">
                <span>Daftarkan Tim Baru</span>
              </button>
              <button type="button" onclick="openExportThemeModal('teams')" class="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-dark-surface-container text-dark-on-surface border border-dark-outline-variant font-label text-label-lg hover:bg-dark-surface-container-high transition duration-state-change">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>
                <span>Ekspor PNG</span>
              </button>
            </div>
          </section>

          <!-- Summary KPI Row -->
          <section aria-label="Ringkasan Database Roster" class="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Total Tim Peserta</span>
              <p id="kpiRosterTeams" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</p>
              <p class="font-body text-body-sm text-on-success-container">Seluruh tim resmi aktif</p>
            </article>
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Pemain Inti Terdaftar</span>
              <p id="kpiRosterCore" class="font-headline text-headline-lg text-dark-on-surface tabular-nums">0</p>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Lineup utama tervalidasi</p>
            </article>
            <article class="h-full rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col justify-between gap-2">
              <span class="font-label text-label-lg text-dark-on-surface-variant">Pemain Cadangan</span>
              <p id="kpiRosterSubs" class="font-headline text-headline-lg text-dark-primary tabular-nums">0</p>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Pemain cadangan terdaftar</p>
            </article>
          </section>

          <section class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-col gap-0.5">
                <h2 class="font-title text-title-lg text-dark-on-surface">Database &amp; Roster Tim</h2>
                <p class="font-body text-body-sm text-dark-on-surface-variant">Daftar lengkap seluruh tim peserta, susunan 4 pemain inti, dan pemain cadangan.</p>
              </div>
              <label class="relative flex items-center">
                <span class="material-symbols-outlined text-[16px] text-dark-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">search</span>
                <input type="search" id="roster-search" oninput="filterTeamsRoster(this.value)" placeholder="Cari tim atau pemain..." class="w-64 pl-9 pr-4 py-1.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-sm focus:border-dark-primary focus:ring-0" />
              </label>
            </div>

            <div class="w-full overflow-x-auto rounded border border-dark-outline-variant">
              <table id="teamsTable" class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-dark-outline-variant bg-dark-surface-container-low text-dark-on-surface-variant">
                    <th scope="col" class="py-3 px-3 text-center font-label text-label-md">#</th>
                    <th scope="col" class="py-3 px-4 font-label text-label-md">NAMA TIM</th>
                    <th scope="col" class="py-3 px-4 font-label text-label-md">PEMAIN INTI (4 ROSTER)</th>
                    <th scope="col" class="py-3 px-4 font-label text-label-md">PEMAIN CADANGAN</th>
                    <th scope="col" class="py-3 px-3 text-center font-label text-label-md">MATCH</th>
                    <th scope="col" class="py-3 px-3 text-center font-label text-label-md">WWCD</th>
                    <th scope="col" class="py-3 px-4 text-center font-label text-label-md">AKSI</th>
                  </tr>
                </thead>
                <tbody id="teamsTableBody" class="divide-y divide-dark-outline-variant">
                  <tr><td colspan="7" class="py-8 text-center text-dark-on-surface-variant">Memuat database roster...</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <!-- ================================================================
             VIEW 7: CONTACT US
             ================================================================ -->
        <div id="view-contact" class="tab-view-container hidden flex-col gap-5">
          <section aria-label="Saluran Resmi Panitia" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-6 flex flex-col gap-5">
            <header class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-col gap-1">
                <h2 class="font-title text-title-lg text-dark-on-surface">Hubungi Panitia Turnamen</h2>
                <p class="font-body text-body-md text-dark-on-surface-variant">Pilih saluran resmi di bawah untuk terhubung langsung dengan admin turnamen.</p>
              </div>
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-1 rounded-sm bg-info-container text-on-info-container font-label text-label-sm">SENIN – MINGGU · 14:00 – 23:00 WIB</span>
                <button type="button" onclick="openEditContactModal()" class="admin-only-btn inline-flex items-center gap-1 px-3 py-1 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface font-label text-label-sm hover:border-dark-primary">
                  <span class="material-symbols-outlined text-[15px]" aria-hidden="true">edit</span>
                  <span>Edit Kontak</span>
                </button>
              </div>
            </header>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <a id="btnContactWALink" href="https://wa.me/6281288402026" target="_blank" rel="noopener noreferrer" class="p-5 rounded-lg bg-dark-surface-container-low border border-dark-outline-variant hover:border-dark-primary transition duration-state-change flex flex-col justify-between gap-4">
                <div class="flex items-start justify-between gap-3">
                  <span class="w-10 h-10 rounded-lg bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-[20px]" aria-hidden="true">chat</span>
                  </span>
                  <span class="material-symbols-outlined text-[18px] text-dark-on-surface-variant" aria-hidden="true">open_in_new</span>
                </div>
                <div class="flex flex-col gap-1">
                  <span class="font-title text-title-md text-dark-on-surface">WhatsApp Admin</span>
                  <span id="displayContactWA" class="font-mono text-mono-sm text-dark-primary tabular-nums">+62 812-8840-2026</span>
                  <p class="font-body text-body-sm text-dark-on-surface-variant pt-1">Respon cepat untuk pendaftaran tim, kendala lobby, dan verifikasi roster.</p>
                </div>
              </a>

              <a id="btnContactTGLink" href="https://t.me/vinnart_pubg" target="_blank" rel="noopener noreferrer" class="p-5 rounded-lg bg-dark-surface-container-low border border-dark-outline-variant hover:border-dark-primary transition duration-state-change flex flex-col justify-between gap-4">
                <div class="flex items-start justify-between gap-3">
                  <span class="w-10 h-10 rounded-lg bg-tag-purple-container text-on-tag-purple-container flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-[20px]" aria-hidden="true">send</span>
                  </span>
                  <span class="material-symbols-outlined text-[18px] text-dark-on-surface-variant" aria-hidden="true">open_in_new</span>
                </div>
                <div class="flex flex-col gap-1">
                  <span class="font-title text-title-md text-dark-on-surface">Telegram Resmi</span>
                  <span id="displayContactTG" class="font-mono text-mono-sm text-dark-primary">@vinnart_pubg</span>
                  <p class="font-body text-body-sm text-dark-on-surface-variant pt-1">Info room ID/password, pengumuman match, dan banding poin ronde.</p>
                </div>
              </a>

              <a id="btnContactEmailLink" href="mailto:support@vinnart.id" class="p-5 rounded-lg bg-dark-surface-container-low border border-dark-outline-variant hover:border-dark-primary transition duration-state-change flex flex-col justify-between gap-4">
                <div class="flex items-start justify-between gap-3">
                  <span class="w-10 h-10 rounded-lg bg-info-container text-on-info-container flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-[20px]" aria-hidden="true">mail</span>
                  </span>
                  <span class="material-symbols-outlined text-[18px] text-dark-on-surface-variant" aria-hidden="true">open_in_new</span>
                </div>
                <div class="flex flex-col gap-1">
                  <span class="font-title text-title-md text-dark-on-surface">Email Dukungan</span>
                  <span id="displayContactEmail" class="font-mono text-mono-sm text-dark-primary">support@vinnart.id</span>
                  <p class="font-body text-body-sm text-dark-on-surface-variant pt-1">Pertanyaan resmi, kerja sama komunitas, dan laporan administratif.</p>
                </div>
              </a>
            </div>
          </section>
        </div>

        <!-- ================================================================
             VIEW 8: PENGATURAN ADMIN
             ================================================================ -->
        <div id="view-admin" class="tab-view-container hidden flex-col gap-5">
          <!-- Settings Tabs -->
          <section aria-label="Tab Pengaturan Admin" class="flex flex-wrap items-center justify-between gap-3">
            <div class="inline-flex flex-wrap items-center p-1 rounded bg-dark-surface-container-low border border-dark-outline-variant" role="tablist">
              <button type="button" onclick="switchAdminSubTab('status')" class="admin-sub-tab active px-3 py-1.5 rounded-sm bg-dark-surface-container-high text-dark-on-surface font-label text-label-lg" data-subtab="status">Status &amp; Akses</button>
              <button type="button" onclick="switchAdminSubTab('backup')" class="admin-sub-tab px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg" data-subtab="backup">Backup &amp; Restore</button>
              <button type="button" onclick="switchAdminSubTab('accounts')" class="admin-sub-tab px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg" data-subtab="accounts">Kelola Admin</button>
              <button type="button" onclick="switchAdminSubTab('logs')" class="admin-sub-tab px-3 py-1.5 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-lg" data-subtab="logs">Log Aktivitas</button>
              <button type="button" onclick="switchAdminSubTab('reset')" class="admin-sub-tab px-3 py-1.5 rounded-sm text-danger hover:text-dark-on-surface font-label text-label-lg" data-subtab="reset">Reset Data</button>
            </div>
          </section>

          <!-- Sub-pane 1: Status & Akses -->
          <div id="adminPaneStatus" class="flex flex-col gap-5">
            <div id="dbStorageStatusBanner" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-wrap items-center justify-between gap-4">
              <div class="flex flex-col gap-1">
                <div class="flex items-center gap-2">
                  <h2 id="dbStorageStatusTitle" class="font-title text-title-lg text-dark-on-surface">Status Sinkronisasi Database</h2>
                  <span id="dbStorageStatusBadge" class="px-2.5 py-0.5 rounded-sm bg-info-container text-on-info-container font-label text-label-sm">Checking...</span>
                </div>
                <p id="dbStorageStatusDesc" class="font-body text-body-sm text-dark-on-surface-variant">Memeriksa koneksi Google Sheets / Local DB...</p>
              </div>
            </div>

            <div class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-5 flex flex-wrap items-center justify-between gap-4">
              <div class="flex flex-col gap-1">
                <h2 id="adminPanelStatusTitle" class="font-title text-title-lg text-dark-on-surface">Mode Admin (Aktif)</h2>
                <p id="adminPanelStatusDesc" class="font-body text-body-sm text-dark-on-surface-variant">Anda memiliki hak akses penuh untuk mengelola turnamen.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="openModal('editHeaderModal')" class="btn btn-secondary">Edit Judul Turnamen</button>
                <button type="button" onclick="openEditContactModal()" class="btn btn-secondary">Edit Kontak Panitia</button>
                <button type="button" id="btnAdminPanelAction" onclick="handleAdminPanelToggle()" class="btn btn-primary">Keluar ke Mode Tamu</button>
              </div>
            </div>
          </div>

          <!-- Sub-pane 2: Backup & Restore -->
          <div id="adminPaneBackup" class="hidden rounded-lg bg-dark-surface-container border border-dark-outline-variant p-6 flex-col gap-5">
            <div>
              <h2 class="font-title text-title-lg text-dark-on-surface">Backup &amp; Restore Database</h2>
              <p class="font-body text-body-sm text-dark-on-surface-variant mt-1">Unduh salinan lengkap database atau pulihkan penuh dari file backup JSON.</p>
            </div>
            <div class="flex flex-wrap gap-3">
              <button type="button" id="btnDownloadBackupJson" onclick="downloadFullBackupJson()" class="btn btn-primary">Unduh Backup JSON</button>
              <button type="button" id="btnDownloadBackupZip" onclick="downloadFullBackupZip()" class="btn btn-secondary">Unduh Backup ZIP</button>
            </div>
            <form id="restoreDatabaseForm" onsubmit="submitRestoreDatabase(event)" class="pt-4 border-t border-dark-outline-variant flex flex-col gap-4">
              <div class="form-group">
                <label class="form-label">Pilih File Backup (.json)</label>
                <input type="file" accept=".json" onchange="handleRestoreFileSelect(this)" class="form-control" />
                <p id="restoreFilePreviewInfo" class="font-body text-body-sm text-dark-on-surface-variant mt-1">Belum ada file backup dipilih.</p>
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div class="form-group">
                  <label class="form-label">Username Admin</label>
                  <input type="text" id="restoreConfirmUsername" class="form-control" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Password Admin</label>
                  <input type="password" id="restoreConfirmPassword" class="form-control" required />
                </div>
              </div>
              <label class="inline-flex items-center gap-2 text-body-sm text-dark-on-surface-variant">
                <input type="checkbox" id="restoreConfirmCheck" required class="rounded-sm bg-dark-surface-container-low border-dark-outline-variant text-accent-violet" />
                <span>Saya paham restore akan menimpa seluruh data lama secara permanen.</span>
              </label>
              <div>
                <button type="submit" id="btnRestoreDatabaseSubmit" class="btn btn-danger">Pulihkan Database Sekarang</button>
              </div>
            </form>
          </div>

          <!-- Sub-pane 3: Kelola Admin -->
          <div id="adminPaneAccounts" class="hidden flex-col gap-5">
            <div class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-6 flex flex-col gap-4">
              <h2 class="font-title text-title-lg text-dark-on-surface">Daftar Akun Admin</h2>
              <div id="adminAccountsList" class="divide-y divide-dark-outline-variant"></div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <form id="changeAdminCredsForm" onsubmit="submitChangeAdminCredentials(event)" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-6 flex flex-col gap-3">
                <h3 class="font-title text-title-md text-dark-on-surface">Ubah Kredensial Saya</h3>
                <input type="text" id="changeCredCurrentUser" class="form-control" placeholder="Username saat ini" required />
                <input type="password" id="changeCredCurrentPass" class="form-control" placeholder="Password saat ini" required />
                <input type="text" id="changeCredNewUser" class="form-control" placeholder="Username baru" />
                <input type="text" id="changeCredNewName" class="form-control" placeholder="Nama lengkap baru" />
                <input type="password" id="changeCredNewPass" class="form-control" placeholder="Password baru" />
                <input type="password" id="changeCredConfirmPass" class="form-control" placeholder="Konfirmasi password baru" />
                <button type="submit" id="btnSaveAdminCreds" class="btn btn-primary">Simpan Kredensial</button>
              </form>

              <form id="addAdminAccountForm" onsubmit="submitAddAdminAccount(event)" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-6 flex flex-col gap-3">
                <h3 class="font-title text-title-md text-dark-on-surface">Tambah Admin Baru</h3>
                <input type="text" id="addAdminUsername" class="form-control" placeholder="Username admin baru" required />
                <input type="text" id="addAdminFullName" class="form-control" placeholder="Nama lengkap" required />
                <input type="password" id="addAdminPassword" class="form-control" placeholder="Password admin baru" required />
                <select id="addAdminRole" class="form-control">
                  <option value="Admin">Admin</option>
                  <option value="Super Admin">Super Admin</option>
                </select>
                <input type="password" id="addAdminAuthPassword" class="form-control" placeholder="Password Anda untuk konfirmasi" required />
                <button type="submit" id="btnAddAdminSubmit" class="btn btn-primary">Tambah Admin</button>
              </form>
            </div>
            <div id="cardChangeAdminCreds" class="hidden"></div>
            <div id="cardAddAdminAccount" class="hidden"></div>
          </div>

          <!-- Sub-pane 4: Log Aktivitas -->
          <div id="adminPaneLogs" class="hidden rounded-lg bg-dark-surface-container border border-dark-outline-variant p-6 flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="font-title text-title-lg text-dark-on-surface">Log Aktivitas Realtime</h2>
              <div id="activityLogSummaryBar" class="flex flex-wrap items-center gap-2 text-label-sm">
                <span class="badge badge-muted">Total: <strong id="logCountTotal">0</strong></span>
                <span class="badge badge-silver">Akses: <strong id="logCountAccess">0</strong></span>
                <span class="badge badge-green">Donasi: <strong id="logCountDonation">0</strong></span>
                <span class="badge badge-bronze">Perubahan: <strong id="logCountChange">0</strong></span>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="filterActivityLogs('ALL')" class="btn btn-secondary btn-sm">Semua</button>
                <button type="button" onclick="filterActivityLogs('ACCESS')" class="btn btn-secondary btn-sm">Akses</button>
                <button type="button" onclick="filterActivityLogs('DONATION')" class="btn btn-secondary btn-sm">Donasi</button>
                <button type="button" onclick="filterActivityLogs('CHANGE')" class="btn btn-secondary btn-sm">Perubahan</button>
              </div>
              <div class="flex items-center gap-2">
                <input type="search" id="activityLogSearchInput" oninput="applyActivityLogClientFilter()" placeholder="Cari log..." class="form-control !w-48" />
                <button type="button" onclick="downloadActivityLogs('csv')" class="btn btn-secondary btn-sm">CSV</button>
                <button type="button" onclick="loadActivityLogs()" class="btn btn-secondary btn-sm">Refresh</button>
              </div>
            </div>
            <div class="w-full overflow-x-auto rounded border border-dark-outline-variant">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-dark-outline-variant bg-dark-surface-container-low text-dark-on-surface-variant">
                    <th class="py-2.5 px-3 font-label text-label-md">Waktu</th>
                    <th class="py-2.5 px-3 font-label text-label-md">Kategori</th>
                    <th class="py-2.5 px-3 font-label text-label-md">Aktor / Perangkat</th>
                    <th class="py-2.5 px-3 font-label text-label-md">Aktivitas</th>
                    <th class="py-2.5 px-3 font-label text-label-md">IP / Durasi</th>
                  </tr>
                </thead>
                <tbody id="activityLogsTableBody" class="divide-y divide-dark-outline-variant"></tbody>
              </table>
            </div>
          </div>

          <!-- Sub-pane 5: Reset Database -->
          <div id="adminPaneReset" class="hidden rounded-lg bg-dark-surface-container border border-danger-container p-6 flex-col gap-4">
            <div id="cardResetDatabase" class="flex flex-col gap-3">
              <h2 class="font-title text-title-lg text-danger">Reset Database Turnamen</h2>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Menghapus seluruh riwayat ronde dan poin klasemen. Pastikan Anda sudah membuat cadangan JSON.</p>
              <form id="resetDatabaseForm" onsubmit="submitResetAllDatabase(event)" class="flex flex-col gap-3 max-w-md">
                <input type="text" id="resetConfirmUsername" class="form-control" placeholder="Username Admin" required />
                <input type="password" id="resetConfirmPassword" class="form-control" placeholder="Password Admin" required />
                <label class="inline-flex items-center gap-2 text-body-sm text-dark-on-surface-variant">
                  <input type="checkbox" id="resetConfirmCheck" required class="rounded-sm bg-dark-surface-container-low border-dark-outline-variant text-accent-violet" />
                  <span>Konfirmasi reset seluruh data turnamen</span>
                </label>
                <button type="submit" id="btnResetDatabaseSubmit" class="btn btn-danger">Reset Database Sekarang</button>
              </form>
            </div>
          </div>
        </div>

        <!-- ================================================================
             VIEW 9: DONASI KOPI (1:1 REFERENCE DONASI DESIGN)
             ================================================================ -->
        <div id="view-donate" class="tab-view-container hidden flex-col gap-5">
          <div class="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
            <section aria-label="Form Donasi Kopi dan QRIS Statis" class="lg:col-span-2 rounded-lg bg-dark-surface-container border border-dark-outline-variant p-6 flex flex-col gap-5">
              <header class="flex items-start justify-between gap-4">
                <div class="flex flex-col gap-1">
                  <h2 class="font-title text-title-lg text-dark-on-surface">Dukung Operasional &amp; Server Turnamen</h2>
                  <p class="font-body text-body-md text-dark-on-surface-variant">Setiap dukungan kopi membantu biaya server custom room, hadiah komunitas, dan pemeliharaan papan klasemen.</p>
                </div>
                <span class="w-10 h-10 rounded-lg bg-tag-purple-container text-on-tag-purple-container flex items-center justify-center shrink-0">
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">local_cafe</span>
                </span>
              </header>

              <form onsubmit="submitDonationPage(event)" class="flex flex-col gap-4">
                <div class="flex flex-col gap-2">
                  <span class="font-label text-label-md text-dark-on-surface-variant">Pilih Nominal Dukungan</span>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <button type="button" onclick="selectNominal(15000, this)" class="nominal-btn px-3 py-2.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface-variant font-mono text-mono-sm hover:border-dark-primary transition duration-state-change">Rp 15.000</button>
                    <button type="button" onclick="selectNominal(30000, this)" class="nominal-btn px-3 py-2.5 rounded bg-dark-surface-container-high border border-dark-primary text-dark-on-surface font-mono text-mono-sm transition duration-state-change">Rp 30.000</button>
                    <button type="button" onclick="selectNominal(50000, this)" class="nominal-btn px-3 py-2.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface-variant font-mono text-mono-sm hover:border-dark-primary transition duration-state-change">Rp 50.000</button>
                    <button type="button" onclick="selectNominal(100000, this)" class="nominal-btn px-3 py-2.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface-variant font-mono text-mono-sm hover:border-dark-primary transition duration-state-change">Rp 100.000</button>
                  </div>
                </div>

                <label class="flex flex-col gap-1.5">
                  <span class="font-label text-label-md text-dark-on-surface-variant">Nominal Custom (Rp)</span>
                  <input id="donasi-nominal" type="number" min="5000" step="1000" value="30000" class="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface font-mono text-mono-sm tabular-nums focus:border-dark-primary focus:ring-0" />
                </label>

                <label class="flex flex-col gap-1.5">
                  <span class="font-label text-label-md text-dark-on-surface-variant">Nama / Tim Pendukung</span>
                  <input id="donasi-pesan" type="text" placeholder="Contoh: JBR Squad — Gas terus turnamennya!" class="w-full px-3.5 py-2.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-dark-primary focus:ring-0" />
                </label>

                <div class="flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-label text-label-md text-dark-on-surface-variant">Metode Pembayaran</span>
                    <span class="px-2.5 py-0.5 rounded-sm bg-info-container text-on-info-container font-label text-label-sm">QRIS STATIS RESMI</span>
                  </div>
                  <div class="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-5 flex flex-col sm:flex-row items-center gap-5">
                    <div class="bg-cta-light rounded-lg p-3 flex items-center justify-center shrink-0">
                      <img src="/qris-barcode.png" alt="Kode QRIS Statis JBR Tournament" class="w-36 h-36 object-contain" />
                    </div>
                    <div class="flex flex-col gap-1.5 text-center sm:text-left">
                      <span class="font-title text-title-md text-dark-on-surface">JBR Tournament · QRIS Statis</span>
                      <span class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">Scan langsung melalui e-wallet / mobile banking</span>
                      <p class="font-body text-body-sm text-dark-on-surface-variant text-pretty">Setelah scan kode QRIS di samping, klik tombol konfirmasi di bawah untuk mencatat dukungan Anda.</p>
                    </div>
                  </div>
                </div>

                <div id="donasi-status" class="hidden rounded bg-success-container text-on-success-container px-4 py-2.5 font-body text-body-sm" role="status">
                  Terima kasih! Silakan selesaikan pembayaran melalui QRIS Statis di atas.
                </div>

                <div class="flex items-center justify-end">
                  <button type="submit" class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-cta-light text-on-cta-light font-label text-label-lg hover:opacity-90 transition duration-state-change">
                    <span class="material-symbols-outlined text-[18px]" aria-hidden="true">qr_code_2</span>
                    <span>Konfirmasi Dukungan QRIS</span>
                  </button>
                </div>
              </form>
            </section>

            <aside aria-label="Informasi Dukungan" class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-6 flex flex-col gap-4">
              <header class="flex items-center justify-between">
                <h2 class="font-title text-title-lg text-dark-on-surface">Info Dukungan</h2>
                <span class="px-2.5 py-0.5 rounded-sm bg-success-container text-on-success-container font-mono text-mono-sm">QRIS Aktif</span>
              </header>
              <p class="font-body text-body-sm text-dark-on-surface-variant">Seluruh dukungan bersifat sukarela untuk operasional server, hadiah komunitas, dan pemeliharaan sistem turnamen VINNART x JBR Squad.</p>
            </aside>
          </div>
        </div>

      </main>
    </div>
  </div>

  <!-- ========================================================================
       WELCOME / LOGIN GATE MODAL (1:1 Reference Login Design)
       ======================================================================== -->
  <div id="welcomeGateModal" class="modal-overlay welcome-gate-overlay active">
    <div class="w-full max-w-md flex flex-col gap-6">
      <!-- Brand Mark -->
      <div class="flex items-center justify-center gap-3">
        <img src="/logo.png" alt="Logo VinnArt Turnamen PUBG" class="w-10 h-10 object-contain shrink-0" />
        <div class="flex flex-col min-w-0">
          <span class="font-headline text-label-lg text-dark-on-surface tracking-tight leading-tight whitespace-nowrap">Dashboard PUBG</span>
          <span class="font-label text-label-sm text-dark-on-surface-variant tracking-wide leading-tight">by VINNART</span>
        </div>
      </div>

      <section class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-6 sm:p-8 flex flex-col gap-5">
        <header class="flex flex-col gap-1.5 text-center">
          <h2 class="font-headline text-headline-lg text-dark-on-surface">Portal Turnamen PUBG</h2>
          <p class="font-body text-body-md text-dark-on-surface-variant">Pilih mode akses untuk memantau klasemen atau mengelola data ronde.</p>
        </header>

        <!-- Mode Switcher Tabs -->
        <div class="grid grid-cols-2 p-1 rounded bg-dark-surface-container-low border border-dark-outline-variant">
          <button type="button" id="tabLoginGuest" onclick="switchLoginModalTab('guest')" class="py-2 rounded-sm bg-dark-surface-container-high text-dark-on-surface font-label text-label-md">Mode Penonton</button>
          <button type="button" id="tabLoginAdmin" onclick="switchLoginModalTab('admin')" class="py-2 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-md">Masuk Admin</button>
        </div>

        <!-- Guest Panel -->
        <div id="loginGuestPanel" class="flex flex-col gap-4">
          <p class="font-body text-body-sm text-dark-on-surface-variant text-center">Pantau klasemen tim, matrix kalender, riwayat ronde (WWCD), dan roster secara langsung tanpa login.</p>
          <button type="button" onclick="selectAccessMode('guest')" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-cta-light text-on-cta-light font-label text-label-lg hover:opacity-90 transition duration-state-change">
            <span>Masuk sebagai Penonton</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
          </button>
        </div>

        <!-- Admin Login Form Panel -->
        <div id="loginAdminPanel" class="hidden flex-col gap-4">
          <form id="gateAdminForm" onsubmit="handleGateAdminSubmit(event)" class="flex flex-col gap-4">
            <div class="flex flex-col gap-1.5">
              <label for="gateInputUser" class="font-label text-label-md text-dark-on-surface">Username Admin</label>
              <div class="relative flex items-center">
                <span class="material-symbols-outlined text-[18px] text-dark-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">person</span>
                <input id="gateInputUser" type="text" required placeholder="Masukkan username admin" class="w-full pl-10 pr-3.5 py-2.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-dark-primary focus:ring-0" />
              </div>
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="gateInputPass" class="font-label text-label-md text-dark-on-surface">Kata Sandi</label>
              <div class="relative flex items-center">
                <span class="material-symbols-outlined text-[18px] text-dark-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">lock</span>
                <input id="gateInputPass" type="password" required placeholder="Masukkan kata sandi" class="w-full pl-10 pr-10 py-2.5 rounded bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-dark-primary focus:ring-0" />
                <button type="button" id="gatePassEyeIcon" onclick="toggleGatePasswordVisibility()" aria-label="Tampilkan atau sembunyikan kata sandi" class="absolute right-2.5 p-1 text-dark-on-surface-variant hover:text-dark-on-surface rounded">
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">visibility</span>
                </button>
              </div>
            </div>

            <div id="gateLoginError" class="hidden rounded bg-danger-container text-on-danger-container px-3 py-2 font-body text-body-sm"></div>

            <button type="submit" id="btnGateSubmit" class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-cta-light text-on-cta-light font-label text-label-lg hover:opacity-90 transition duration-state-change">
              <span>Masuk ke Dashboard</span>
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
            </button>
          </form>
        </div>
      </section>
      <p class="text-center font-mono text-mono-sm text-dark-on-surface-variant">PUBG Arena Tournament System · VINNART x JBR Squad</p>
    </div>
  </div>

  <!-- ========================================================================
       OPERATIONAL MODALS (COMPATIBLE WITH portal-client.js)
       ======================================================================== -->

  <!-- Modal: Tambah Hasil Match -->
  <div id="addMatchModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Tambah Hasil Match</h3>
        <button type="button" class="modal-close" onclick="closeModal('addMatchModal')">&times;</button>
      </div>
      <form onsubmit="submitSimpleMatch(event)">
        <div class="grid grid-cols-2 gap-3">
          <div class="form-group">
            <label class="form-label">Tanggal Match</label>
            <input type="date" id="inputMatchDate" class="form-control" onchange="onMatchModalDateChange('add')" required />
          </div>
          <div class="form-group">
            <label class="form-label">Match Ke-</label>
            <input type="number" id="inputMatchKe" class="form-control" min="1" required />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Juara #1 (WWCD / +3 Pts)</label>
          <select id="selectChickenTeam" class="form-control"></select>
        </div>
        <div class="form-group">
          <label class="form-label">Juara #2 (Runner Up / +2 Pts)</label>
          <select id="selectRunnerUpTeam" class="form-control"></select>
        </div>
        <div class="form-group">
          <label class="form-label">Juara #3 (+1 Pt)</label>
          <select id="selectTop3Team" class="form-control"></select>
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-secondary" onclick="closeModal('addMatchModal')">Batal</button>
          <button type="submit" id="btnSaveMatch" class="btn btn-primary">Simpan Hasil Match</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Input Pelanggaran -->
  <div id="addPenaltyModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Input Pelanggaran Tim</h3>
        <button type="button" class="modal-close" onclick="closeModal('addPenaltyModal')">&times;</button>
      </div>
      <form onsubmit="handlePenaltySubmit(event)">
        <div class="form-group">
          <label class="form-label">Pilih Tim</label>
          <select id="penaltyTeamSelect" class="form-control" required></select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="form-group">
            <label class="form-label">Match Terkait</label>
            <select id="penaltyMatchSelect" class="form-control" onchange="syncPenaltyMatchInput()"></select>
          </div>
          <div class="form-group">
            <label class="form-label">Poin Penalti (Minus)</label>
            <input type="number" id="penaltyPointsInput" class="form-control" min="1" value="1" required />
          </div>
        </div>
        <input type="text" id="penaltyMatchCustom" class="form-control hidden mb-3" placeholder="Ketik nomor/tanggal match manual" />
        <div id="penaltyMultipliers" class="flex flex-wrap gap-1.5 mb-3"></div>
        <div class="form-group">
          <label class="form-label">Alasan Pelanggaran</label>
          <input type="text" id="penaltyReasonInput" class="form-control" placeholder="Contoh: Melanggar aturan zona / DC" required />
        </div>
        <p id="penaltySummaryBadge" class="text-body-sm text-dark-on-surface-variant mb-3"></p>
        <div class="flex justify-end gap-2">
          <button type="button" class="btn btn-secondary" onclick="closeModal('addPenaltyModal')">Batal</button>
          <button type="submit" id="btnSavePenalty" class="btn btn-danger">Simpan Penalti</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Revisi Hasil Match & Penalti -->
  <div id="reviseDashboardModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Revisi Hasil Match &amp; Penalti</h3>
        <button type="button" class="modal-close" onclick="closeModal('reviseDashboardModal')">&times;</button>
      </div>
      <div class="grid grid-cols-2 gap-2 mb-4">
        <button type="button" id="tabReviseMatchBtn" onclick="switchReviseDashboardTab('match')" class="btn btn-primary">Revisi Match</button>
        <button type="button" id="tabRevisePenaltyBtn" onclick="switchReviseDashboardTab('penalty')" class="btn btn-secondary">Revisi Penalti</button>
      </div>

      <form id="reviseMatchForm" onsubmit="submitReviseMatch(event)">
        <div class="form-group">
          <label class="form-label">Pilih Match yang Direvisi</label>
          <select id="reviseMatchSelect" class="form-control" onchange="onSelectReviseMatch(this.value)"></select>
        </div>
        <div id="reviseMatchFieldsWrap">
          <div class="grid grid-cols-2 gap-3">
            <div class="form-group">
              <label class="form-label">Tanggal Match</label>
              <input type="date" id="reviseMatchDate" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">Match Ke-</label>
              <input type="number" id="reviseMatchKe" class="form-control" min="1" required />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Juara #1 (WWCD)</label>
            <select id="reviseChickenTeam" class="form-control" required></select>
          </div>
          <div class="form-group">
            <label class="form-label">Juara #2</label>
            <select id="reviseRunnerUpTeam" class="form-control"></select>
          </div>
          <div class="form-group">
            <label class="form-label">Juara #3</label>
            <select id="reviseTop3Team" class="form-control"></select>
          </div>
        </div>
        <div class="flex justify-between gap-2 mt-4">
          <button type="button" id="btnDeleteMatchRevise" onclick="handleDeleteMatchFromRevise()" class="btn btn-danger">Hapus Match</button>
          <div class="flex gap-2">
            <button type="button" class="btn btn-secondary" onclick="closeModal('reviseDashboardModal')">Batal</button>
            <button type="submit" id="btnSaveReviseMatch" class="btn btn-primary">Simpan Revisi</button>
          </div>
        </div>
      </form>

      <form id="revisePenaltyForm" class="hidden" onsubmit="submitRevisePenalty(event)">
        <p id="revisePenaltyEmptyNote" class="text-body-sm text-dark-on-surface-variant hidden">Belum ada data pelanggaran tercatat.</p>
        <div id="revisePenaltyFieldsWrap">
          <div class="form-group">
            <label class="form-label">Pilih Penalti</label>
            <select id="revisePenaltySelect" class="form-control" onchange="onSelectRevisePenalty(this.value)"></select>
          </div>
          <div class="form-group">
            <label class="form-label">Tim</label>
            <select id="revisePenaltyTeam" class="form-control"></select>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div class="form-group">
              <label class="form-label">Tanggal</label>
              <input type="date" id="revisePenaltyDate" class="form-control" />
            </div>
            <div class="form-group">
              <label class="form-label">Match Ke</label>
              <input type="number" id="revisePenaltyMatchKe" class="form-control" />
            </div>
            <div class="form-group">
              <label class="form-label">Poin</label>
              <input type="number" id="revisePenaltyPoints" class="form-control" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Alasan</label>
            <input type="text" id="revisePenaltyReason" class="form-control" />
          </div>
        </div>
        <div class="flex justify-between gap-2 mt-4">
          <button type="button" id="btnDeletePenaltyRevise" onclick="handleDeletePenaltyFromRevise()" class="btn btn-danger">Hapus Penalti</button>
          <div class="flex gap-2">
            <button type="button" class="btn btn-secondary" onclick="closeModal('reviseDashboardModal')">Batal</button>
            <button type="submit" id="btnSaveRevisePenalty" class="btn btn-primary">Simpan Revisi</button>
          </div>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Tambah Tim Baru -->
  <div id="addTeamModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Daftarkan Tim Baru</h3>
        <button type="button" class="modal-close" onclick="closeModal('addTeamModal')">&times;</button>
      </div>
      <form onsubmit="submitAddTeam(event)">
        <div class="form-group">
          <label class="form-label">Nama Tim</label>
          <input type="text" id="newTeamName" class="form-control" required />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <input type="text" id="newInti1" class="form-control" placeholder="Pemain Inti 1" />
          <input type="text" id="newInti2" class="form-control" placeholder="Pemain Inti 2" />
          <input type="text" id="newInti3" class="form-control" placeholder="Pemain Inti 3" />
          <input type="text" id="newInti4" class="form-control" placeholder="Pemain Inti 4" />
          <input type="text" id="newCad1" class="form-control" placeholder="Cadangan 1" />
          <input type="text" id="newCad2" class="form-control" placeholder="Cadangan 2" />
          <input type="text" id="newCad3" class="form-control" placeholder="Cadangan 3" />
          <input type="text" id="newCad4" class="form-control" placeholder="Cadangan 4" />
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-secondary" onclick="closeModal('addTeamModal')">Batal</button>
          <button type="submit" id="btnSaveNewTeam" class="btn btn-primary">Simpan Tim</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Edit Roster Tim -->
  <div id="editRosterModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Edit Roster Tim</h3>
        <button type="button" class="modal-close" onclick="closeModal('editRosterModal')">&times;</button>
      </div>
      <form onsubmit="submitEditRoster(event)">
        <input type="hidden" id="editRosterTeamId" />
        <input type="hidden" id="editRosterOldName" />
        <div class="form-group">
          <label class="form-label">Nama Tim</label>
          <input type="text" id="editRosterTeamName" class="form-control" readonly />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <input type="text" id="rosterInti1" class="form-control" placeholder="Inti 1" />
          <input type="text" id="rosterInti2" class="form-control" placeholder="Inti 2" />
          <input type="text" id="rosterInti3" class="form-control" placeholder="Inti 3" />
          <input type="text" id="rosterInti4" class="form-control" placeholder="Inti 4" />
          <input type="text" id="rosterCad1" class="form-control" placeholder="Cadangan 1" />
          <input type="text" id="rosterCad2" class="form-control" placeholder="Cadangan 2" />
          <input type="text" id="rosterCad3" class="form-control" placeholder="Cadangan 3" />
          <input type="text" id="rosterCad4" class="form-control" placeholder="Cadangan 4" />
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-secondary" onclick="closeModal('editRosterModal')">Batal</button>
          <button type="submit" id="btnSaveRoster" class="btn btn-primary">Simpan Roster</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Rename Tim -->
  <div id="renameTeamModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Ubah Nama Tim</h3>
        <button type="button" class="modal-close" onclick="closeModal('renameTeamModal')">&times;</button>
      </div>
      <form onsubmit="submitRenameTeam(event)">
        <div class="form-group">
          <label class="form-label">Tim Saat Ini</label>
          <select id="renameTeamSelect" class="form-control"></select>
        </div>
        <div class="form-group">
          <label class="form-label">Nama Tim Baru</label>
          <input type="text" id="renameTeamNewName" class="form-control" required />
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-secondary" onclick="closeModal('renameTeamModal')">Batal</button>
          <button type="submit" id="btnSaveRenameTeam" class="btn btn-primary">Simpan Nama</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Edit Backup Team -->
  <div id="backupTeamModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Kelola Backup / Slot Tim</h3>
        <button type="button" class="modal-close" onclick="closeModal('backupTeamModal')">&times;</button>
      </div>
      <div class="grid grid-cols-2 gap-2 mb-4">
        <button type="button" id="tabBackupToActiveBtn" onclick="switchBackupTeamMode('toActive')" class="btn btn-primary">Aktifkan Slot</button>
        <button type="button" id="tabBackupToSlotBtn" onclick="switchBackupTeamMode('toSlot')" class="btn btn-secondary">Pindah ke Slot</button>
      </div>
      <form onsubmit="submitBackupTeamChange(event)">
        <div id="backupToActiveFields" class="flex flex-col gap-3">
          <select id="backupSourceSlotSelect" class="form-control"></select>
          <input type="text" id="backupNewTeamName" class="form-control" placeholder="Nama Tim Baru" />
          <div class="grid grid-cols-2 gap-2">
            <input type="text" id="backupInti1" class="form-control" placeholder="Inti 1" />
            <input type="text" id="backupInti2" class="form-control" placeholder="Inti 2" />
            <input type="text" id="backupInti3" class="form-control" placeholder="Inti 3" />
            <input type="text" id="backupInti4" class="form-control" placeholder="Inti 4" />
            <input type="text" id="backupCad1" class="form-control" placeholder="Cadangan 1" />
            <input type="text" id="backupCad2" class="form-control" placeholder="Cadangan 2" />
            <input type="text" id="backupCad3" class="form-control" placeholder="Cadangan 3" />
            <input type="text" id="backupCad4" class="form-control" placeholder="Cadangan 4" />
          </div>
          <label class="inline-flex items-center gap-2 text-body-sm"><input type="checkbox" id="backupCarryHistoryCheck" /> Bawa riwayat poin slot</label>
        </div>
        <div id="backupToSlotFields" class="hidden flex-col gap-3">
          <select id="backupActiveTeamSelect" class="form-control"></select>
          <input type="text" id="backupTargetSlotInput" class="form-control" placeholder="Nama slot tujuan" />
          <label class="inline-flex items-center gap-2 text-body-sm"><input type="checkbox" id="backupClearRosterCheck" /> Kosongkan roster lama</label>
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-secondary" onclick="closeModal('backupTeamModal')">Batal</button>
          <button type="submit" id="btnSaveBackupTeam" class="btn btn-primary">Terapkan</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Edit Header -->
  <div id="editHeaderModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Edit Judul &amp; Sub Judul Turnamen</h3>
        <button type="button" class="modal-close" onclick="closeModal('editHeaderModal')">&times;</button>
      </div>
      <form onsubmit="submitEditHeader(event)">
        <div class="form-group">
          <label class="form-label">Judul Turnamen</label>
          <input type="text" id="inputEditMainTitle" class="form-control" required />
        </div>
        <div class="form-group">
          <label class="form-label">Sub Judul</label>
          <input type="text" id="inputEditSubTitle" class="form-control" required />
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-secondary" onclick="closeModal('editHeaderModal')">Batal</button>
          <button type="submit" id="btnSaveHeader" class="btn btn-primary">Simpan Perubahan</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Edit Contact -->
  <div id="editContactModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Edit Kontak Panitia</h3>
        <button type="button" class="modal-close" onclick="closeModal('editContactModal')">&times;</button>
      </div>
      <form onsubmit="submitEditContact(event)">
        <div class="form-group">
          <label class="form-label">WhatsApp</label>
          <input type="text" id="inputEditContactWA" class="form-control" />
        </div>
        <div class="form-group">
          <label class="form-label">Telegram</label>
          <input type="text" id="inputEditContactTG" class="form-control" />
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input type="email" id="inputEditContactEmail" class="form-control" />
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-secondary" onclick="closeModal('editContactModal')">Batal</button>
          <button type="submit" id="btnSaveContact" class="btn btn-primary">Simpan Kontak</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Select My Team -->
  <div id="selectMyTeamModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Pilih Tim Utama (My Team)</h3>
        <button type="button" class="modal-close" onclick="closeModal('selectMyTeamModal')">&times;</button>
      </div>
      <form onsubmit="submitSetMyTeam(event)">
        <div class="form-group">
          <label class="form-label">Tim</label>
          <select id="selectMyTeamOption" class="form-control"></select>
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-secondary" onclick="closeModal('selectMyTeamModal')">Batal</button>
          <button type="submit" id="btnSaveSetMyTeam" class="btn btn-primary">Simpan</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Add Player Stat -->
  <div id="addPlayerStatModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Input Statistik Pemain — <span id="labelPlayerTeamName">Tim</span></h3>
        <button type="button" class="modal-close" onclick="closeModal('addPlayerStatModal')">&times;</button>
      </div>
      <form onsubmit="submitPlayerStat(event)">
        <div class="form-group">
          <label class="form-label">Pemain</label>
          <select id="inputPlayerStatName" class="form-control" onchange="toggleInputVisibility(this, 'inputCustomPlayerName')"></select>
        </div>
        <input type="text" id="inputCustomPlayerName" class="form-control hidden mb-3" placeholder="Nama pemain kustom" />
        <div class="grid grid-cols-2 gap-3">
          <div class="form-group"><label class="form-label">Tanggal</label><input type="date" id="inputPlayerMatchDate" class="form-control" required /></div>
          <div class="form-group"><label class="form-label">Match Ke</label><input type="number" id="inputPlayerMatchKe" class="form-control" min="1" required /></div>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <div class="form-group"><label class="form-label">Kill</label><input type="number" id="inputPlayerKill" class="form-control" min="0" value="0" /></div>
          <div class="form-group"><label class="form-label">Assist</label><input type="number" id="inputPlayerAssist" class="form-control" min="0" value="0" /></div>
          <div class="form-group"><label class="form-label">Damage</label><input type="number" id="inputPlayerDamage" class="form-control" min="0" value="0" /></div>
        </div>
        <div class="flex justify-end gap-2 mt-4">
          <button type="button" class="btn btn-secondary" onclick="closeModal('addPlayerStatModal')">Batal</button>
          <button type="submit" id="btnSavePlayerStat" class="btn btn-primary">Simpan Statistik</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Revise Player Stat -->
  <div id="revisePlayerStatModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Revisi Statistik Pemain — <span id="labelReviseStatTeamName">Tim</span></h3>
        <button type="button" class="modal-close" onclick="closeModal('revisePlayerStatModal')">&times;</button>
      </div>
      <form onsubmit="submitRevisePlayerStat(event)">
        <p id="reviseStatEmptyNote" class="text-body-sm text-dark-on-surface-variant hidden">Belum ada catatan statistik.</p>
        <div id="reviseStatFieldsWrap">
          <div class="form-group">
            <label class="form-label">Filter Pemain</label>
            <select id="reviseStatPlayerFilter" class="form-control" onchange="onReviseStatFilterPlayerChange(this.value)"></select>
          </div>
          <div class="form-group">
            <label class="form-label">Pilih Log</label>
            <select id="reviseStatLogSelect" class="form-control" onchange="onSelectReviseStatLog(this.value)"></select>
          </div>
          <div class="form-group">
            <label class="form-label">Pemain</label>
            <select id="reviseStatPlayerName" class="form-control" onchange="toggleInputVisibility(this, 'reviseStatCustomPlayerName')"></select>
          </div>
          <input type="text" id="reviseStatCustomPlayerName" class="form-control hidden mb-3" placeholder="Nama pemain kustom" />
          <div class="grid grid-cols-2 gap-3">
            <div class="form-group"><label class="form-label">Tanggal</label><input type="date" id="reviseStatDate" class="form-control" /></div>
            <div class="form-group"><label class="form-label">Match Ke</label><input type="number" id="reviseStatMatchKe" class="form-control" /></div>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <div class="form-group"><label class="form-label">Kill</label><input type="number" id="reviseStatKill" class="form-control" /></div>
            <div class="form-group"><label class="form-label">Assist</label><input type="number" id="reviseStatAssist" class="form-control" /></div>
            <div class="form-group"><label class="form-label">Damage</label><input type="number" id="reviseStatDamage" class="form-control" /></div>
          </div>
        </div>
        <div class="flex justify-between gap-2 mt-4">
          <button type="button" id="btnDeleteRevisePlayerStat" onclick="handleDeletePlayerStatFromRevise()" class="btn btn-danger">Hapus</button>
          <div class="flex gap-2">
            <button type="button" class="btn btn-secondary" onclick="closeModal('revisePlayerStatModal')">Batal</button>
            <button type="submit" id="btnSaveRevisePlayerStat" class="btn btn-primary">Simpan</button>
          </div>
        </div>
      </form>
    </div>
  </div>

  <!-- Modal: Donasi Kopi & QRIS (1:1 Reference Donasi Design) -->
  <div id="donateCoffeeModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <div class="flex items-center gap-2.5">
          <span class="w-8 h-8 rounded-lg bg-tag-purple-container text-on-tag-purple-container flex items-center justify-center">
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">local_cafe</span>
          </span>
          <h3 class="modal-title">Dukung Operasional &amp; Server</h3>
        </div>
        <button type="button" class="modal-close" onclick="closeModal('donateCoffeeModal')">&times;</button>
      </div>

      <div id="donateFormStep" class="flex flex-col gap-3">
        <p class="font-body text-body-sm text-dark-on-surface-variant">Setiap dukungan kopi membantu biaya server custom room dan pemeliharaan papan klasemen.</p>
        <div class="form-group">
          <label class="form-label">Nama / Tim Pendukung</label>
          <input type="text" id="donateNameInput" class="form-control" placeholder="Contoh: JBR Squad" oninput="validateDonateForm()" />
        </div>
        <div class="form-group">
          <label class="form-label">Email (Opsional)</label>
          <input type="email" id="donateEmailInput" class="form-control" placeholder="email@contoh.com" oninput="validateDonateForm()" />
        </div>
        <p id="donateValidationHint" class="text-body-sm text-danger"></p>
        <button type="button" id="btnDonatePay" onclick="submitDonateCoffeeForm(event)" class="btn btn-primary w-full">Lanjut ke QRIS Statis</button>
      </div>

      <div id="donateQrisStep" class="hidden flex-col items-center gap-4 text-center">
        <div class="bg-cta-light rounded-lg p-3 inline-flex items-center justify-center">
          <img src="/qris-barcode.png" alt="Kode QRIS Statis" class="w-52 h-52 object-contain" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="font-title text-title-md text-dark-on-surface">QRIS Statis Resmi</span>
          <span class="font-body text-body-sm text-dark-on-surface-variant">Pendukung: <strong id="donateSupporterName">-</strong> (<span id="donateSupporterEmail">-</span>)</span>
        </div>
        <button type="button" onclick="closeModal('donateCoffeeModal')" class="btn btn-secondary w-full">Selesai</button>
      </div>
    </div>
  </div>

  <!-- Modal: Pilih Tema Ekspor -->
  <div id="exportThemeModal" class="modal-overlay">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Ekspor Laporan Resmi</h3>
        <button type="button" class="modal-close" onclick="closeModal('exportThemeModal')">&times;</button>
      </div>
      <p class="font-body text-body-sm text-dark-on-surface-variant mb-4">Target: <strong id="exportThemeTargetLabel">Klasemen</strong></p>
      <div class="grid grid-cols-2 gap-3 mb-4">
        <button type="button" onclick="executeThemedExport('png', 'light')" class="btn btn-secondary">PNG (Terang)</button>
        <button type="button" onclick="executeThemedExport('png', 'dark')" class="btn btn-secondary">PNG (Gelap)</button>
        <button type="button" onclick="executeThemedExport('pdf', 'light')" class="btn btn-secondary">PDF (Terang)</button>
        <button type="button" onclick="executeThemedExport('excel', 'light')" class="btn btn-primary">Excel (.xlsx)</button>
      </div>
    </div>
  </div>

  <!-- Offscreen Official Export Template -->
  <div id="officialExportTemplate" data-export-theme="light">
    <div style="padding:32px; font-family: 'Instrument Sans', sans-serif;">
      <h1 id="exportOfficialTitle" style="font-size:24px; font-weight:700; margin-bottom:4px;"></h1>
      <p id="exportOfficialSub" style="font-size:14px; margin-bottom:8px;"></p>
      <p id="exportOfficialDateLabel" style="font-size:12px; margin-bottom:16px;"></p>
      <table style="width:100%; border-collapse:collapse;">
        <thead>
          <tr>
            <th>Rank</th><th>Nama Tim</th><th>Match</th><th>WWCD</th><th>#2</th><th>#3</th><th>Poin</th><th>Winrate</th><th>Hari Ini</th>
          </tr>
        </thead>
        <tbody id="exportOfficialTableBody"></tbody>
      </table>
    </div>
  </div>

  <!-- App Toast -->
  <div id="appToast" class="toast" role="status" aria-live="polite">
    <span id="toastIcon" class="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
    <span id="toastMsg">Berhasil</span>
  </div>
`;
