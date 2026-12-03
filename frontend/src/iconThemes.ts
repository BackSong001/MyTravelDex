export const themeNames = {
  christmas: '🎄 크리스마스 산책',
  picnic: '햇살 피크닉',
  spring: '봄날 산책',
  ocean: '밤바다',
  plum: '자두빛 노을',
} as const;

export type IconTheme = keyof typeof themeNames;
export const iconThemes = Object.keys(themeNames) as IconTheme[];
export const tabIcons = ['home', 'feed', 'map', 'album', 'account'] as const;

export function isIconTheme(value: unknown): value is IconTheme {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(themeNames, value);
}

const kstOffset = 9 * 60 * 60 * 1000;

export function christmasSeason(now: number) {
  const kst = new Date(now + kstOffset);
  return kst.getUTCMonth() === 11 ? kst.getUTCFullYear() : null;
}

export function nextSeasonBoundary(now: number) {
  const year = new Date(now + kstOffset).getUTCFullYear();
  return Date.UTC(year, christmasSeason(now) === null ? 11 : 12, 1) - kstOffset;
}

function regularTheme(value: unknown) {
  return isIconTheme(value) && value !== 'christmas' ? value : 'spring';
}

type Selection = {theme: IconTheme; stored: string};

export function readIconSelection(stored: string | null, now: number): Selection {
  if (stored?.startsWith('{')) {
    try {
      const saved = JSON.parse(stored);
      if (saved.theme === 'christmas') {
        const year = christmasSeason(now);
        if (year !== null && saved.year === year) return {theme: 'christmas', stored};
        const theme = regularTheme(saved.previous);
        return {theme, stored: theme};
      }
    } catch { /* 손상된 선택은 기본 테마로 복구한다. */ }
  }
  const theme = regularTheme(stored);
  return {theme, stored: theme};
}

export function selectIconTheme(stored: string, theme: IconTheme, now: number): Selection {
  if (theme !== 'christmas') return {theme, stored: theme};
  const current = readIconSelection(stored, now);
  const year = christmasSeason(now);
  if (year === null || current.theme === theme) return current;
  return {theme, stored: JSON.stringify({theme, year, previous: current.theme})};
}
