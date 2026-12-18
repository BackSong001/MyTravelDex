import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it, vi} from 'vitest';

vi.mock('../../frontend/node_modules/react-native', () => ({Platform: {OS: 'android'}}));

import {filterMapRecords, toggleMapFriend} from '../../frontend/src/mapFriends';
import {PHOTO_DISK_CACHE_MAX_BYTES, selectEvictions} from '../../frontend/src/photoDiskCache';

const root = path.resolve(__dirname, '../..');

describe('Part A: friend map showMine filter & themed locate icons', () => {
  const rows = [
    {id: 'own-pub', owner_id: 'me', status: 'complete', visibility: 'public'},
    {id: 'own-priv', owner_id: 'me', status: 'complete', visibility: 'private'},
    {id: 'own-draft', owner_id: 'me', status: 'draft', visibility: 'private'},
    {id: 'f1-pub', owner_id: 'f1', status: 'complete', visibility: 'public'},
    {id: 'f1-priv', owner_id: 'f1', status: 'complete', visibility: 'private'},
    {id: 'f2-pub', owner_id: 'f2', status: 'complete', visibility: 'public'},
  ];

  it('includes own complete records and selected friends public records when showMine=true', () => {
    const friends = toggleMapFriend({}, 'f1');
    const result = filterMapRecords(rows, 'me', true, friends).map(r => r.id);
    expect(result).toEqual(['own-pub', 'own-priv', 'f1-pub']);
  });

  it('excludes own records and shows only selected friends public records when showMine=false', () => {
    const friends = toggleMapFriend({}, 'f1');
    const result = filterMapRecords(rows, 'me', false, friends).map(r => r.id);
    expect(result).toEqual(['f1-pub']);
  });

  it('returns empty list when showMine=false and no friends are selected', () => {
    expect(filterMapRecords(rows, 'me', false, {})).toEqual([]);
  });

  it('bundles locate.png, friends, and home icon assets for all 5 themes', () => {
    const iconAssetsSource = fs.readFileSync(path.join(root, 'frontend/src/iconAssets.ts'), 'utf8');
    const locateFiles = [
      'frontend/assets/ui/navigation/locate.png',
      'frontend/assets/ui/icon-themes/picnic/locate.png',
      'frontend/assets/ui/icon-themes/ocean/locate.png',
      'frontend/assets/ui/icon-themes/plum/locate.png',
      'frontend/assets/ui/icon-themes/christmas/locate.png',
    ];
    for (const rel of locateFiles) {
      const full = path.join(root, rel);
      expect(fs.existsSync(full), `Missing ${rel}`).toBe(true);
      const buf = fs.readFileSync(full);
      expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    }
    expect(iconAssetsSource.match(/locate:\s*require\(/g)).toHaveLength(5);
    expect(iconAssetsSource.match(/friends:\s*require\(/g)).toHaveLength(5);
    expect(iconAssetsSource.match(/home:\s*require\(/g)).toHaveLength(5);
  });
});

describe('Part B: photoDiskCache LRU eviction policy (200MB cap)', () => {
  it('defaults to 200MB cap and evicts oldest files down to 85% budget when exceeded', () => {
    expect(PHOTO_DISK_CACHE_MAX_BYTES).toBe(200 * 1024 * 1024);
    const entries = [
      {id: 'newest', size: 40, mtime: 300},
      {id: 'oldest', size: 40, mtime: 100},
      {id: 'middle', size: 40, mtime: 200},
    ];
    // Total = 120 > maxBytes(100), target = 85 -> must evict oldest (40) leaving 80 <= 85
    const victims = selectEvictions(entries, 100);
    expect(victims.map(v => v.id)).toEqual(['oldest']);
  });

  it('evicts nothing when total size is within budget', () => {
    const entries = [
      {id: 'a', size: 30, mtime: 100},
      {id: 'b', size: 50, mtime: 200},
    ];
    expect(selectEvictions(entries, 100)).toEqual([]);
  });
});
