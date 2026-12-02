import { describe, expect, it } from 'vitest';

import { OTHER_CATEGORY, groupWidgetsByCategory } from './widget-categories';
import { CoreWidgetDefinitions, WIDGET_CATEGORIES } from './widget-definitions';

const keysOf = (group: { widgets: [string, unknown][] }) =>
  group.widgets.map(([key]) => key);

describe('groupWidgetsByCategory', () => {
  it('gives every core widget a known category', () => {
    const ids = WIDGET_CATEGORIES.map((c) => c.id);
    Object.entries(CoreWidgetDefinitions).forEach(([, widget]) => {
      expect(ids).toContain(widget.category);
    });
  });

  it('groups core widgets under the five headings in openstad.org order', () => {
    const groups = groupWidgetsByCategory(CoreWidgetDefinitions, '');
    expect(groups.map((g) => g.id)).toEqual([
      'inform',
      'respond',
      'ideas',
      'choices',
      'manage',
    ]);
    expect(groups.map((g) => g.label)).toEqual([
      'Informeren en activeren',
      'Reageren',
      'Ideeën vormen',
      'Keuzes maken en prioriteren',
      'Beheren',
    ]);
    expect(keysOf(groups[0])).toEqual([
      'datecountdownbar',
      'agenda',
      'counter',
    ]);
    expect(keysOf(groups[1])).toEqual([
      'enquete',
      'documentmap',
      'likes',
      'comments',
    ]);
    expect(keysOf(groups[2])).toEqual([
      'resourcewithmap',
      'resourcesmap',
      'resourceform',
      'resourcedetail',
      'rawresource',
      'resourceoverview',
    ]);
    expect(keysOf(groups[3])).toEqual([
      'begrootmodule',
      'choiceguide',
      'choiceguideResults',
      'simplevoting',
      'distributionmodule',
    ]);
    expect(keysOf(groups[4])).toEqual([
      'account',
      'activity',
      'multiprojectresourceoverview',
    ]);
  });

  it('never returns hidden widgets', () => {
    const keys = groupWidgetsByCategory(CoreWidgetDefinitions, '').flatMap(
      keysOf
    );
    expect(keys).not.toContain('resourcedetailwithmap');
    expect(keys).not.toContain('resourcedetailmap');
  });

  it('filters case-insensitively and hides headings without matches', () => {
    const groups = groupWidgetsByCategory(CoreWidgetDefinitions, 'TELLER');
    expect(groups.map((g) => g.id)).toEqual(['inform']);
    expect(keysOf(groups[0])).toEqual(['counter']);
  });

  it('puts a plugin widget without category in a last "Overige widgets" group', () => {
    const groups = groupWidgetsByCategory(
      {
        ...CoreWidgetDefinitions,
        pluginwidget: { name: 'Plugin', description: '', image: '' },
      },
      ''
    );
    const last = groups[groups.length - 1];
    expect(last.id).toBe(OTHER_CATEGORY.id);
    expect(last.label).toBe('Overige widgets');
    expect(keysOf(last)).toEqual(['pluginwidget']);
  });

  it('puts a widget with an unknown category in the other group', () => {
    const groups = groupWidgetsByCategory(
      {
        pluginwidget: {
          name: 'Plugin',
          description: '',
          image: '',
          category: 'nonsense',
        },
      },
      ''
    );
    expect(groups.map((g) => g.id)).toEqual(['other']);
  });

  it('has no other group when all widgets are categorised', () => {
    const groups = groupWidgetsByCategory(CoreWidgetDefinitions, '');
    expect(groups.find((g) => g.id === 'other')).toBeUndefined();
  });

  it('returns no groups when the search matches nothing', () => {
    expect(groupWidgetsByCategory(CoreWidgetDefinitions, 'zzzzz')).toEqual([]);
  });
});
