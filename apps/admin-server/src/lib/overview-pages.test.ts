import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const PAGES_DIR = join(__dirname, '..', 'pages');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const OVERVIEW_MARKERS = [
  'Paginator',
  'filter-button',
  'sortButton(',
  'pageLimit',
  'pageSize',
];
const STATE_HOOK =
  /useOverviewState|useClientOverview|use[A-Z]\w*OverviewState/;

const overviewFiles = walk(PAGES_DIR)
  .filter((f) => f.endsWith('.tsx') && !/\.test\.tsx?$/.test(f))
  .filter((f) => {
    const source = readFileSync(f, 'utf8');
    return OVERVIEW_MARKERS.some((marker) => source.includes(marker));
  })
  .map((f) => f.slice(PAGES_DIR.length + 1));

describe('admin overview pages remember their state', () => {
  it('matches the known overview list exactly (add a new overview page here on purpose)', () => {
    const known = [
      'projects/[project]/resources/index.tsx',
      'projects/[project]/comments/index.tsx',
      'projects/[project]/votes.tsx',
      'projects/[project]/unique-codes/index.tsx',
      'projects/[project]/submissions/index.tsx',
      'projects/[project]/choiceguide-results/index.tsx',
      'users/index.tsx',
      'projects/index.tsx',
      'projects/[project]/tags/index.tsx',
      'projects/[project]/statuses/index.tsx',
      'projects/[project]/widgets/index.tsx',
      'projects/[project]/areas/index.tsx',
      'projects/[project]/authentication/access-codes/index.tsx',
    ];
    expect([...overviewFiles].sort()).toEqual([...known].sort());
  });

  it('every overview page uses a state hook', () => {
    const missing = overviewFiles.filter(
      (f) => !STATE_HOOK.test(readFileSync(join(PAGES_DIR, f), 'utf8'))
    );
    expect(missing).toEqual([]);
  });
});
