// Steam Multi-Language Localization Kit (EN, TR, DE, ES, ZH, JA).
// Persists player locale and translates key Title, Camp, Combat HUD, Demo & Desktop labels (0 bytes on title bundle).

export const LOCALE_KEY = 'crypt-skirmish:locale';

export const STEAM_LOCALES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'tr', label: 'Turkish', native: 'Türkçe' },
  { code: 'de', label: 'German', native: 'Deutsch' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'zh', label: 'Simplified Chinese', native: '简体中文' },
  { code: 'ja', label: 'Japanese', native: '日本語' },
];

export const LOCALE_STRINGS = {
  en: {
    desktopHeading: 'Steam Desktop & Cloud',
    languageLabel: 'Language',
    resolutionLabel: 'Resolution',
    qualityLabel: 'Graphics Quality',
    fpsCapLabel: 'FPS Cap',
    rumbleLabel: 'Controller Rumble',
    on: 'On',
    off: 'Off',
    windowed: 'Windowed',
    borderless: 'Borderless',
    fullscreen: 'Fullscreen',
    syncCloud: 'Sync Cloud',
    savesFolder: 'Saves Folder',
    communityHub: 'Discussions & Bug Report',
    quitDesktop: 'Quit to Desktop',
    wishlistCta: 'Wishlist on Steam',
    continueDemo: 'Continue Exploring Act I',
    nextFestTag: 'Next Fest Demo',
    titleContinue: 'Continue',
    titleGauntlet: 'Draft Gauntlet',
    titleNew: 'New campaign',
    campTitle: 'Camp',
    campYard: 'Training yard',
    campGuild: 'Guild hall',
    endTurn: 'End turn',
    settings: 'Settings',
    fullScreenBtn: 'Full screen',
  },
  tr: {
    desktopHeading: 'Steam Masaüstü ve Bulut',
    languageLabel: 'Dil',
    resolutionLabel: 'Çözünürlük',
    qualityLabel: 'Grafik Kalitesi',
    fpsCapLabel: 'FPS Sınırı',
    rumbleLabel: 'Kol Titreşimi',
    on: 'Açık',
    off: 'Kapalı',
    windowed: 'Pencere',
    borderless: 'Çerçevesiz',
    fullscreen: 'Tam Ekran',
    syncCloud: 'Bulutu Eşitle',
    savesFolder: 'Kayıt Klasörü',
    communityHub: 'Topluluk ve Hata Bildirimi',
    quitDesktop: 'Masaüstüne Çık',
    wishlistCta: "Steam'de İstek Listesine Ekle",
    continueDemo: 'Bölüm I Keşfine Devam Et',
    nextFestTag: 'Next Fest Demosu',
    titleContinue: 'Devam Et',
    titleGauntlet: 'Taslak Eldiven',
    titleNew: 'Yeni Sefer',
    campTitle: 'Kamp',
    campYard: 'Eğitim Alanı',
    campGuild: 'Lonca Salonu',
    endTurn: 'Turu Bitir',
    settings: 'Ayarlar',
    fullScreenBtn: 'Tam Ekran',
  },
  de: {
    desktopHeading: 'Steam Desktop & Cloud',
    languageLabel: 'Sprache',
    resolutionLabel: 'Auflösung',
    qualityLabel: 'Grafikqualität',
    fpsCapLabel: 'FPS-Limit',
    rumbleLabel: 'Controller-Vibration',
    on: 'An',
    off: 'Aus',
    windowed: 'Fenster',
    borderless: 'Rahmenlos',
    fullscreen: 'Vollbild',
    syncCloud: 'Cloud synchronisieren',
    savesFolder: 'Speicherordner',
    communityHub: 'Diskussionen & Bug-Report',
    quitDesktop: 'Zum Desktop beenden',
    wishlistCta: 'Auf Steam vormerken',
    continueDemo: 'Akt I weiter erkunden',
    nextFestTag: 'Next-Fest-Demo',
    titleContinue: 'Fortsetzen',
    titleGauntlet: 'Draft Gauntlet',
    titleNew: 'Neue Kampagne',
    campTitle: 'Lager',
    campYard: 'Übungsplatz',
    campGuild: 'Gildenhalle',
    endTurn: 'Zug beenden',
    settings: 'Einstellungen',
    fullScreenBtn: 'Vollbild',
  },
  es: {
    desktopHeading: 'Steam Escritorio y Nube',
    languageLabel: 'Idioma',
    resolutionLabel: 'Resolución',
    qualityLabel: 'Calidad Gráfica',
    fpsCapLabel: 'Límite FPS',
    rumbleLabel: 'Vibración',
    on: 'Sí',
    off: 'No',
    windowed: 'Ventana',
    borderless: 'Sin bordes',
    fullscreen: 'Pantalla completa',
    syncCloud: 'Sincronizar Nube',
    savesFolder: 'Carpeta de guardados',
    communityHub: 'Foro y Reporte de Errores',
    quitDesktop: 'Salir al escritorio',
    wishlistCta: 'Añadir a deseados en Steam',
    continueDemo: 'Seguir explorando el Acto I',
    nextFestTag: 'Demo de Next Fest',
    titleContinue: 'Continuar',
    titleGauntlet: 'Desafío Draft',
    titleNew: 'Nueva Campaña',
    campTitle: 'Campamento',
    campYard: 'Patio de Entrenamiento',
    campGuild: 'Salón del Gremio',
    endTurn: 'Terminar turno',
    settings: 'Ajustes',
    fullScreenBtn: 'Pantalla completa',
  },
  zh: {
    desktopHeading: 'Steam 桌面与云存档',
    languageLabel: '语言',
    resolutionLabel: '分辨率',
    qualityLabel: '画质预设',
    fpsCapLabel: '帧率上限',
    rumbleLabel: '手柄震动',
    on: '开启',
    off: '关闭',
    windowed: '窗口模式',
    borderless: '无边框',
    fullscreen: '全屏',
    syncCloud: '同步云存档',
    savesFolder: '存档目录',
    communityHub: '社区讨论与反馈',
    quitDesktop: '退出到桌面',
    wishlistCta: '加入 Steam 愿望单',
    continueDemo: '继续探索第一章',
    nextFestTag: '新品节试玩版',
    titleContinue: '继续冒险',
    titleGauntlet: '轮抽试炼',
    titleNew: '开始新战役',
    campTitle: '营地',
    campYard: '训练场',
    campGuild: '公会大厅',
    endTurn: '结束回合',
    settings: '设置',
    fullScreenBtn: '全屏',
  },
  ja: {
    desktopHeading: 'Steam デスクトップ＆クラウド',
    languageLabel: '言語',
    resolutionLabel: '解像度',
    qualityLabel: 'グラフィック品質',
    fpsCapLabel: 'FPS 上限',
    rumbleLabel: 'コントローラー振動',
    on: 'オン',
    off: 'オフ',
    windowed: 'ウィンドウ',
    borderless: 'ボーダーレス',
    fullscreen: 'フルスクリーン',
    syncCloud: 'クラウド同期',
    savesFolder: 'セーブフォルダ',
    communityHub: 'コミュニティ＆不具合報告',
    quitDesktop: 'デスクトップへ終了',
    wishlistCta: 'Steam ウィッシュリストに追加',
    continueDemo: '第1幕の探索を続ける',
    nextFestTag: 'Next Fest 体験版',
    titleContinue: '続きから',
    titleGauntlet: 'ドラフト試練',
    titleNew: '新規キャンペーン',
    campTitle: 'キャンプ',
    campYard: '訓練場',
    campGuild: 'ギルドホール',
    endTurn: 'ターン終了',
    settings: '設定',
    fullScreenBtn: 'フルスクリーン',
  },
};

