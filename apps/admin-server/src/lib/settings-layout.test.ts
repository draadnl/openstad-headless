import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  SETTINGS_COLUMN,
  SETTINGS_PAIR,
  SETTINGS_WIDE,
} from './settings-layout';

const PAGES_ROOT = path.resolve(__dirname, '../pages/projects/[project]');

const CONVERTED_PAGES = [
  'settings/resource/index.tsx',
  'settings/index.tsx',
  'settings/map.tsx',
  'settings/voting.tsx',
  'settings/comments.tsx',
  'settings/design.tsx',
  'settings/users.tsx',
  'settings/notifications.tsx',
  'settings/tags.tsx',
  'settings/certificates.tsx',
  'settings/alloweddomains.tsx',
  'settings/data-scope.tsx',
  'authentication/index.tsx',
  'authentication/2fa.tsx',
  'authentication/requiredfields.tsx',
  'authentication/loginpaginas.tsx',
  'authentication/access-codes/create.tsx',
];

const WIDE_ALLOWED = ['settings/design.tsx', 'settings/index.tsx'];

const EXEMPT_PAGES = [
  'settings/api-tokens.tsx',
  'authentication/access-codes/index.tsx',
];

function findMultiColumnGrids(source: string): string[] {
  const regex = /(^|[\s"'`:])((?:[a-z0-9]+:)*grid-cols-(\d+))(?![0-9])/g;
  const found: string[] = [];
  for (const match of source.matchAll(regex)) {
    if (Number(match[3]) >= 2) found.push(match[2]);
  }
  return found;
}

function findPairs(source: string): [string, string][] {
  const pairs: [string, string][] = [];
  const marker = 'className={SETTINGS_PAIR}';
  let from = 0;
  while (true) {
    const at = source.indexOf(marker, from);
    if (at === -1) break;
    const names = [
      ...source.slice(at + marker.length).matchAll(/name="([^"]+)"/g),
    ]
      .slice(0, 2)
      .map((m) => m[1]);
    pairs.push(names as [string, string]);
    from = at + marker.length;
  }
  return pairs;
}

const GRID_ALLOWLIST: Record<
  string,
  { token: string; count: number; reason: string }[]
> = {
  'authentication/index.tsx': [
    {
      token: 'grid-cols-3',
      count: 2,
      reason: 'logo and favicon thumbnail previews',
    },
  ],
};

const PAIR_ALLOWLIST: Record<string, [string, string][]> = {
  'settings/comments.tsx': [['descriptionMinLength', 'descriptionMaxLength']],
  'settings/map.tsx': [['minZoom', 'maxZoom']],
  'settings/voting.tsx': [
    ['minResources', 'maxResources'],
    ['minBudget', 'maxBudget'],
  ],
  'settings/resource/index.tsx': [
    ['titleMinLength', 'titleMaxLength'],
    ['summaryMinLength', 'summaryMaxLength'],
    ['descriptionMinLength', 'descriptionMaxLength'],
  ],
};

describe('settings single-column layout', () => {
  it.each(CONVERTED_PAGES)('%s uses SETTINGS_COLUMN', (page) => {
    const source = fs.readFileSync(path.join(PAGES_ROOT, page), 'utf8');

    expect(source).toContain("from '@/lib/settings-layout'");
    expect(source).toMatch(/className=\{[^}]*SETTINGS_COLUMN/);
  });

  it.each(CONVERTED_PAGES)('%s has no unlisted multi-column grid', (page) => {
    const source = fs.readFileSync(path.join(PAGES_ROOT, page), 'utf8');
    const allowed = GRID_ALLOWLIST[page] ?? [];
    const expected = allowed.flatMap((a) =>
      Array<string>(a.count).fill(a.token)
    );

    expect(findMultiColumnGrids(source).sort()).toEqual(expected.sort());
  });

  it.each(CONVERTED_PAGES)('%s only has allowed pairs', (page) => {
    const source = fs.readFileSync(path.join(PAGES_ROOT, page), 'utf8');

    expect(findPairs(source)).toEqual(PAIR_ALLOWLIST[page] ?? []);
  });

  it.each(CONVERTED_PAGES)(
    '%s only uses SETTINGS_WIDE when allowed',
    (page) => {
      const source = fs.readFileSync(path.join(PAGES_ROOT, page), 'utf8');
      const usesWide = /SETTINGS_WIDE/.test(
        source.replace(/import[^;]*;/g, '')
      );

      expect(usesWide).toBe(WIDE_ALLOWED.includes(page));
    }
  );

  it('exports SETTINGS_WIDE and an aligned, breakpoint-aware SETTINGS_PAIR', () => {
    expect(SETTINGS_WIDE).toBeTruthy();
    expect(SETTINGS_PAIR).toContain('items-end');
    expect(SETTINGS_PAIR).toContain('md:grid-cols-2');
    expect(SETTINGS_PAIR).not.toContain('lg:grid-cols-1');
  });

  it('keeps the column full width below xl and half width from xl up', () => {
    expect(SETTINGS_COLUMN).toContain('w-full');
    expect(SETTINGS_COLUMN).toContain('xl:w-1/2');
    expect(SETTINGS_COLUMN).not.toContain('lg:w-1/2');
  });

  it('covers every page under settings/ and authentication/', () => {
    const listPages = (dir: string): string[] =>
      fs
        .readdirSync(path.join(PAGES_ROOT, dir), { withFileTypes: true })
        .flatMap((entry) => {
          const rel = `${dir}/${entry.name}`;
          if (entry.isDirectory()) return listPages(rel);
          return entry.name.endsWith('.tsx') ? [rel] : [];
        });

    const all = [...listPages('settings'), ...listPages('authentication')];
    const uncovered = all.filter(
      (page) => !CONVERTED_PAGES.includes(page) && !EXEMPT_PAGES.includes(page)
    );

    expect(uncovered).toEqual([]);
  });
});

describe('guard helpers', () => {
  it('findMultiColumnGrids rejects every multi-column class', () => {
    const source =
      '<div className="md:grid-cols-4 grid-cols-10 grid-cols-2 xl:grid-cols-3 grid-cols-1">';

    expect(findMultiColumnGrids(source)).toEqual([
      'md:grid-cols-4',
      'grid-cols-10',
      'grid-cols-2',
      'xl:grid-cols-3',
    ]);
  });

  it('findPairs returns the first two field names of each pair', () => {
    const source = `
      <div className={SETTINGS_PAIR}>
        <FormField name="minX" /><FormField name="maxX" />
      </div>
      <div className={SETTINGS_PAIR}>
        <FormField name="a" /><FormField name="b" /><FormField name="c" />
      </div>`;

    expect(findPairs(source)).toEqual([
      ['minX', 'maxX'],
      ['a', 'b'],
    ]);
  });

  it('an unknown pair differs from the allowlist', () => {
    const source =
      '<div className={SETTINGS_PAIR}><F name="warnA" /><F name="warnB" /></div>';

    expect(findPairs(source)).not.toEqual(
      PAIR_ALLOWLIST['settings/comments.tsx']
    );
  });
});
