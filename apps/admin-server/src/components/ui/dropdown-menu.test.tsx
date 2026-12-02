import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { DropdownMenuContent } from './dropdown-menu';

vi.mock('@radix-ui/react-dropdown-menu', () => {
  const make = (tag: string) =>
    React.forwardRef<any, any>(
      ({ className, style, children, sideOffset, ...rest }, ref) =>
        React.createElement(tag, { ref, className, style }, children)
    );
  return {
    Root: make('div'),
    Trigger: make('button'),
    Group: make('div'),
    Sub: make('div'),
    RadioGroup: make('div'),
    SubTrigger: make('div'),
    SubContent: make('div'),
    Content: make('div'),
    Item: make('div'),
    CheckboxItem: make('div'),
    RadioItem: make('div'),
    ItemIndicator: make('span'),
    Label: make('div'),
    Separator: make('div'),
    Portal: ({ children }: any) => <>{children}</>,
  };
});

describe('DropdownMenuContent', () => {
  it('caps its height and scrolls vertically', () => {
    const html = renderToStaticMarkup(
      <DropdownMenuContent>x</DropdownMenuContent>
    );
    expect(html).toMatch(
      /max-h-\[min\(16\.5rem,var\(--radix-dropdown-menu-content-available-height\)\)\]/
    );
    expect(html).toContain('overflow-y-auto');
    expect(html).toContain('overflow-x-hidden');
    expect(html).not.toMatch(/overflow-hidden /);
  });
});
