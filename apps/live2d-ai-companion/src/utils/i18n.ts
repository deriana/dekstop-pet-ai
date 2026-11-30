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
