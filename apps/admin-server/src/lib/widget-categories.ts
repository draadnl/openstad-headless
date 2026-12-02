import type {
  WidgetDefinitionEntry,
  WidgetDefinitionsMap,
} from '@/hooks/use-widget-definitions';
import { WIDGET_CATEGORIES } from '@/lib/widget-definitions';

export const OTHER_CATEGORY = { id: 'other', label: 'Overige widgets' };

export type WidgetCategoryGroup = {
  id: string;
  label: string;
  widgets: [string, WidgetDefinitionEntry][];
};

export function groupWidgetsByCategory(
  definitions: WidgetDefinitionsMap,
  search: string
): WidgetCategoryGroup[] {
  const term = search.toLowerCase();
  const visible = Object.entries(definitions).filter(
    ([, widget]) => !widget.hidden && widget.name.toLowerCase().includes(term)
  );

  const known = new Set<string>(WIDGET_CATEGORIES.map((c) => c.id));
  const headings = [...WIDGET_CATEGORIES, OTHER_CATEGORY];

  return headings
    .map((heading) => ({
      id: heading.id,
      label: heading.label,
      widgets: visible.filter(([, widget]) => {
        const category =
          widget.category && known.has(widget.category)
            ? widget.category
            : OTHER_CATEGORY.id;
        return category === heading.id;
      }),
    }))
    .filter((group) => group.widgets.length > 0);
}
