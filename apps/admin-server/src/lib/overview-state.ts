const STORAGE_KEY = 'openstad-admin-overview-state';

type Store = Record<string, Record<string, unknown>>;

function segments(path: string): string[] {
  const clean = path.split('#')[0].split('?')[0];
  return clean.split('/').filter(Boolean);
}

const MENU_SECTIONS: Record<string, string> = {
  widgets: 'settings',
  settings: 'settings',
  authentication: 'settings',
  tags: 'settings',
  statuses: 'settings',
  'unique-codes': 'settings',
  areas: 'settings',
  notifications: 'settings',
  statistics: 'data',
  resources: 'data',
  votes: 'data',
  comments: 'data',
  submissions: 'data',
  'choiceguide-results': 'data',
  duplicate: 'copy',
  export: 'copy',
};

export function boxKey(path: string): string {
  const parts = segments(path);
  return parts.length ? '/' + parts.join('/') : '/';
}

function sectionOf(path: string): string {
  const parts = segments(path);
  if (parts[0] === 'projects' && parts.length >= 3) {
    return `project:${parts[1]}:${MENU_SECTIONS[parts[2]] ?? parts[2]}`;
  }
  return parts.length ? '/' + parts[0] : '/';
}

export function isMenuPage(path: string): boolean {
  const parts = segments(path);
  if (parts.length === 1) return true;
  if (parts[0] === 'projects') {
    if (parts.length === 2 && parts[1] !== 'create') return true;
    if (parts.length === 3) return true;
    if (
      parts.length === 4 &&
      (parts[2] === 'settings' || parts[2] === 'authentication')
    ) {
      return true;
    }
  }
  return false;
}

export function isPageIndex(v: unknown): boolean {
  return Number.isInteger(v) && (v as number) >= 0;
}

export function isOneOf(options: readonly unknown[]) {
  return (v: unknown): boolean => options.includes(v);
}

function sameSection(box: string, url: string): boolean {
  const boxParts = segments(box);
  if (boxParts[0] === 'projects' && boxParts.length >= 3) {
    return sectionOf(box) === sectionOf(url);
  }
  return segments(url)[0] === boxParts[0];
}

function readStore(): Store {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Store)
      : {};
  } catch {
    return {};
  }
}

function writeStore(store: Store) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {}
}

export function readOverviewState(box: string): Record<string, unknown> | null {
  const entry = readStore()[box];
  return entry && typeof entry === 'object' && !Array.isArray(entry)
    ? entry
    : null;
}

export function writeOverviewState(
  box: string,
  state: Record<string, unknown>
) {
  writeStore({ ...readStore(), [box]: state });
}

/** Forgets every remembered box outside the menu section of `path`. */
export function pruneOverviewState(path: string) {
  if (!isMenuPage(path)) return;
  const store = readStore();
  const kept: Store = {};
  let changed = false;
  for (const box of Object.keys(store)) {
    if (sameSection(box, path)) kept[box] = store[box];
    else changed = true;
  }
  if (changed) writeStore(kept);
}
