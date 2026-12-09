export type AppLanguage = "Indonesia" | "English" | "日本語";

export interface UiTranslations {
  topbar: {
    characterLabel: string;
    showCharacter: string;
    alwaysOnTop: string;
    reopenCharacter: string;
    updates: string;
  };
  nav: {
    home: string;
    library: string;
    animation: string;
    persona: string;
    chat: string;
    voice: string;
    environment: string;
    settings: string;
    editor: string;
    developer: string;
  };
  petOverlay: {
    inputPlaceholder: string;
    reminderOk: string;
  };
  sections: {
    home: string;
    library: string;
    animation: string;
    persona: string;
    chat: string;
    voice: string;
    environment: string;
    settings: string;
    editor: string;
    developer: string;
  };
  common: {
    active: string;
    livePreview: string;
    previewUi: string;
    sqliteActive: string;
    localChatReactions: string;
    copy: string;
    clear: string;
    delete: string;
    use: string;
    add: string;
    test: string;
    reset: string;
    resetAll: string;
  };
  chatSubtabs: {
    chat: string;
    display: string;
    apikey: string;
    memory: string;
    persona: string;
    reactions: string;
  };
  personaSubtabs: {
    identity: string;
    traits: string;
    speech: string;
    json: string;
  };
  labels: {
    uploadZip: string;
    uploadFolder: string;
    reloadModel: string;
    testConnection: string;
    testingConnection: string;
    exportBackup: string;
    importBackup: string;
    resetSettings: string;
    snapNow: string;
    copyLog: string;
    generatePrompt: string;
    copyJson: string;
    savePreset: string;
  };
  home: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    quickStartTitle: string;
    tutorialItems: Array<{ title: string; desc: string }>;
    shortcutsTitle: string;
    openLibraryBtn: string;
    openEditorBtn: string;
    openReactionsBtn: string;
    creditsTitle: string;
    creditsCreatorLabel: string;
    creditsRepoLabel: string;
    creditsStackLabel: string;
    creditsLicenseLabel: string;
    creditsLicenseText: string;
  };
  boot: {
    loadingConfig: string;
    preparingModel: string;
    ready: string;
    initializing: string;
    sqliteReady: string;
  };
  settingsPage: {
    subtitle: string;
    appearanceTitle: string;
    appearanceMeta: string;
    themeLabel: string;
    themeDesc: string;
    themeDark: string;
    themeLight: string;
    languageLabel: string;
    languageDesc: string;
    petWindowTitle: string;
    petWindowMeta: string;
    showPetLabel: string;
    showPetDesc: string;
    alwaysOnTopLabel: string;
    alwaysOnTopDesc: string;
    clickThroughLabel: string;
    clickThroughDesc: string;
    performanceTitle: string;
    actualFpsPrefix: string;
    waitingFps: string;
    fpsLabel: string;
    fpsDesc: string;
    fpsHints: { low: string; mid: string; high: string };
    autostartLabel: string;
    autostartDescTauri: string;
    autostartDescWeb: string;
    storageTitle: string;
    dbPathLabel: string;
    copyBtn: string;
    copiedBtn: string;
    dbSizeLabel: string;
    dbSizeUnknown: string;
    savedDataLabel: string;
    savedDataValue: string;
    exportBtn: string;
    exportBusyBtn: string;
    importBtn: string;
    dangerTitle: string;
    dangerDesc: string;
    resetBtn: string;
    resetConfirmBtn: string;
    cancelBtn: string;
    exitBtn: string;
    autostartOnToast: string;
    autostartOffToast: string;
    autostartErrToast: string;
    copyPathErrToast: string;
    fpsToastPrefix: string;
    mediaTitle: string;
    mediaMeta: string;
    mediaDetectLabel: string;
    mediaDetectDesc: string;
    mediaControlLabel: string;
    mediaControlDesc: string;
    mediaDetectOnToast: string;
    mediaDetectOffToast: string;
    mediaControlOnToast: string;
    mediaControlOffToast: string;
    appBridgeTitle: string;
    appBridgeMeta: string;
    appBridgeEnabledLabel: string;
    appBridgeEnabledDesc: string;
    appBridgeAllowCloseLabel: string;
    appBridgeAllowCloseDesc: string;
    appBridgeScanBtn: string;
    appBridgeScanningBtn: string;
    appBridgeSearchPlaceholder: string;
    appBridgeEmptyScan: string;
    appBridgeWebNotice: string;
    appBridgeSelectedCount: string;
    appBridgeAllowCloseShort: string;
    appBridgeOnToast: string;
    appBridgeOffToast: string;
    fsBridgeTitle: string;
    fsBridgeSelectedCount: string;
    fsBridgeEnabledLabel: string;
    fsBridgeEnabledDesc: string;
    fsBridgeWriteLabel: string;
    fsBridgeWriteDesc: string;
    fsBridgeDeleteLabel: string;
    fsBridgeDeleteDesc: string;
    fsBridgeAddBtn: string;
    fsBridgeEmpty: string;
    fsBridgeWebNotice: string;
    fsBridgeAllowWriteShort: string;
    fsBridgeAllowDeleteShort: string;
    fsBridgeRemoveBtn: string;
    fsBridgeOnToast: string;
    fsBridgeOffToast: string;
    lookupTitle: string;
    lookupMeta: string;
    lookupEnabledLabel: string;
    lookupEnabledDesc: string;
    lookupCacheOnlyLabel: string;
    lookupCacheOnlyDesc: string;
    lookupAnimeLabel: string;
    lookupGameLabel: string;
    lookupMusicLabel: string;
    lookupGeneralLabel: string;
    lookupSourceNone: string;
    lookupOnToast: string;
    lookupOffToast: string;
    lookupCustomHeading: string;
    lookupCustomCategoryPh: string;
    lookupCustomNamePh: string;
    lookupCustomUrlPh: string;
    lookupCustomPathPh: string;
    lookupCustomAddBtn: string;
    lookupCustomSaveBtn: string;
    lookupCustomCancelBtn: string;
    lookupCustomEditBtn: string;
    lookupCustomEmpty: string;
    lookupCustomRemoveBtn: string;
    activityTitle: string;
    activityMeta: string;
    activityEnabledLabel: string;
    activityEnabledDesc: string;
    activityIdleLabel: string;
    activityIdleDesc: string;
    activityBlacklistHeading: string;
    activityBlacklistPh: string;
    activityBlacklistAddBtn: string;
    activityBlacklistHint: string;
    activityOnToast: string;
    activityOffToast: string;
    timerBridgeTitle: string;
    timerBridgeActiveCount: string;
    timerBridgeEnabledLabel: string;
    timerBridgeEnabledDesc: string;
    timerBridgeModifyLabel: string;
    timerBridgeModifyDesc: string;
    timerBridgeOnToast: string;
    timerBridgeOffToast: string;
    clipboardTitle: string;
    clipboardMeta: string;
    clipboardEnabledLabel: string;
    clipboardEnabledDesc: string;
    clipboardRedactLabel: string;
    clipboardRedactDesc: string;
    clipboardOnToast: string;
    clipboardOffToast: string;
    noteBridgeTitle: string;
    noteBridgeMeta: string;
    noteBridgeEnabledLabel: string;
    noteBridgeEnabledDesc: string;
    noteBridgeDeleteLabel: string;
    noteBridgeDeleteDesc: string;
    noteBridgeOnToast: string;
    noteBridgeOffToast: string;
    systemStatsTitle: string;
    systemStatsMeta: string;
    systemStatsEnabledLabel: string;
    systemStatsEnabledDesc: string;
    systemStatsBatteryWarnLabel: string;
    systemStatsBatteryWarnDesc: string;
    systemStatsOnToast: string;
    systemStatsOffToast: string;
    screenBridgeTitle: string;
    screenBridgeMeta: string;
    screenBridgeEnabledLabel: string;
    screenBridgeEnabledDesc: string;
    screenBridgeBlacklistLabel: string;
    screenBridgeBlacklistDesc: string;
    screenBridgeOnToast: string;
    screenBridgeOffToast: string;
  };
  developer: {
    heading: string;
    description: string;
    exportLog: string;
    clear: string;
    allLevels: string;
    allCategories: string;
    allSources: string;
    searchPlaceholder: string;
    autoScroll: string;
    emptyAll: string;
    emptyFiltered: string;
    copiedToast: string;
    copyErrorToast: string;
    exportedToast: string;
    clearedToast: string;
  };
  tabs: {
    library: {
      activeTitle: string;
      uploadTitle: string;
      uploadDesc: string;
      scaleLabel: string;
      opacityLabel: string;
      trackingLabel: string;
      resetDisplay: string;
    };
    animation: {
      modesTitle: string;
      modesDesc: string;
      normalReset: string;
      motionsTitle: string;
      motionsDesc: string;
      autoTitle: string;
      autoModeLabel: string;
      autoModeDesc: string;
    };
    chat: {
      talkWith: string;
      newChat: string;
      inputPlaceholder: string;
      send: string;
      mockMethodTitle: string;
      useLangLabel: string;
      translateToLabel: string;
    };
    voice: {
      ttsEngine: string;
      speechSpeed: string;
      speechPitch: string;
      testLipSync: string;
    };
    environment: {
      autoHideTitle: string;
      autoHideDesc: string;
      snapTaskbarTitle: string;
      snapTaskbarDesc: string;
      lastPosLabel: string;
      windStrengthLabel: string;
    };
    editor: {
      metadataTitle: string;
      activeCharacter: string;
      manifest: string;
      modelFormat: string;
      runtimeCore: string;
      expressionCount: string;
      motionCount: string;
      paramCount: string;
      registeredUnit: string;
      paramUnit: string;
      testerTitle: string;
      testerDesc: string;
      searchParamPlaceholder: string;
    };
  };
}

