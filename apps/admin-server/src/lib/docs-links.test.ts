import { describe, expect, it } from 'vitest';

import {
  DOCS_BASE_URL,
  SETTINGS_DOCS,
  WIDGET_DOCS,
  getDocsLink,
} from './docs-links';

describe('getDocsLink', () => {
  it.each(Object.entries(SETTINGS_DOCS))(
    'returns the docs URL for settings route %s',
    (route, path) => {
      expect(getDocsLink(route)).toBe(DOCS_BASE_URL + path);
    }
  );

  it('maps the expected settings routes', () => {
    expect(Object.keys(SETTINGS_DOCS).sort()).toEqual(
      [
        '/projects/[project]/settings',
        ...[
          'alloweddomains',
          'comments',
          'design',
          'map',
          'notifications',
          'users',
          'voting',
        ].map((x) => `/projects/[project]/settings/${x}`),
        '/settings/globaltags/create',
        '/settings/globaltags/[tag]',
      ].sort()
    );
  });

  it('returns the agenda URL for an agenda widget sub page', () => {
    expect(getDocsLink('/projects/[project]/widgets/agenda/[id]/display')).toBe(
      DOCS_BASE_URL + 'widgets/agenda'
    );
  });

  it('returns the tags URL for the global tags pages', () => {
    expect(getDocsLink('/settings/globaltags/create')).toBe(
      'https://openstad.org/docs/admin/tags'
    );
    expect(getDocsLink('/settings/globaltags/[tag]')).toBe(
      'https://openstad.org/docs/admin/tags'
    );
  });

  it('returns the interactive map URL for a resourcewithmap widget', () => {
    expect(
      getDocsLink('/projects/[project]/widgets/resourcewithmap/[id]')
    ).toBe(DOCS_BASE_URL + 'widgets/interactieve-kaart');
  });

  it.each(Object.entries(WIDGET_DOCS))(
    'returns the docs URL for widget type %s',
    (type, path) => {
      expect(
        getDocsLink(`/projects/[project]/widgets/${type}/[id]/display`)
      ).toBe(DOCS_BASE_URL + path);
    }
  );

  it.each([
    '/projects/[project]/widgets/[...widgetPath]',
    '/settings',
    '/projects/[project]/settings/resource',
    '/projects/[project]/settings/tags',
    '/projects/[project]/settings/data-scope',
    '/projects/[project]/settings/api-tokens',
    '/projects/[project]/settings/certificates',
    '/projects/[project]/widgets/resourcedetailmap/[id]',
    '/projects/[project]/widgets/resourcedetailwithmap/[id]',
    '/projects/[project]/widgets/basemap/[id]',
  ])('returns undefined for %s', (route) => {
    expect(getDocsLink(route)).toBeUndefined();
  });

  it('only has non-empty string values without whitespace', () => {
    for (const map of [SETTINGS_DOCS, WIDGET_DOCS]) {
      for (const value of Object.values(map)) {
        expect(typeof value).toBe('string');
        expect(value.length).toBeGreaterThan(0);
        expect(value).not.toMatch(/\s/);
      }
    }
  });

  it('resolves every mapped URL under the base without whitespace', () => {
    const urls = [
      ...Object.keys(SETTINGS_DOCS).map((r) => getDocsLink(r)),
      ...Object.keys(WIDGET_DOCS).map((t) =>
        getDocsLink(`/projects/[project]/widgets/${t}/[id]/display`)
      ),
    ];
    for (const url of urls) {
      expect(url).toBeDefined();
      expect(url!.startsWith(DOCS_BASE_URL)).toBe(true);
      expect(url).not.toMatch(/\s/);
    }
  });
});
