import type {Print} from './PhotoWall';

export const DASHBOARD_PHOTO_LIMIT = 6;

export function recentUploadRecords<
  T extends {id: string; status?: string; start_date?: string; created_at?: string},
>(records: readonly T[], limit = DASHBOARD_PHOTO_LIMIT): T[] {
  return records
    .filter((record) => !record.status || record.status === 'complete')
    .slice()
    .sort(
      (a, b) =>
        String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')) ||
        String(b.start_date ?? '').localeCompare(String(a.start_date ?? '')) ||
        String(b.id ?? '').localeCompare(String(a.id ?? '')),
    )
    .slice(0, limit);
}

export function recentUploadPrints(prints: readonly Print[], limit = DASHBOARD_PHOTO_LIMIT): Print[] {
  return prints.slice(0, limit);
}

export function dashboardTileLayout(availableWidth: number, fontScale = 1) {
  const gap = 6;
  const safeWidth = Math.max(120, Math.floor(availableWidth));
  const columns = fontScale >= 1.5 || safeWidth < 260 ? 2 : 3;
  const tileSize = Math.max(48, Math.floor((safeWidth - 1 - gap * (columns - 1)) / columns));
  return {columns, gap, tileSize};
}
