// Steam Multi-Language Localization Kit (EN, TR, DE, ES, ZH, JA).
// Persists player locale and translates key desktop/store/HUD labels (0 bytes on title bundle).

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
    windowed: 'Windowed',
    borderless: 'Borderless',
    fullscreen: 'Fullscreen',
    syncCloud: 'Sync Cloud',
    savesFolder: 'Saves Folder',
    quitDesktop: 'Quit to Desktop',
    wishlistCta: 'Wishlist on Steam',
    continueDemo: 'Continue Exploring Act I',
    nextFestTag: 'Next Fest Demo',
  },
  tr: {
    desktopHeading: 'Steam Masaüstü ve Bulut',
    languageLabel: 'Dil',
    windowed: 'Pencere',
    borderless: 'Çerçevesiz',
    fullscreen: 'Tam Ekran',
    syncCloud: 'Bulutu Eşitle',
    savesFolder: 'Kayıt Klasörü',
    quitDesktop: 'Masaüstüne Çık',
    wishlistCta: "Steam'de İstek Listesine Ekle",
    continueDemo: 'Bölüm I Keşfine Devam Et',
    nextFestTag: 'Next Fest Demosu',
  },
  de: {
    desktopHeading: 'Steam Desktop & Cloud',
    languageLabel: 'Sprache',
    windowed: 'Fenster',
    borderless: 'Rahmenlos',
    fullscreen: 'Vollbild',
    syncCloud: 'Cloud synchronisieren',
    savesFolder: 'Speicherordner',
    quitDesktop: 'Zum Desktop beenden',
    wishlistCta: 'Auf Steam vormerken',
    continueDemo: 'Akt I weiter erkunden',
    nextFestTag: 'Next-Fest-Demo',
  },
  es: {
    desktopHeading: 'Steam Escritorio y Nube',
    languageLabel: 'Idioma',
    windowed: 'Ventana',
    borderless: 'Sin bordes',
    fullscreen: 'Pantalla completa',
    syncCloud: 'Sincronizar Nube',
    savesFolder: 'Carpeta de guardados',
    quitDesktop: 'Salir al escritorio',
    wishlistCta: 'Añadir a deseados en Steam',
    continueDemo: 'Seguir explorando el Acto I',
    nextFestTag: 'Demo de Next Fest',
  },
  zh: {
    desktopHeading: 'Steam 桌面与云存档',
    languageLabel: '语言',
    windowed: '窗口模式',
    borderless: '无边框',
    fullscreen: '全屏',
    syncCloud: '同步云存档',
    savesFolder: '存档目录',
    quitDesktop: '退出到桌面',
    wishlistCta: '加入 Steam 愿望单',
    continueDemo: '继续探索第一章',
    nextFestTag: '新品节试玩版',
  },
  ja: {
    desktopHeading: 'Steam デスクトップ＆クラウド',
    languageLabel: '言語',
    windowed: 'ウィンドウ',
    borderless: 'ボーダーレス',
    fullscreen: 'フルスクリーン',
    syncCloud: 'クラウド同期',
    savesFolder: 'セーブフォルダ',
    quitDesktop: 'デスクトップへ終了',
    wishlistCta: 'Steam ウィッシュリストに追加',
    continueDemo: '第1幕の探索を続ける',
    nextFestTag: 'Next Fest 体験版',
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