const TRANSLATIONS: Record<AppLanguage, UiTranslations> = {
  Indonesia: {
    topbar: {
      characterLabel: "Karakter:",
      showCharacter: "Tampilkan karakter",
      alwaysOnTop: "Selalu di atas jendela lain",
      reopenCharacter: "Buka Karakter",
      updates: "Pembaruan",
    },
    nav: {
      home: "Beranda",
      library: "Character Library",
      animation: "Animasi",
      persona: "Persona & Sifat",
      chat: "Chat",
      voice: "Voice & Lip Sync",
      environment: "Environment",
      settings: "Settings",
      editor: "Live2D Editor",
      developer: "Developer",
    },
    petOverlay: {
      inputPlaceholder: "Tulis pesan ke karakter...",
      reminderOk: "Oke!",
    },
    sections: {
      home: "Beranda & Panduan",
      library: "Character Library",
      animation: "Animasi & Ekspresi",
      persona: "Persona & Sifat Karakter",
      chat: "Chat & AI Companion",
      voice: "Voice & Lip Sync",
      environment: "Environment & Integrasi Desktop",
      settings: "Pengaturan & Backup SQLite",
      editor: "Live2D Editor & Blueprint",
      developer: "Developer Terminal Log",
    },
    common: {
      active: "Aktif",
      livePreview: "Live Preview",
      previewUi: "Preview UI",
      sqliteActive: "SQLite Aktif",
      localChatReactions: "Chat Lokal + Reaksi",
      copy: "Salin",
      clear: "Bersihkan",
      delete: "Hapus",
      use: "Pakai",
      add: "+ Tambah",
      test: "Tes",
      reset: "Reset",
      resetAll: "Reset Semua",
    },
    chatSubtabs: {
      chat: "Chat",
      display: "Tampilan",
      apikey: "API Key",
      memory: "Memori",
      persona: "Persona",
      reactions: "Reaksi",
    },
    personaSubtabs: {
      identity: "Identitas & Preset",
      traits: "Sifat & Trigger",
      speech: "Gaya Bicara & Dialog",
      json: "Prompt & JSON Payload",
    },
    labels: {
      uploadZip: "Upload ZIP",
      uploadFolder: "Upload Folder",
      reloadModel: "Muat Ulang Model",
      testConnection: "Tes Koneksi",
      testingConnection: "Menguji koneksi...",
      exportBackup: "Export Backup (.db / .json)",
      importBackup: "Import Backup",
      resetSettings: "Reset Pengaturan",
      snapNow: "Snap Sekarang",
      copyLog: "Salin Log",
      generatePrompt: "Generate dari Payload",
      copyJson: "Salin JSON",
      savePreset: "+ Simpan Preset",
    },
    home: {
      welcomeTitle: "Hai, Selamat Datang di Ruriru Companion!",
      welcomeSubtitle:
        "Desktop pet Live2D (Cubism 3/4/5) yang ringan dan ekspresif. Dibangun pakai Tauri v2 + PIXI.js dengan Control Center terpisah dan SQLite terenkripsi.",
      quickStartTitle: "Cara Pakai & Kontrol Cepat",
      tutorialItems: [
        {
          title: "1. Pindah & Reaksi Arah (Klik-Kiri Geser)",
          desc: "Klik-kiri lalu geser karakter ke atas, bawah, kiri, atau kanan buat mindahin posisinya sambil lihat reaksi kagetnya.",
        },
        {
          title: "2. Elus-Elus Karakter (Klik-Kanan Geser)",
          desc: "Tahan klik-kanan lalu gosok bolak-balik di karakter buat ngelus kepalanya tanpa bikin jendelanya ikut geser.",
        },
        {
          title: "3. Pegang Tahan & Klik Sapa",
          desc: "Klik biasa buat ganti ekspresi acak, atau tahan klik ~0.5 detik tanpa digeser biar karakter bereaksi malu.",
        },
        {
          title: "4. Pengingat Istirahat, Minum & Custom",
          desc: "Masuk ke Chat → Reaksi buat pasang timer pengingat. Bubble-nya bakal muncul beda warna biar langsung ketahuan.",
        },
        {
          title: "5. Live2D Editor & Tes Parameter",
          desc: "Scroll mouse buat zoom, geser buat pindah posisi preview, cek ekspresi, dan coba slider parameter Cubism langsung.",
        },
        {
          title: "6. API Key Aman & Terminal Log",
          desc: "API key dikunci pakai AES-256-GCM di SQLite. Kalau ada error API atau model, cek aja langsung di tab Developer.",
        },
      ],
      shortcutsTitle: "Akses Cepat",
      openLibraryBtn: "Pilih / Upload Model",
      openEditorBtn: "Buka Live2D Editor",
      openReactionsBtn: "Atur Reaksi & Timer",
      creditsTitle: "Tentang & Sumber Kode",
      creditsCreatorLabel: "Dibuat oleh",
      creditsRepoLabel: "Repositori GitHub",
      creditsStackLabel: "Teknologi",
      creditsLicenseLabel: "Lisensi & SDK",
      creditsLicenseText:
        "Open-source di bawah lisensi MIT. Live2D Cubism SDK Core mengikuti lisensi resmi Live2D Inc.",
    },
    boot: {
      loadingConfig: "Memuat konfigurasi lokal...",
      preparingModel: "Menyiapkan model",
      ready: "Control Center siap",
      initializing: "Inisialisasi",
      sqliteReady: "SQLite siap",
    },
    settingsPage: {
      subtitle:
        "Atur perilaku jendela karakter, performa render, tampilan Control Center, dan cadangan data lokal.",
      appearanceTitle: "Tampilan & Bahasa",
      appearanceMeta: "Control Center",
      themeLabel: "Tema Antarmuka",
      themeDesc:
        "Mengubah tampilan dashboard tanpa memengaruhi transparansi jendela karakter.",
      themeDark: "Gelap",
      themeLight: "Terang",
      languageLabel: "Bahasa Antarmuka",
      languageDesc:
        "Diterapkan langsung pada navigasi, kontrol utama, dan seluruh tab Control Center.",
      petWindowTitle: "Perilaku Window Karakter",
      petWindowMeta: "Sinkron langsung",
      showPetLabel: "Tampilkan Karakter di Desktop",
      showPetDesc: "Sembunyikan sementara jendela karakter tanpa menutup aplikasi.",
      alwaysOnTopLabel: "Selalu di Atas (Always on Top)",
      alwaysOnTopDesc: "Jaga karakter tetap terlihat di atas jendela aplikasi lain.",
      clickThroughLabel: "Mode Tembus Klik (Click-Through)",
      clickThroughDesc:
        "Klik pada karakter diteruskan ke jendela di belakangnya. Nonaktifkan kembali dari sini atau System Tray.",
      performanceTitle: "Performa & Sistem",
      actualFpsPrefix: "Aktual:",
      waitingFps: "Menunggu",
      fpsLabel: "Batas Frame Rate (Target FPS)",
      fpsDesc:
        "Membatasi PIXI ticker untuk menyeimbangkan kehalusan animasi dan beban GPU.",
      fpsHints: { low: "Hemat daya", mid: "Standar", high: "Halus" },
      autostartLabel: "Jalankan Otomatis Saat Login OS",
      autostartDescTauri:
        "Mendaftarkan aplikasi di startup sistem operasi (Windows Registry / Linux autostart).",
      autostartDescWeb: "Hanya tersedia saat dijalankan sebagai aplikasi desktop Tauri.",
      storageTitle: "Penyimpanan & Cadangan Data",
      dbPathLabel: "Lokasi Berkas",
      copyBtn: "Salin",
      copiedBtn: "Tersalin",
      dbSizeLabel: "Ukuran Berkas",
      dbSizeUnknown: "Belum terbaca",
      savedDataLabel: "Isi Tersimpan",
      savedDataValue: "model custom, pesan",
      exportBtn: "Export Cadangan (.db / .json)",
      exportBusyBtn: "Memproses...",
      importBtn: "Import & Pulihkan",
      dangerTitle: "Reset Pengaturan atau Keluar",
      dangerDesc:
        "Reset mengembalikan konfigurasi ke bawaan dan menghapus daftar model custom dari sesi aktif.",
      resetBtn: "Reset ke Bawaan",
      resetConfirmBtn: "Ya, Reset Sekarang",
      cancelBtn: "Batal",
      exitBtn: "Keluar Aplikasi",
      autostartOnToast: "Autostart saat login OS diaktifkan",
      autostartOffToast: "Autostart saat login OS dinonaktifkan",
      autostartErrToast: "Gagal mengubah autostart",
      copyPathErrToast: "Gagal menyalin lokasi database",
      fpsToastPrefix: "Target frame rate diatur ke",
      mediaTitle: "Izin Media & Musik (Pipeline)",
      mediaMeta: "media-bridge",
      mediaDetectLabel: "Izinkan Deteksi Lagu (Baca Metadata)",
      mediaDetectDesc:
        "Mengizinkan companion membaca judul & artis lagu yang sedang diputar (hanya baca, tanpa kontrol).",
      mediaControlLabel: "Izinkan AI Mengontrol Musik (Play / Pause / Next / Prev)",
      mediaControlDesc:
        "Mengizinkan AI menjalankan perintah kontrol pemutar musik saat kamu memintanya (memerlukan izin deteksi).",
      mediaDetectOnToast: "Deteksi metadata lagu diizinkan",
      mediaDetectOffToast: "Deteksi metadata lagu dinonaktifkan",
      mediaControlOnToast: "Kontrol musik oleh AI diizinkan",
      mediaControlOffToast: "Kontrol musik oleh AI dinonaktifkan",
      appBridgeTitle: "Izin Aplikasi (App Bridge)",
      appBridgeMeta: "app-bridge",
      appBridgeEnabledLabel: "Izinkan AI Membuka Aplikasi Terpilih",
      appBridgeEnabledDesc:
        "AI hanya dapat mengakses aplikasi yang kamu centang di daftar di bawah (tanpa exec bebas).",
      appBridgeAllowCloseLabel: "Izinkan AI Menutup Aplikasi",
      appBridgeAllowCloseDesc:
        "Mengizinkan AI menutup aplikasi (graceful close) untuk aplikasi yang ditandai boleh ditutup.",
      appBridgeScanBtn: "Scan Aplikasi Terpasang",
      appBridgeScanningBtn: "Memindai...",
      appBridgeSearchPlaceholder: "Cari aplikasi (mis. Spotify, Discord)...",
      appBridgeEmptyScan: "Klik 'Scan Aplikasi Terpasang' untuk memuat daftar aplikasi di OS.",
      appBridgeWebNotice: "Pemindaian aplikasi OS hanya tersedia di aplikasi desktop Tauri.",
      appBridgeSelectedCount: "aplikasi diizinkan",
      appBridgeAllowCloseShort: "Boleh Tutup",
      appBridgeOnToast: "App Bridge diaktifkan",
      appBridgeOffToast: "App Bridge dinonaktifkan",
      fsBridgeTitle: "Izin File & Folder (File Bridge)",
      fsBridgeSelectedCount: "folder sandbox",
      fsBridgeEnabledLabel: "Izinkan AI Membaca & Membuka Folder Sandbox",
      fsBridgeEnabledDesc:
        "AI hanya dapat melihat isi dan membaca file teks di dalam folder yang kamu pilih di bawah.",
      fsBridgeWriteLabel: "Izinkan Buat, Edit & Rename File",
      fsBridgeWriteDesc:
        "Mengizinkan AI membuat folder, mengedit file teks, atau mengganti nama di folder yang ditandai.",
      fsBridgeDeleteLabel: "Izinkan Hapus ke Trash / Recycle Bin",
      fsBridgeDeleteDesc:
        "Tidak pernah menghapus permanen; memindahkan ke Trash OS untuk folder yang ditandai.",
      fsBridgeAddBtn: "+ Tambah Folder Izin",
      fsBridgeEmpty: "Belum ada folder izin. Klik '+ Tambah Folder Izin' untuk memilih folder.",
      fsBridgeWebNotice: "Pemilih folder OS hanya tersedia di aplikasi desktop Tauri.",
      fsBridgeAllowWriteShort: "Tulis",
      fsBridgeAllowDeleteShort: "Trash",
      fsBridgeRemoveBtn: "Hapus",
      fsBridgeOnToast: "File Bridge diaktifkan",
      fsBridgeOffToast: "File Bridge dinonaktifkan",
      lookupTitle: "Izin Lookup Konten (Search Allowance)",
      lookupMeta: "lookup-bridge",
      lookupEnabledLabel: "Izinkan AI Mencari Info Anime / Game / Musik",
      lookupEnabledDesc:
        "Memakai cache lokal 30 hari agar jarang hit internet; AI hanya boleh akses sumber yang dipilih.",
      lookupCacheOnlyLabel: "Mode Hemat (Hanya Cache Lokal)",
      lookupCacheOnlyDesc:
        "Jika aktif, AI hanya membaca cache yang sudah tersimpan tanpa menyentuh internet sama sekali.",
      lookupAnimeLabel: "Sumber Anime / Film",
      lookupGameLabel: "Sumber Game",
      lookupMusicLabel: "Sumber Musik",
      lookupGeneralLabel: "Sumber Umum",
      lookupSourceNone: "Nonaktif (Blokir)",
      lookupOnToast: "Lookup Konten diaktifkan",
      lookupOffToast: "Lookup Konten dinonaktifkan",
      lookupCustomHeading: "Custom API Plugin (Topik & API Pribadi)",
      lookupCustomCategoryPh: "Kategori (mis. resep, anime)",
      lookupCustomNamePh: "Nama Plugin (mis. API Resep)",
      lookupCustomUrlPh: "URL Template (mis. https://api.kamu/resep?q={query})",
      lookupCustomPathPh: "JSON Field opsional (mis. data.0.summary)",
      lookupCustomAddBtn: "+ Tambah API",
      lookupCustomSaveBtn: "Simpan Perubahan",
      lookupCustomCancelBtn: "Batal",
      lookupCustomEditBtn: "Edit",
      lookupCustomEmpty: "Belum ada Custom API. Tambahkan kategori sendiri seperti 'resep' atau ganti API bawaan.",
      lookupCustomRemoveBtn: "Hapus",
      activityTitle: "Izin Aktivitas Desktop (Activity Bridge)",
      activityMeta: "activity-bridge",
      activityEnabledLabel: "Izinkan AI Membaca Jendela Aktif",
      activityEnabledDesc:
        "Membaca nama aplikasi & judul jendela yang sedang fokus (jendela hidden/private otomatis disensor).",
      activityIdleLabel: "Izinkan Celetukan Saat Idle",
      activityIdleDesc:
        "Mengizinkan AI menyapa/berkomentar singkat saat kamu sedang diam/nonton/main tanpa chat.",
      activityBlacklistHeading: "Privacy Blacklist (Kata Kunci Jendela yang Disensor)",
      activityBlacklistPh: "Tambah kata kunci (mis. bank, whatsapp, discord)...",
      activityBlacklistAddBtn: "+ Tambah",
      activityBlacklistHint:
        "Password manager, mode Incognito/Private, dan jendela hidden selalu disensor otomatis.",
      activityOnToast: "Activity Bridge diaktifkan",
      activityOffToast: "Activity Bridge dinonaktifkan",
      timerBridgeTitle: "Izin Timer & Pengingat (Timer Bridge)",
      timerBridgeActiveCount: "timer aktif",
      timerBridgeEnabledLabel: "Izinkan AI Melihat Daftar Timer & Pengingat",
      timerBridgeEnabledDesc:
        "Mengizinkan AI membaca status pengingat istirahat, minum, dan timer custom yang ada.",
      timerBridgeModifyLabel: "Izinkan AI Membuat / Mengubah / Menghapus Timer",
      timerBridgeModifyDesc:
        "Mengizinkan AI menyetel timer baru atau menyalakan/mematikan pengingat saat diminta.",
      timerBridgeOnToast: "Timer Bridge diaktifkan",
      timerBridgeOffToast: "Timer Bridge dinonaktifkan",
      clipboardTitle: "Izin Clipboard (Clipboard Bridge)",
      clipboardMeta: "clipboard-bridge",
      clipboardEnabledLabel: "Izinkan AI Membaca Clipboard (On-Demand)",
      clipboardEnabledDesc:
        "Hanya membaca teks yang baru kamu copy saat kamu memintanya (tidak pernah polling otomatis).",
      clipboardRedactLabel: "Sensor Otomatis API Key / Token / Private Key",
      clipboardRedactDesc:
        "Menyensor isi clipboard secara lokal jika terdeteksi pola secret, token JWT, atau private key.",
      clipboardOnToast: "Clipboard Bridge diaktifkan",
      clipboardOffToast: "Clipboard Bridge dinonaktifkan",
      noteBridgeTitle: "Izin Catatan Cepat (Note Bridge)",
      noteBridgeMeta: "ruriru.db",
      noteBridgeEnabledLabel: "Izinkan AI Membaca & Menyimpan Catatan",
      noteBridgeEnabledDesc:
        "Menyimpan catatan cepat di database internal ruriru.db (tanpa akses file luar).",
      noteBridgeDeleteLabel: "Izinkan AI Menghapus Catatan",
      noteBridgeDeleteDesc:
        "Mengizinkan AI menghapus catatan yang ada di database saat kamu memintanya.",
      noteBridgeOnToast: "Note Bridge diaktifkan",
      noteBridgeOffToast: "Note Bridge dinonaktifkan",
      systemStatsTitle: "Izin Status Sistem (System Stats Bridge)",
      systemStatsMeta: "read-only",
      systemStatsEnabledLabel: "Izinkan AI Membaca Status CPU, RAM & Baterai",
      systemStatsEnabledDesc:
        "100% read-only; hanya membaca pemakaian RAM, beban CPU, dan persentase baterai.",
      systemStatsBatteryWarnLabel: "Izinkan Peringatan Baterai Lemah (< 20%)",
      systemStatsBatteryWarnDesc:
        "Mengizinkan Ruriru mengingatkan untuk mencolokkan charger saat baterai laptop hampir habis.",
      systemStatsOnToast: "System Stats Bridge diaktifkan",
      systemStatsOffToast: "System Stats Bridge dinonaktifkan",
      screenBridgeTitle: "Izin Tangkap Layar (Screen Bridge)",
      screenBridgeMeta: "on-demand",
      screenBridgeEnabledLabel: "Izinkan AI Mengambil Screenshot Layar (On-Demand)",
      screenBridgeEnabledDesc:
        "Hanya mengambil screenshot saat kamu meminta (untuk Vision LLM) lalu langsung dihapus.",
      screenBridgeBlacklistLabel: "Patuhi Privacy Blacklist Sebelum Tangkap Layar",
      screenBridgeBlacklistDesc:
        "Otomatis membatalkan screenshot jika jendela aktif termasuk password manager / incognito / blacklist.",
      screenBridgeOnToast: "Screen Bridge diaktifkan",
      screenBridgeOffToast: "Screen Bridge dinonaktifkan",
    },
    developer: {
      heading: "Aktivitas & Diagnostik Sistem",
      description:
        "Mencatat aktivitas Model Live2D, Tes Koneksi API Key, TTS, SQLite, dan sistem secara real-time untuk debugging.",
      exportLog: "Export .log",
      clear: "Bersihkan",
      allLevels: "Semua",
      allCategories: "Semua Kategori",
      allSources: "Semua Sumber",
      searchPlaceholder: "Cari pesan atau detail...",
      autoScroll: "Auto-scroll",
      emptyAll: "Belum ada aktivitas log yang tercatat.",
      emptyFiltered: "Tidak ada log yang cocok dengan filter.",
      copiedToast: "Log terminal disalin ke clipboard",
      copyErrorToast: "Gagal menyalin ke clipboard",
      exportedToast: "File log berhasil diekspor",
      clearedToast: "Terminal log dibersihkan",
    },
    tabs: {
      library: {
        activeTitle: "Model Aktif",
        uploadTitle: "Upload Model Live2D Custom",
        uploadDesc:
          "Pilih file .zip atau folder model Cubism 3/4/5 (*.model3.json) untuk ditambahkan ke daftar karakter.",
        scaleLabel: "Skala Karakter",
        opacityLabel: "Opasitas Bar & Bubble",
        trackingLabel: "Sensitivitas Tracking",
        resetDisplay: "Reset Tampilan",
      },
      animation: {
        modesTitle: "Mode & Properti Karakter",
        modesDesc:
          "Ganti pose, properti (seperti bantal / tongkat bendera), atau ekspresi karakter secara langsung.",
        normalReset: "Normal (Reset)",
        motionsTitle: "Putar Animasi / Motion",
        motionsDesc: "Klik untuk memutar animasi gerak Live2D secara langsung pada karakter.",
        autoTitle: "Pengaturan Mode Otomatis",
        autoModeLabel: "Otomatis Ganti Mode (Idle & Klik)",
        autoModeDesc:
          "Matikan untuk mengunci mode pilihan dari Dashboard (misal tetap bawa bantal atau tongkat).",
      },
      chat: {
        talkWith: "Bicara dengan",
        newChat: "Chat Baru",
        inputPlaceholder: "Tanyakan sesuatu...",
        send: "Kirim",
        mockMethodTitle: "Bahasa & Terjemahan",
        useLangLabel: "Gunakan bahasa & terjemahan",
        translateToLabel: "Terjemahkan ke bahasa:",
      },
      voice: {
        ttsEngine: "TTS Engine",
        speechSpeed: "Kecepatan Bicara",
        speechPitch: "Pitch Suara",
        testLipSync: "Tes Lip-Sync di Karakter",
      },
      environment: {
        autoHideTitle: "Auto-Hide saat Fullscreen Game / Video",
        autoHideDesc: "Menyembunyikan pet otomatis ketika aplikasi fullscreen aktif.",
        snapTaskbarTitle: "Snap ke Taskbar Windows",
        snapTaskbarDesc:
          "Karakter otomatis berdiri tepat di atas taskbar (Windows/macOS; Wayland mengikuti compositor).",
        lastPosLabel: "Posisi Terakhir Pet:",
        windStrengthLabel: "Physics Wind Strength (Mock)",
      },
      editor: {
        metadataTitle: "Metadata Model Aktif",
        activeCharacter: "Karakter Aktif",
        manifest: "Manifest",
        modelFormat: "Format Model",
        runtimeCore: "Runtime Core",
        expressionCount: "Jumlah Ekspresi",
        motionCount: "Jumlah Motion",
        paramCount: "Parameter Cubism Terdeteksi",
        registeredUnit: "terdaftar",
        paramUnit: "parameter",
        testerTitle: "Live2D Parameter Tester",
        testerDesc:
          "Uji parameter Cubism asli model aktif secara langsung. Nilai override dipertahankan di atas tracking/idle hingga di-reset.",
        searchParamPlaceholder: "Cari ID atau nama parameter...",
      },
    },
  },
  English: {
    topbar: {
      characterLabel: "Character:",
      showCharacter: "Show character",
      alwaysOnTop: "Always on top",
      reopenCharacter: "Reopen Pet",
      updates: "Updates",
    },
    nav: {
      home: "Home",
      library: "Character Library",
      animation: "Animation",
      persona: "Persona & Traits",
      chat: "Chat",
      voice: "Voice & Lip Sync",
      environment: "Environment",
      settings: "Settings",
      editor: "Live2D Editor",
      developer: "Developer",
    },
    petOverlay: {
      inputPlaceholder: "Type a message to companion...",
      reminderOk: "Got it!",
    },
    sections: {
      home: "Home & Guide",
      library: "Character Library",
      animation: "Animation & Expressions",
      persona: "Persona & Traits",
      chat: "Chat & AI Companion",
      voice: "Voice & Lip Sync",
      environment: "Environment & Desktop Integration",
      settings: "Settings & SQLite Backup",
      editor: "Live2D Editor & Blueprint",
      developer: "Developer Terminal Log",
    },
    common: {
      active: "Active",
      livePreview: "Live Preview",
      previewUi: "Preview UI",
      sqliteActive: "SQLite Active",
      localChatReactions: "Local Chat + Reactions",
      copy: "Copy",
      clear: "Clear",
      delete: "Delete",
      use: "Use",
      add: "+ Add",
      test: "Test",
      reset: "Reset",
      resetAll: "Reset All",
    },
    chatSubtabs: {
      chat: "Chat",
      display: "Display",
      apikey: "API Key",
      memory: "Memory",
      persona: "Persona",
      reactions: "Reactions",
    },
    personaSubtabs: {
      identity: "Identity & Presets",
      traits: "Traits & Triggers",
      speech: "Speech & Dialogue",
      json: "Prompt & JSON Payload",
    },
    labels: {
      uploadZip: "Upload ZIP",
      uploadFolder: "Upload Folder",
      reloadModel: "Reload Model",
      testConnection: "Test Connection",
      testingConnection: "Testing...",
      exportBackup: "Export Backup (.db / .json)",
      importBackup: "Import Backup",
      resetSettings: "Reset Settings",
      snapNow: "Snap Now",
      copyLog: "Copy Log",
      generatePrompt: "Generate from Payload",
      copyJson: "Copy JSON",
      savePreset: "+ Save Preset",
    },
    home: {
      welcomeTitle: "Welcome to Ruriru Companion",
      welcomeSubtitle:
        "Lightweight Live2D (Cubism 3/4/5) desktop pet powered by Tauri v2 + PIXI.js with a separate Control Center and encrypted SQLite storage.",
      quickStartTitle: "Quick-Start Guide & Controls",
      tutorialItems: [
        {
          title: "1. Move & Directional Reaction (Left-Click Drag)",
          desc: "Left-click and drag the character up, down, left, or right to reposition and trigger directional reactions.",
        },
        {
          title: "2. Pet / Stroke (Right-Click Drag)",
          desc: "Hold right-click and rub back and forth on the character without moving the window to trigger petting reactions.",
        },
        {
          title: "3. Hold & Tap Greetings",
          desc: "Click once for a random expression/greeting, or press and hold for ~0.5s without dragging for a hold reaction.",
        },
        {
          title: "4. Rest, Water & Custom Reminders",
          desc: "Open Chat → Reactions to enable scheduled reminder timers with a distinct amber reminder bubble.",
        },
        {
          title: "5. Live2D Editor & Parameter Tester",
          desc: "Open Live2D Editor to mouse-wheel zoom, drag-pan, test expressions/attributes, and tweak Cubism parameters live.",
        },
        {
          title: "6. Encrypted API Keys & Developer Log",
          desc: "API keys are encrypted with AES-256-GCM in SQLite. Use the Developer tab anytime to inspect Model, API, and DB logs.",
        },
      ],
      shortcutsTitle: "Quick Actions",
      openLibraryBtn: "Browse / Upload Models",
      openEditorBtn: "Open Live2D Editor",
      openReactionsBtn: "Reactions & Timers",
      creditsTitle: "About & Credits",
      creditsCreatorLabel: "Creator & Developer",
      creditsRepoLabel: "GitHub Repository",
      creditsStackLabel: "Core Stack",
      creditsLicenseLabel: "License & Assets",
      creditsLicenseText:
        "Released under the MIT License. Live2D Cubism SDK Core remains subject to Live2D Inc.'s official license.",
    },
    boot: {
      loadingConfig: "Loading local configuration...",
      preparingModel: "Preparing model",
      ready: "Control Center ready",
      initializing: "Initializing",
      sqliteReady: "SQLite ready",
    },
    settingsPage: {
      subtitle:
        "Configure character window behavior, render performance, Control Center appearance, and local backups.",
      appearanceTitle: "Appearance & Language",
      appearanceMeta: "Control Center",
      themeLabel: "Interface Theme",
      themeDesc:
        "Switches the dashboard appearance without affecting the transparent character window.",
      themeDark: "Dark",
      themeLight: "Light",
      languageLabel: "Interface Language",
      languageDesc:
        "Applied immediately across navigation, primary controls, and Control Center tabs.",
      petWindowTitle: "Character Window Behavior",
      petWindowMeta: "Live sync",
      showPetLabel: "Show Character on Desktop",
      showPetDesc: "Temporarily hide the character window without closing the application.",
      alwaysOnTopLabel: "Always on Top",
      alwaysOnTopDesc: "Keep the character visible above other application windows.",
      clickThroughLabel: "Click-Through Mode",
      clickThroughDesc:
        "Mouse clicks pass through the character to windows behind it. Disable again from here or System Tray.",
      performanceTitle: "Performance & System",
      actualFpsPrefix: "Actual:",
      waitingFps: "Waiting",
      fpsLabel: "Frame Rate Limit (Target FPS)",
      fpsDesc:
        "Caps the PIXI ticker to balance animation smoothness and GPU usage.",
      fpsHints: { low: "Power saver", mid: "Standard", high: "Smooth" },
      autostartLabel: "Launch Automatically on OS Login",
      autostartDescTauri:
        "Registers the app in OS startup (Windows Registry / Linux autostart).",
      autostartDescWeb: "Only available when running as a Tauri desktop application.",
      storageTitle: "Storage & Data Backup",
      dbPathLabel: "Database File Path",
      copyBtn: "Copy",
      copiedBtn: "Copied",
      dbSizeLabel: "File Size",
      dbSizeUnknown: "Not loaded",
      savedDataLabel: "Stored Data",
      savedDataValue: "custom models, messages",
      exportBtn: "Export Backup (.db / .json)",
      exportBusyBtn: "Processing...",
      importBtn: "Import & Restore",
      dangerTitle: "Reset Settings or Exit",
      dangerDesc:
        "Reset restores default settings and clears the active custom model list.",
      resetBtn: "Reset to Defaults",
      resetConfirmBtn: "Yes, Reset Now",
      cancelBtn: "Cancel",
      exitBtn: "Exit Application",
      autostartOnToast: "OS login autostart enabled",
      autostartOffToast: "OS login autostart disabled",
      autostartErrToast: "Failed to update autostart",
      copyPathErrToast: "Failed to copy database path",
      fpsToastPrefix: "Target frame rate set to",
      mediaTitle: "Media & Music Permissions (Pipeline)",
      mediaMeta: "media-bridge",
      mediaDetectLabel: "Allow Song Detection (Read Metadata)",
      mediaDetectDesc:
        "Allows the companion to read the currently playing track title and artist (read-only).",
      mediaControlLabel: "Allow AI Music Control (Play / Pause / Next / Prev)",
      mediaControlDesc:
        "Allows the AI to run playback control commands when you ask (requires song detection).",
      mediaDetectOnToast: "Song metadata detection allowed",
      mediaDetectOffToast: "Song metadata detection disabled",
      mediaControlOnToast: "AI music control allowed",
      mediaControlOffToast: "AI music control disabled",
      appBridgeTitle: "Application Permissions (App Bridge)",
      appBridgeMeta: "app-bridge",
      appBridgeEnabledLabel: "Allow AI to Open Selected Apps",
      appBridgeEnabledDesc:
        "The AI can only launch apps checked in the allowlist below (no arbitrary shell exec).",
      appBridgeAllowCloseLabel: "Allow AI to Close Apps",
      appBridgeAllowCloseDesc:
        "Allows the AI to gracefully close apps that also have 'Allow Close' enabled.",
      appBridgeScanBtn: "Scan Installed Apps",
      appBridgeScanningBtn: "Scanning...",
      appBridgeSearchPlaceholder: "Search apps (e.g. Spotify, Discord)...",
      appBridgeEmptyScan: "Click 'Scan Installed Apps' to load applications from your OS.",
      appBridgeWebNotice: "OS application scanning is only available in the Tauri desktop app.",
      appBridgeSelectedCount: "apps allowed",
      appBridgeAllowCloseShort: "Allow Close",
      appBridgeOnToast: "App Bridge enabled",
      appBridgeOffToast: "App Bridge disabled",
      fsBridgeTitle: "File & Folder Permissions (File Bridge)",
      fsBridgeSelectedCount: "sandbox folders",
      fsBridgeEnabledLabel: "Allow AI to Read & Open Sandbox Folders",
      fsBridgeEnabledDesc:
        "The AI can only list and read text files inside the folders you pick below.",
      fsBridgeWriteLabel: "Allow Create, Edit & Rename Files",
      fsBridgeWriteDesc:
        "Allows the AI to create folders, edit text files, or rename items in marked folders.",
      fsBridgeDeleteLabel: "Allow Move to OS Trash / Recycle Bin",
      fsBridgeDeleteDesc:
        "Never permanently deletes; moves items to OS Trash for marked folders.",
      fsBridgeAddBtn: "+ Add Allowed Folder",
      fsBridgeEmpty: "No allowed folders yet. Click '+ Add Allowed Folder' to pick one.",
      fsBridgeWebNotice: "OS folder picker is only available in the Tauri desktop app.",
      fsBridgeAllowWriteShort: "Write",
      fsBridgeAllowDeleteShort: "Trash",
      fsBridgeRemoveBtn: "Remove",
      fsBridgeOnToast: "File Bridge enabled",
      fsBridgeOffToast: "File Bridge disabled",
      lookupTitle: "Content Lookup Permissions (Search Allowance)",
      lookupMeta: "lookup-bridge",
      lookupEnabledLabel: "Allow AI to Look Up Anime / Game / Music Info",
      lookupEnabledDesc:
        "Uses a 30-day local cache to minimize internet requests; only selected sources are allowed.",
      lookupCacheOnlyLabel: "Offline Cache-Only Mode",
      lookupCacheOnlyDesc:
        "When enabled, only reads existing local cache and makes zero internet requests.",
      lookupAnimeLabel: "Anime / Movie Source",
      lookupGameLabel: "Game Source",
      lookupMusicLabel: "Music Source",
      lookupGeneralLabel: "General Source",
      lookupSourceNone: "Disabled (Block)",
      lookupOnToast: "Content Lookup enabled",
      lookupOffToast: "Content Lookup disabled",
      lookupCustomHeading: "Custom API Plugins (Your Own Topics & APIs)",
      lookupCustomCategoryPh: "Category (e.g. recipe, anime)",
      lookupCustomNamePh: "Plugin Name (e.g. Recipe API)",
      lookupCustomUrlPh: "URL Template (e.g. https://your-api/recipe?q={query})",
      lookupCustomPathPh: "Optional JSON Field (e.g. data.0.summary)",
      lookupCustomAddBtn: "+ Add API",
      lookupCustomSaveBtn: "Save Changes",
      lookupCustomCancelBtn: "Cancel",
      lookupCustomEditBtn: "Edit",
      lookupCustomEmpty: "No custom APIs yet. Add your own category like 'recipe' or override built-in APIs.",
      lookupCustomRemoveBtn: "Remove",
      activityTitle: "Desktop Activity Permissions (Activity Bridge)",
      activityMeta: "activity-bridge",
      activityEnabledLabel: "Allow AI to Read Active Window",
      activityEnabledDesc:
        "Reads focused app name and window title (hidden/private windows are always redacted).",
      activityIdleLabel: "Allow Idle Reactions",
      activityIdleDesc:
        "Allows the AI to make brief comments when you are idle/watching/gaming without chatting.",
      activityBlacklistHeading: "Privacy Blacklist (Redacted Window Keywords)",
      activityBlacklistPh: "Add keyword (e.g. bank, whatsapp, discord)...",
      activityBlacklistAddBtn: "+ Add",
      activityBlacklistHint:
        "Password managers, Incognito/Private modes, and hidden windows are always redacted.",
      activityOnToast: "Activity Bridge enabled",
      activityOffToast: "Activity Bridge disabled",
      timerBridgeTitle: "Timer & Reminder Permissions (Timer Bridge)",
      timerBridgeActiveCount: "active timers",
      timerBridgeEnabledLabel: "Allow AI to View Timers & Reminders",
      timerBridgeEnabledDesc:
        "Allows the AI to read your rest, water, and custom reminder schedules.",
      timerBridgeModifyLabel: "Allow AI to Create, Toggle & Remove Timers",
      timerBridgeModifyDesc:
        "Allows the AI to set new custom timers or toggle reminders when you ask.",
      timerBridgeOnToast: "Timer Bridge enabled",
      timerBridgeOffToast: "Timer Bridge disabled",
      clipboardTitle: "Clipboard Permissions (Clipboard Bridge)",
      clipboardMeta: "clipboard-bridge",
      clipboardEnabledLabel: "Allow AI to Read Clipboard (On-Demand)",
      clipboardEnabledDesc:
        "Reads copied text only when you explicitly ask (never polls in the background).",
      clipboardRedactLabel: "Auto-Redact API Keys / Tokens / Private Keys",
      clipboardRedactDesc:
        "Locally redacts clipboard text if secret keys, JWT/Bearer tokens, or private keys are detected.",
      clipboardOnToast: "Clipboard Bridge enabled",
      clipboardOffToast: "Clipboard Bridge disabled",
      noteBridgeTitle: "Quick Notes Permissions (Note Bridge)",
      noteBridgeMeta: "ruriru.db",
      noteBridgeEnabledLabel: "Allow AI to Read & Save Notes",
      noteBridgeEnabledDesc:
        "Stores quick notes in the internal ruriru.db SQLite database (no external files).",
      noteBridgeDeleteLabel: "Allow AI to Delete Notes",
      noteBridgeDeleteDesc:
        "Allows the AI to delete saved notes from the database when you ask.",
      noteBridgeOnToast: "Note Bridge enabled",
      noteBridgeOffToast: "Note Bridge disabled",
      systemStatsTitle: "System Stats Permissions (Read-Only)",
      systemStatsMeta: "read-only",
      systemStatsEnabledLabel: "Allow AI to Read CPU, RAM & Battery Status",
      systemStatsEnabledDesc:
        "100% read-only; reads RAM usage, CPU load, and battery percentage.",
      systemStatsBatteryWarnLabel: "Allow Low Battery Warnings (< 20%)",
      systemStatsBatteryWarnDesc:
        "Allows Ruriru to remind you to plug in your charger when battery gets low.",
      systemStatsOnToast: "System Stats Bridge enabled",
      systemStatsOffToast: "System Stats Bridge disabled",
      screenBridgeTitle: "Screen Capture Permissions (Screen Bridge)",
      screenBridgeMeta: "on-demand",
      screenBridgeEnabledLabel: "Allow AI to Capture Screen (On-Demand)",
      screenBridgeEnabledDesc:
        "Captures a single screenshot only when you ask (for Vision LLMs) and deletes it immediately.",
      screenBridgeBlacklistLabel: "Enforce Privacy Blacklist Before Capture",
      screenBridgeBlacklistDesc:
        "Automatically cancels capture if the active window matches password managers / incognito / blacklist.",
      screenBridgeOnToast: "Screen Bridge enabled",
      screenBridgeOffToast: "Screen Bridge disabled",
    },
    developer: {
      heading: "System Activity & Diagnostics",
      description:
        "Captures Live2D model events, API connection tests, TTS, SQLite, and system logs in real time.",
      exportLog: "Export .log",
      clear: "Clear",
      allLevels: "All",
      allCategories: "All Categories",
      allSources: "All Sources",
      searchPlaceholder: "Search messages or details...",
      autoScroll: "Auto-scroll",
      emptyAll: "No diagnostic logs recorded yet.",
      emptyFiltered: "No logs match the current filter.",
      copiedToast: "Terminal logs copied to clipboard",
      copyErrorToast: "Failed to copy to clipboard",
      exportedToast: "Log file exported",
      clearedToast: "Terminal logs cleared",
    },
    tabs: {
      library: {
        activeTitle: "Active Model",
        uploadTitle: "Upload Custom Live2D Model",
        uploadDesc:
          "Choose a .zip archive or Cubism 3/4/5 model folder (*.model3.json) to add to your roster.",
        scaleLabel: "Character Scale",
        opacityLabel: "Bar & Bubble Opacity",
        trackingLabel: "Tracking Sensitivity",
        resetDisplay: "Reset Display",
      },
      animation: {
        modesTitle: "Character Modes & Props",
        modesDesc:
          "Switch poses, props (such as pillow or flag staff), or expressions directly on the character.",
        normalReset: "Normal (Reset)",
        motionsTitle: "Play Animation / Motion",
        motionsDesc: "Click to trigger a Live2D motion directly on the character.",
        autoTitle: "Automatic Mode Settings",
        autoModeLabel: "Auto-Switch Mode (Idle & Click)",
        autoModeDesc:
          "Disable to lock the mode selected from the Dashboard (e.g. keep holding a prop).",
      },
      chat: {
        talkWith: "Talk with",
        newChat: "New Chat",
        inputPlaceholder: "Ask something...",
        send: "Send",
        mockMethodTitle: "Language & Translation",
        useLangLabel: "Use language & translation",
        translateToLabel: "Translate to:",
      },
      voice: {
        ttsEngine: "TTS Engine",
        speechSpeed: "Speech Speed",
        speechPitch: "Voice Pitch",
        testLipSync: "Test Lip-Sync on Character",
      },
      environment: {
        autoHideTitle: "Auto-Hide on Fullscreen Game / Video",
        autoHideDesc: "Automatically hides the pet while a fullscreen application is active.",
        snapTaskbarTitle: "Snap to Windows Taskbar",
        snapTaskbarDesc:
          "Places the character directly above the taskbar (Windows/macOS; Wayland follows compositor).",
        lastPosLabel: "Last Pet Position:",
        windStrengthLabel: "Physics Wind Strength (Mock)",
      },
      editor: {
        metadataTitle: "Active Model Metadata",
        activeCharacter: "Active Character",
        manifest: "Manifest",
        modelFormat: "Model Format",
        runtimeCore: "Runtime Core",
        expressionCount: "Expression Count",
        motionCount: "Motion Count",
        paramCount: "Detected Cubism Parameters",
        registeredUnit: "registered",
        paramUnit: "parameters",
        testerTitle: "Live2D Parameter Tester",
        testerDesc:
          "Test native Cubism parameters on the active model in real time. Overrides stay above tracking/idle until reset.",
        searchParamPlaceholder: "Search parameter ID or name...",
      },
    },
  },
  日本語: {
    topbar: {
      characterLabel: "キャラクター:",
      showCharacter: "キャラクターを表示",
      alwaysOnTop: "常に最前面に表示",
      reopenCharacter: "ペットを表示",
      updates: "更新情報",
    },
    nav: {
      home: "ホーム",
      library: "モデル一覧",
      animation: "アニメーション",
      persona: "ペルソナ設定",
      chat: "チャット",
      voice: "音声 & リップシンク",
      environment: "デスクトップ環境",
      settings: "設定 & バックアップ",
      editor: "Live2D エディタ",
      developer: "開発者ログ",
    },
    petOverlay: {
      inputPlaceholder: "キャラクターに話しかける...",
      reminderOk: "了解！",
    },
    sections: {
      home: "ホーム & 使い方ガイド",
      library: "キャラクターライブラリ",
      animation: "アニメーション & 表情",
      persona: "ペルソナ & 性格設定",
      chat: "チャット & AI 設定",
      voice: "音声 & リップシンク",
      environment: "デスクトップ連携",
      settings: "設定 & SQLite バックアップ",
      editor: "Live2D エディタ & プレビュー",
      developer: "開発者ターミナルログ",
    },
    common: {
      active: "有効",
      livePreview: "ライブプレビュー",
      previewUi: "プレビュー UI",
      sqliteActive: "SQLite 有効",
      localChatReactions: "ローカルチャット + 反応",
      copy: "コピー",
      clear: "クリア",
      delete: "削除",
      use: "適用",
      add: "+ 追加",
      test: "テスト",
      reset: "リセット",
      resetAll: "すべてリセット",
    },
    chatSubtabs: {
      chat: "チャット",
      display: "表示設定",
      apikey: "API キー",
      memory: "メモリ",
      persona: "ペルソナ",
      reactions: "リアクション",
    },
    personaSubtabs: {
      identity: "基本情報 & プリセット",
      traits: "性格 & トリガー",
      speech: "話し方 & 会話例",
      json: "プロンプト & JSON",
    },
    labels: {
      uploadZip: "ZIP を追加",
      uploadFolder: "フォルダを追加",
      reloadModel: "モデル再読込",
      testConnection: "接続テスト",
      testingConnection: "接続確認中...",
      exportBackup: "バックアップ書出 (.db / .json)",
      importBackup: "バックアップ読込",
      resetSettings: "設定をリセット",
      snapNow: "今すぐスナップ",
      copyLog: "ログをコピー",
      generatePrompt: "ペイロードから生成",
      copyJson: "JSON をコピー",
      savePreset: "+ プリセット保存",
    },
    home: {
      welcomeTitle: "Ruriru Companion へようこそ",
      welcomeSubtitle:
        "Tauri v2 + PIXI.js 製の軽量 Live2D (Cubism 3/4/5) デスクトップマスコット。暗号化 SQLite 保存対応。",
      quickStartTitle: "クイックガイド & 操作方法",
      tutorialItems: [
        {
          title: "1. 移動 & 方向リアクション（左ドラッグ）",
          desc: "左クリックで上下左右にドラッグすると、位置移動と同時にリアクションが表示されます。",
        },
        {
          title: "2. なでなで（右ドラッグ）",
          desc: "右クリックを押したまま左右にこすると、ウィンドウを動かさずに「なでなで」反応をトリガーできます。",
        },
        {
          title: "3. 長押し & タップ反応",
          desc: "クリックでランダム表情、動かさずに約0.5秒長押しすると長押しリアクションになります。",
        },
        {
          title: "4. 休憩・水分補給・カスタムリマインダー",
          desc: "「チャット → リアクション」から専用バブル付きのタイマー通知を設定できます。",
        },
        {
          title: "5. Live2D エディタ & パラメータテスト",
          desc: "ホイールでズーム、ドラッグで移動しながら表情や Cubism パラメータをリアルタイムに確認できます。",
        },
        {
          title: "6. APIキー暗号化 & 開発者ログ",
          desc: "APIキーは AES-256-GCM で SQLite に保存。開発者タブでモデルやAPI通信のログを確認できます。",
        },
      ],
      shortcutsTitle: "クイックアクセス",
      openLibraryBtn: "モデル選択 / 追加",
      openEditorBtn: "Live2D エディタ",
      openReactionsBtn: "リアクション & タイマー",
      creditsTitle: "クレジット & 情報",
      creditsCreatorLabel: "制作・開発",
      creditsRepoLabel: "GitHub リポジトリ",
      creditsStackLabel: "使用技術",
      creditsLicenseLabel: "ライセンス",
      creditsLicenseText:
        "MIT ライセンスで公開。Live2D Cubism SDK Core は Live2D Inc. のライセンスに準拠します。",
    },
    boot: {
      loadingConfig: "ローカル設定を読み込み中...",
      preparingModel: "モデルを準備中",
      ready: "Control Center 準備完了",
      initializing: "初期化中",
      sqliteReady: "SQLite 準備完了",
    },
    settingsPage: {
      subtitle:
        "キャラクターウィンドウの動作、描画パフォーマンス、表示テーマ、ローカルバックアップを設定します。",
      appearanceTitle: "表示とランゲージ",
      appearanceMeta: "Control Center",
      themeLabel: "UI テーマ",
      themeDesc:
        "透過キャラクターウィンドウには影響せず、管理画面の配色のみを切り替えます。",
      themeDark: "ダーク",
      themeLight: "ライト",
      languageLabel: "表示言語",
      languageDesc: "ナビゲーションや各タブの表示に即時反映されます。",
      petWindowTitle: "キャラクターウィンドウ動作",
      petWindowMeta: "リアルタイム同期",
      showPetLabel: "デスクトップに表示",
      showPetDesc: "アプリを終了せずにキャラクターを一時的に非表示にします。",
      alwaysOnTopLabel: "常に最前面に表示",
      alwaysOnTopDesc: "他のウィンドウより手前にキャラクターを固定します。",
      clickThroughLabel: "クリックスルーモード",
      clickThroughDesc:
        "キャラクター上のクリックを背面ウィンドウへ透過します。ここから、またはトレイから解除できます。",
      performanceTitle: "パフォーマンス & システム",
      actualFpsPrefix: "実測:",
      waitingFps: "待機中",
      fpsLabel: "フレームレート上限 (Target FPS)",
      fpsDesc: "PIXI ティッカーの上限を設定し、滑らかさと GPU 負荷を調整します。",
      fpsHints: { low: "省電力", mid: "標準", high: "滑らか" },
      autostartLabel: "OS ログイン時に自動起動",
      autostartDescTauri:
        "OS のスタートアップに登録します（Windows レジストリ / Linux autostart）。",
      autostartDescWeb: "Tauri デスクトップ版でのみ利用できます。",
      storageTitle: "ストレージ & バックアップ",
      dbPathLabel: "データベースの場所",
      copyBtn: "コピー",
      copiedBtn: "コピー済み",
      dbSizeLabel: "ファイルサイズ",
      dbSizeUnknown: "未取得",
      savedDataLabel: "保存済みデータ",
      savedDataValue: "カスタムモデル / メッセージ",
      exportBtn: "バックアップ書き出し (.db / .json)",
      exportBusyBtn: "処理中...",
      importBtn: "読み込み / 復元",
      dangerTitle: "設定リセット・終了",
      dangerDesc:
        "リセットすると設定が初期値に戻り、現在のカスタムモデル一覧がクリアされます。",
      resetBtn: "初期設定に戻す",
      resetConfirmBtn: "リセットを実行",
      cancelBtn: "キャンセル",
      exitBtn: "アプリを終了",
      autostartOnToast: "OS ログイン時の自動起動を有効にしました",
      autostartOffToast: "OS ログイン時の自動起動を無効にしました",
      autostartErrToast: "自動起動の設定に失敗しました",
      copyPathErrToast: "データベースパスのコピーに失敗しました",
      fpsToastPrefix: "ターゲット FPS を設定しました:",
      mediaTitle: "メディア・音楽アクセス権限",
      mediaMeta: "media-bridge",
      mediaDetectLabel: "再生中の曲の検出を許可（メタデータ読み取り）",
      mediaDetectDesc:
        "コンパニオンが再生中の曲名やアーティスト名を読み取ることを許可します（読み取り専用）。",
      mediaControlLabel: "AI による音楽操作を許可（再生 / 一時停止 / 次へ / 前へ）",
      mediaControlDesc:
        "ユーザーの指示時に AI が再生コントロールを実行することを許可します（曲の検出が有効な場合のみ）。",
      mediaDetectOnToast: "曲のメタデータ検出を許可しました",
      mediaDetectOffToast: "曲のメタデータ検出を無効にしました",
      mediaControlOnToast: "AI による音楽操作を許可しました",
      mediaControlOffToast: "AI による音楽操作を無効にしました",
      appBridgeTitle: "アプリ操作権限 (App Bridge)",
      appBridgeMeta: "app-bridge",
      appBridgeEnabledLabel: "選択したアプリを AI が開くことを許可",
      appBridgeEnabledDesc:
        "下のリストでチェックしたアプリのみ起動できます（任意のシェル実行は不可）。",
      appBridgeAllowCloseLabel: "AI によるアプリの終了を許可",
      appBridgeAllowCloseDesc:
        "「終了を許可」がオンのアプリを AI が通常終了できるようにします。",
      appBridgeScanBtn: "インストール済みアプリをスキャン",
      appBridgeScanningBtn: "スキャン中...",
      appBridgeSearchPlaceholder: "アプリを検索 (例: Spotify, Discord)...",
      appBridgeEmptyScan: "「スキャン」を押して OS のアプリ一覧を取得します。",
      appBridgeWebNotice: "OS アプリのスキャンは Tauri デスクトップ版でのみ利用できます。",
      appBridgeSelectedCount: "件許可済み",
      appBridgeAllowCloseShort: "終了許可",
      appBridgeOnToast: "App Bridge を有効にしました",
      appBridgeOffToast: "App Bridge を無効にしました",
      fsBridgeTitle: "ファイル・フォルダ権限 (File Bridge)",
      fsBridgeSelectedCount: "許可フォルダ",
      fsBridgeEnabledLabel: "許可フォルダ内の読み取りと開く操作を許可",
      fsBridgeEnabledDesc:
        "下で選択したフォルダ内の一覧表示とテキスト読み取りのみを AI に許可します。",
      fsBridgeWriteLabel: "作成・編集・リネームを許可",
      fsBridgeWriteDesc:
        "「書込」をオンにしたフォルダ内で作成・編集・リネームを許可します。",
      fsBridgeDeleteLabel: "ゴミ箱への移動を許可",
      fsBridgeDeleteDesc:
        "完全削除は行わず、OS のゴミ箱へ移動します（「ゴミ箱」オンのフォルダのみ）。",
      fsBridgeAddBtn: "+ 許可フォルダを追加",
      fsBridgeEmpty: "許可フォルダがありません。「+ 許可フォルダを追加」から選択してください。",
      fsBridgeWebNotice: "フォルダ選択は Tauri デスクトップ版でのみ利用できます。",
      fsBridgeAllowWriteShort: "書込",
      fsBridgeAllowDeleteShort: "ゴミ箱",
      fsBridgeRemoveBtn: "削除",
      fsBridgeOnToast: "File Bridge を有効にしました",
      fsBridgeOffToast: "File Bridge を無効にしました",
      lookupTitle: "コンテンツ検索権限 (Lookup Bridge)",
      lookupMeta: "lookup-bridge",
      lookupEnabledLabel: "アニメ / ゲーム / 音楽の情報検索を許可",
      lookupEnabledDesc:
        "30 日間のローカルキャッシュで通信を最小化し、選択したソースのみ利用します。",
      lookupCacheOnlyLabel: "省通信モード（ローカルキャッシュのみ）",
      lookupCacheOnlyDesc:
        "オンにすると保存済みキャッシュのみ参照し、インターネット通信を行いません。",
      lookupAnimeLabel: "アニメ・映画ソース",
      lookupGameLabel: "ゲームソース",
      lookupMusicLabel: "音楽ソース",
      lookupGeneralLabel: "一般ソース",
      lookupSourceNone: "無効（ブロック）",
      lookupOnToast: "コンテンツ検索を有効にしました",
      lookupOffToast: "コンテンツ検索を無効にしました",
      lookupCustomHeading: "カスタム API プラグイン（独自トピック & API）",
      lookupCustomCategoryPh: "カテゴリ (例: recipe, anime)",
      lookupCustomNamePh: "プラグイン名 (例: レシピAPI)",
      lookupCustomUrlPh: "URL テンプレート (例: https://api/search?q={query})",
      lookupCustomPathPh: "JSON パス任意 (例: data.0.summary)",
      lookupCustomAddBtn: "+ API を追加",
      lookupCustomSaveBtn: "変更を保存",
      lookupCustomCancelBtn: "キャンセル",
      lookupCustomEditBtn: "編集",
      lookupCustomEmpty: "カスタム API はありません。独自カテゴリや個人 API を追加できます。",
      lookupCustomRemoveBtn: "削除",
      activityTitle: "デスクトップ活動権限 (Activity Bridge)",
      activityMeta: "activity-bridge",
      activityEnabledLabel: "アクティブウィンドウの読み取りを許可",
      activityEnabledDesc:
        "フォーカス中のアプリ名とタイトルを読み取ります（非表示・プライベート窓は自動マスク）。",
      activityIdleLabel: "アイドル時のリアクションを許可",
      activityIdleDesc:
        "チャットなしで視聴・ゲーム中のときに AI が軽く話しかけることを許可します。",
      activityBlacklistHeading: "プライバシーブラックリスト（マスクするキーワード）",
      activityBlacklistPh: "キーワードを追加 (例: bank, line)...",
      activityBlacklistAddBtn: "+ 追加",
      activityBlacklistHint:
        "パスワード管理・シークレットモード・非表示ウィンドウは常に自動マスクされます。",
      activityOnToast: "Activity Bridge を有効にしました",
      activityOffToast: "Activity Bridge を無効にしました",
      timerBridgeTitle: "タイマー・リマインダー権限 (Timer Bridge)",
      timerBridgeActiveCount: "件有効",
      timerBridgeEnabledLabel: "タイマー・リマインダー一覧の読み取りを許可",
      timerBridgeEnabledDesc:
        "休憩・水分補給・カスタムリマインダーの設定状況を AI が読み取れるようにします。",
      timerBridgeModifyLabel: "タイマーの作成・切り替え・削除を許可",
      timerBridgeModifyDesc:
        "ユーザーの指示に応じて AI が新しいタイマーを追加したり ON/OFF できるようにします。",
      timerBridgeOnToast: "Timer Bridge を有効にしました",
      timerBridgeOffToast: "Timer Bridge を無効にしました",
      clipboardTitle: "クリップボード権限 (Clipboard Bridge)",
      clipboardMeta: "clipboard-bridge",
      clipboardEnabledLabel: "クリップボードの読み取りを許可（オンデマンド）",
      clipboardEnabledDesc:
        "ユーザーが明示的に頼んだときのみコピー済みテキストを読み取ります（常時監視なし）。",
      clipboardRedactLabel: "API キー・トークン・秘密鍵を自動マスク",
      clipboardRedactDesc:
        "API キーや JWT、秘密鍵のパターンを検出した場合にローカルで自動マスクします。",
      clipboardOnToast: "Clipboard Bridge を有効にしました",
      clipboardOffToast: "Clipboard Bridge を無効にしました",
      noteBridgeTitle: "クイックメモ権限 (Note Bridge)",
      noteBridgeMeta: "ruriru.db",
      noteBridgeEnabledLabel: "メモの読み取りと保存を許可",
      noteBridgeEnabledDesc:
        "外部ファイルに触れず、内蔵の ruriru.db SQLite にメモを保存します。",
      noteBridgeDeleteLabel: "メモの削除を許可",
      noteBridgeDeleteDesc:
        "ユーザーの指示時に保存済みメモをデータベースから削除することを許可します。",
      noteBridgeOnToast: "Note Bridge を有効にしました",
      noteBridgeOffToast: "Note Bridge を無効にしました",
      systemStatsTitle: "システム状態権限 (System Stats)",
      systemStatsMeta: "read-only",
      systemStatsEnabledLabel: "CPU・RAM・バッテリー情報の読み取りを許可",
      systemStatsEnabledDesc:
        "完全な読み取り専用で、メモリ使用量・CPU 負荷・バッテリー残量を取得します。",
      systemStatsBatteryWarnLabel: "バッテリー低下アラート (< 20%) を許可",
      systemStatsBatteryWarnDesc:
        "ノート PC のバッテリー残量が少ないときに充電を促す通知を許可します。",
      systemStatsOnToast: "System Stats Bridge を有効にしました",
      systemStatsOffToast: "System Stats Bridge を無効にしました",
      screenBridgeTitle: "画面キャプチャ権限 (Screen Bridge)",
      screenBridgeMeta: "on-demand",
      screenBridgeEnabledLabel: "画面のスクリーンショット取得を許可（オンデマンド）",
      screenBridgeEnabledDesc:
        "ユーザーが明示的に頼んだときのみ撮影し（Vision LLM 用）、送信後すぐに削除します。",
      screenBridgeBlacklistLabel: "撮影前にプライバシーブラックリストを適用",
      screenBridgeBlacklistDesc:
        "アクティブウィンドウがパスワード管理・シークレットモード・ブラックリストに一致すると撮影を中止します。",
      screenBridgeOnToast: "Screen Bridge を有効にしました",
      screenBridgeOffToast: "Screen Bridge を無効にしました",
    },
    developer: {
      heading: "システムログ & 診断",
      description:
        "Live2D モデル、API 接続テスト、TTS、SQLite、システムイベントをリアルタイムで記録します。",
      exportLog: ".log 書き出し",
      clear: "クリア",
      allLevels: "すべて",
      allCategories: "すべてのカテゴリ",
      allSources: "すべてのソース",
      searchPlaceholder: "メッセージや詳細を検索...",
      autoScroll: "自動スクロール",
      emptyAll: "記録されたログはまだありません。",
      emptyFiltered: "条件に一致するログがありません。",
      copiedToast: "ログをクリップボードにコピーしました",
      copyErrorToast: "コピーに失敗しました",
      exportedToast: "ログファイルを書き出しました",
      clearedToast: "ログをクリアしました",
    },
    tabs: {
      library: {
        activeTitle: "使用中のモデル",
        uploadTitle: "カスタム Live2D モデルを追加",
        uploadDesc:
          "Cubism 3/4/5 の .zip またはフォルダ (*.model3.json) を選択して追加します。",
        scaleLabel: "表示スケール",
        opacityLabel: "バー・バブル不透明度",
        trackingLabel: "トラッキング感度",
        resetDisplay: "表示をリセット",
      },
      animation: {
        modesTitle: "モード & プロパティ",
        modesDesc: "ポーズや小物、表情をキャラクターへ直接切り替えます。",
        normalReset: "通常 (リセット)",
        motionsTitle: "モーション再生",
        motionsDesc: "クリックで Live2D モーションを再生します。",
        autoTitle: "自動モード設定",
        autoModeLabel: "自動モード切替 (待機 / クリック)",
        autoModeDesc:
          "オフにするとダッシュボードで選んだモードを固定します。",
      },
      chat: {
        talkWith: "トーク相手:",
        newChat: "新規チャット",
        inputPlaceholder: "メッセージを入力...",
        send: "送信",
        mockMethodTitle: "言語と翻訳",
        useLangLabel: "言語と翻訳を使用",
        translateToLabel: "翻訳先言語:",
      },
      voice: {
        ttsEngine: "TTS エンジン",
        speechSpeed: "話速",
        speechPitch: "声の高さ",
        testLipSync: "リップシンクをテスト",
      },
      environment: {
        autoHideTitle: "全画面アプリ時に自動非表示",
        autoHideDesc: "ゲームや動画の全画面表示中にペットを自動で隠します。",
        snapTaskbarTitle: "タスクバー上にスナップ",
        snapTaskbarDesc:
          "キャラクターをタスクバー直上に配置します（Windows/macOS）。",
        lastPosLabel: "最終位置:",
        windStrengthLabel: "風揺れ強度 (モック)",
      },
      editor: {
        metadataTitle: "アクティブモデルのメタデータ",
        activeCharacter: "キャラクター",
        manifest: "マニフェスト",
        modelFormat: "モデル形式",
        runtimeCore: "ランタイムコア",
        expressionCount: "表情数",
        motionCount: "モーション数",
        paramCount: "検出パラメータ数",
        registeredUnit: "件",
        paramUnit: "パラメータ",
        testerTitle: "Live2D パラメータテスター",
        testerDesc:
          "Cubism パラメータをリアルタイムで調整します。リセットするまで上書き値が維持されます。",
        searchParamPlaceholder: "パラメータ ID または名前で検索...",
      },
    },
  },
};

export function getTranslations(language: string): UiTranslations {
  if (language === "English") return TRANSLATIONS.English;
  if (language === "日本語") return TRANSLATIONS["日本語"];
  return TRANSLATIONS.Indonesia;
}
