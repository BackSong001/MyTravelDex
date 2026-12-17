import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it, vi} from 'vitest';
import React from '../../frontend/node_modules/react';
import {renderToStaticMarkup} from '../../frontend/node_modules/react-dom/server';

vi.mock('../../frontend/node_modules/react-native', () => ({
  Platform: {OS: 'web'},
  View: ({children, testID}: any) => React.createElement('div', {'data-testid': testID}, children),
  Image: () => React.createElement('img'),
  useWindowDimensions: () => ({width: 390, height: 844, fontScale: 1}),
}));
vi.mock('../../frontend/src/preferences', () => ({
  usePreferences: () => ({iconTheme: 'spring', language: 'ko'}),
  preferences: () => ({iconTheme: 'spring', language: 'ko'}),
}));
vi.mock('../../frontend/src/iconAssets', () => ({iconAssets: {spring: {stamps: 1, destination: 1, album: 1, map: 1, feed: 1}}}));
vi.mock('../../frontend/src/TravelMascot', () => ({default: () => React.createElement('div', {'data-testid': 'mascot-stage'})}));
vi.mock('../../frontend/src/Journal', () => ({JournalIcon: () => React.createElement('span')}));
vi.mock('../../frontend/src/PhotoWall', () => ({usePrints: vi.fn(() => ({prints: [], loading: false, error: '', retry: () => {}}))}));
vi.mock('../../frontend/src/AlbumPage', () => ({bookType: 'serif'}));
vi.mock('../../frontend/src/provinces', () => ({provinceFeatures: new Array(17)}));
vi.mock('../../frontend/src/ThemeContext', () => ({
  useThemeColors: () => ({paper: '#fff', ink: '#111', line: '#ddd', muted: '#666', warm: '#f5f5f5'}),
}));
vi.mock('../../frontend/src/FontText', () => ({default: ({children}: any) => React.createElement('span', null, children)}));
vi.mock('../../frontend/src/Feedback', () => ({
  default: ({children, accessibilityLabel, testID}: any) =>
    React.createElement('button', {'aria-label': accessibilityLabel, 'data-testid': testID}, children),
}));
vi.mock('../../frontend/src/SocialUI', () => ({
  Action: ({label}: any) => React.createElement('button', null, label),
  Notice: ({message}: any) => React.createElement('div', null, message),
  SocialPhoto: () => React.createElement('img'),
  useSocialStyles: () => ({text: {}, muted: {}}),
}));

import TravelDashboard from '../../frontend/src/TravelDashboard';
import {usePrints} from '../../frontend/src/PhotoWall';

const noop = () => {};
const root = path.resolve(__dirname, '../..');

describe('guest Home dashboard visibility & SEO assets', () => {
  it('hides 최근 올린 사진 and skips public photo loading on Home when logged out (guest)', () => {
    const request = vi.fn().mockResolvedValue([]);
    const usePrintsMock = vi.mocked(usePrints);
    usePrintsMock.mockClear();

    const html = renderToStaticMarkup(
      React.createElement(TravelDashboard, {
        onCreate: noop,
        onDraw: noop,
        onOpen: noop,
        owner: undefined,
        records: [],
        ready: true,
        error: '',
        refresh: 0,
        onRetryRecords: noop,
        onJournal: noop,
        visited: [],
        onStamps: noop,
        onMap: noop,
        onFeed: noop,
        api: {request} as any,
      }),
    );

    expect(html).not.toContain('dashboard-recent-photos');
    expect(html).not.toContain('최근 올린 사진');
    expect(html).toContain('여행 피드');
    expect(request).not.toHaveBeenCalled();
    expect(usePrintsMock).toHaveBeenCalledWith(expect.anything(), [], undefined);
  });

  it('shows 최근 올린 사진 section on Home when logged in', () => {
    const request = vi.fn().mockResolvedValue([]);
    const html = renderToStaticMarkup(
      React.createElement(TravelDashboard, {
        onCreate: noop,
        onDraw: noop,
        onOpen: noop,
        owner: 'user-123',
        records: [],
        ready: true,
        error: '',
        refresh: 0,
        onRetryRecords: noop,
        onJournal: noop,
        visited: ['11'],
        onStamps: noop,
        onMap: noop,
        onFeed: noop,
        api: {request} as any,
      }),
    );

    expect(html).toContain('dashboard-recent-photos');
    expect(html).toContain('최근 올린 사진');
  });

  it('generates valid SEO metadata, JSON-LD, robots.txt, sitemap.xml, and llms.txt for site/', () => {
    const robots = fs.readFileSync(path.join(root, 'site/robots.txt'), 'utf8');
    expect(robots).toContain('User-agent: Yeti');
    expect(robots).toContain('User-agent: Googlebot');
    expect(robots).toContain('Sitemap: https://travelmybag.com/sitemap.xml');

    const llms = fs.readFileSync(path.join(root, 'site/llms.txt'), 'utf8');
    expect(llms).toContain('여행가봥');
    expect(llms).toContain('https://travelmybag.com/random/');
    expect(llms).toContain('https://travelmybag.com/stamp/');

    const sitemap = fs.readFileSync(path.join(root, 'site/sitemap.xml'), 'utf8');
    for (const url of [
      'https://travelmybag.com/',
      'https://travelmybag.com/random/',
      'https://travelmybag.com/stamp/',
      'https://travelmybag.com/blog/random-trip/',
      'https://travelmybag.com/blog/photo-map/',
      'https://travelmybag.com/faq/',
    ]) {
      expect(sitemap).toContain(`<loc>${url}</loc>`);
    }

    const pagesToCheck = [
      'site/index.html',
      'site/random/index.html',
      'site/stamp/index.html',
      'site/faq/index.html',
      'site/blog/random-trip/index.html',
      'site/blog/photo-map/index.html',
    ];
    for (const rel of pagesToCheck) {
      const html = fs.readFileSync(path.join(root, rel), 'utf8');
      expect(html).toContain('rel="canonical"');
      expect(html).toContain('name="keywords"');
      expect(html).toContain('property="og:title"');
      expect(html).toContain('name="twitter:title"');
      const match = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/);
      expect(match, `JSON-LD missing in ${rel}`).not.toBeNull();
      const parsed = JSON.parse(match![1]);
      expect(parsed['@context']).toBe('https://schema.org');
      expect(Array.isArray(parsed['@graph'])).toBe(true);
    }

    const faqHtml = fs.readFileSync(path.join(root, 'site/faq/index.html'), 'utf8');
    expect(faqHtml).toContain('"@type": "FAQPage"');
    expect(faqHtml).toContain('여행가방과 다른가요?');

    const appIndex = fs.readFileSync(path.join(root, 'frontend/public/index.html'), 'utf8');
    expect(appIndex).toContain('property="og:title"');
    expect(appIndex).toContain('여행가봥');
    const appRobots = fs.readFileSync(path.join(root, 'frontend/public/robots.txt'), 'utf8');
    expect(appRobots).toContain('Disallow: /api/');
    expect(appRobots).toContain('Sitemap: https://travelmybag.com/sitemap.xml');
  });
});
