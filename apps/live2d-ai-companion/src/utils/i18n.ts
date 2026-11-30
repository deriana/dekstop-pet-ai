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
  },
};

export function getTranslations(language: string): UiTranslations {
  if (language === "English") return TRANSLATIONS.English;
  if (language === "日本語") return TRANSLATIONS["日本語"];
  return TRANSLATIONS.Indonesia;
}
