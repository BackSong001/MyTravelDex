import {describe, expect, it} from 'vitest';
import {
  DASHBOARD_PHOTO_LIMIT,
  dashboardTileLayout,
  recentUploadPrints,
  recentUploadRecords,
} from '../../frontend/src/dashboardPhotos';
import type {Print} from '../../frontend/src/PhotoWall';

describe('dashboard recent uploaded photos', () => {
  it('orders completed records by created_at desc before start_date desc without mutating input', () => {
    const input = [
      {id: 'a', status: 'complete', start_date: '2026-12-01', created_at: '2026-12-01T09:00:00Z'},
      {id: 'draft-1', status: 'draft', start_date: '2026-12-05', created_at: '2026-12-05T12:00:00Z'},
      {id: 'b', status: 'complete', start_date: '2024-05-10', created_at: '2026-12-05T10:00:00Z'},
      {id: 'c', status: 'complete', start_date: '2026-11-20', created_at: '2026-12-03T08:00:00Z'},
      {id: 'd', status: 'complete', start_date: '2026-11-25', created_at: '2026-12-03T08:00:00Z'},
    ];
    const snapshot = input.map((r) => r.id);
    const ordered = recentUploadRecords(input, 3);

    expect(input.map((r) => r.id)).toEqual(snapshot);
    expect(ordered.map((r) => r.id)).toEqual(['b', 'd', 'c']);
  });

  it('expands multi-photo trips in upload order and caps at 6 individual tiles', () => {
    const tripNew = {id: 't-new', title: '속초 바다'};
    const tripPrev = {id: 't-prev', title: '전주 산책'};
    const prints: Print[] = [
      {id: 'p1', record: tripNew, index: 0, count: 4},
      {id: 'p2', record: tripNew, index: 1, count: 4},
      {id: 'p3', record: tripNew, index: 2, count: 4},
      {id: 'p4', record: tripNew, index: 3, count: 4},
      {id: 'p5', record: tripPrev, index: 0, count: 3},
      {id: 'p6', record: tripPrev, index: 1, count: 3},
      {id: 'p7', record: tripPrev, index: 2, count: 3},
    ];

    const visible = recentUploadPrints(prints);
    expect(visible).toHaveLength(DASHBOARD_PHOTO_LIMIT);
    expect(visible.map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
  });

  it('computes readable 3-column square tiles on 320px and 390px mobile web and 2-column fallback on large font scale', () => {
    const mobile390 = dashboardTileLayout(354, 1);
    expect(mobile390).toEqual({columns: 3, gap: 6, tileSize: 113});
    expect(mobile390.tileSize * mobile390.columns + mobile390.gap * (mobile390.columns - 1)).toBeLessThan(354);

    const mobile320 = dashboardTileLayout(284, 1);
    expect(mobile320.columns).toBe(3);
    expect(mobile320.tileSize).toBeGreaterThanOrEqual(88);
    expect(mobile320.tileSize * mobile320.columns + mobile320.gap * (mobile320.columns - 1)).toBeLessThan(284);

    const largeText = dashboardTileLayout(284, 1.6);
    expect(largeText.columns).toBe(2);
    expect(largeText.tileSize).toBe(138);
  });
});
