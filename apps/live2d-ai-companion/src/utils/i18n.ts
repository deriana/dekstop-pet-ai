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
        inputPlaceholder: "Tanyakan sesuatu... (Mock balasan + animasi mulut pet)",
        send: "Kirim",
        mockMethodTitle: "Metode jawaban (Mock)",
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
        inputPlaceholder: "Ask something... (Mock reply + pet lip-sync)",
        send: "Send",
        mockMethodTitle: "Response Method (Mock)",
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
        inputPlaceholder: "メッセージを入力... (モック応答 + 口パク)",
        send: "送信",
        mockMethodTitle: "応答設定 (モック)",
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