export function normalizeLocale(code) {
  const short = String(code || 'en').toLowerCase().split(/[-_]/)[0];
  return LOCALE_STRINGS[short] ? short : 'en';
}

export function loadSteamLocale(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const saved = storage?.getItem?.(LOCALE_KEY);
    if (saved) return normalizeLocale(saved);
  } catch { /* ignore */ }
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'en';
  return normalizeLocale(nav);
}

export function saveSteamLocale(code, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const loc = normalizeLocale(code);
  try {
    storage?.setItem?.(LOCALE_KEY, loc);
  } catch { /* ignore */ }
  if (typeof document !== 'undefined') document.documentElement.lang = loc;
  return loc;
}

export function tSteam(key, locale = loadSteamLocale()) {
  const dict = LOCALE_STRINGS[normalizeLocale(locale)] ?? LOCALE_STRINGS.en;
  return dict[key] ?? LOCALE_STRINGS.en[key] ?? key;
}

/** Apply active Steam locale to key Title, Camp, and HUD chrome elements live without full reload. */
export function applySteamLocaleToDom(locale = loadSteamLocale(), doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return 0;
  const loc = normalizeLocale(locale);
  doc.documentElement.lang = loc;
  const setText = (sel, key) => {
    const el = doc.querySelector(sel);
    if (!el) return false;
    el.textContent = tSteam(key, loc);
    return true;
  };
  let updated = 0;
  const map = [
    ['#title-continue', 'titleContinue'],
    ['#title-gauntlet', 'titleGauntlet'],
    ['#title-new', 'titleNew'],
    ['#camp .camp-head h2', 'campTitle'],
    ['#full-toggle span', 'fullScreenBtn'],
    ['#settings-toggle span', 'settings'],
    ['#title-quit-desktop', 'quitDesktop'],
  ];
  for (const [sel, key] of map) {
    if (setText(sel, key)) updated++;
  }
  const quitBtn = doc.getElementById('title-quit-desktop');
  if (quitBtn) quitBtn.textContent = `⏻ ${tSteam('quitDesktop', loc)}`;
  const demoPill = doc.getElementById('camp-demo-wishlist');
  if (demoPill) {
    demoPill.innerHTML = `<span class="demo-tag">${tSteam('nextFestTag', loc)}</span><span>★ ${tSteam('wishlistCta', loc)}</span>`;
    updated++;
  }
  return updated;
}
