import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { SelectContent, SelectContentScrollable } from './select';

vi.mock('@radix-ui/react-select', () => {
  const make = (tag: string) =>
    React.forwardRef<any, any>(
      ({ className, style, children, asChild, position, ...rest }, ref) =>
        asChild && React.isValidElement(children)
          ? children
          : React.createElement(tag, { ref, className, style }, children)
    );
  return {
    Root: make('div'),
    Group: make('div'),
    Value: make('span'),
    Trigger: make('button'),
    Icon: make('span'),
    Portal: ({ children }: any) => <>{children}</>,
    Content: make('div'),
    Viewport: make('div'),
    Label: make('div'),
    Item: make('div'),
    ItemIndicator: make('span'),
    ItemText: make('span'),
    Separator: make('div'),
  };
});

vi.mock('@radix-ui/react-scroll-area', () => {
  const make = (tag: string) =>
    React.forwardRef<any, any>(
      ({ className, style, children, orientation, type, ...rest }, ref) =>
        React.createElement(tag, { ref, className, style }, children)
    );
  return {
    Root: make('div'),
    Viewport: make('div'),
    Scrollbar: make('div'),
    Thumb: make('div'),
  };
});

const CAP =
  /max-h-\[min\(16\.5rem,var\(--radix-select-content-available-height\)\)\]/;

describe('select max height', () => {
  it('SelectContent caps its height', () => {
    const html = renderToStaticMarkup(<SelectContent>x</SelectContent>);
    expect(html).toMatch(CAP);
    expect(html).not.toContain('h-[var(--radix-select-trigger-height)]');
  });

  it('SelectContentScrollable uses the same cap and no fixed height', () => {
    const html = renderToStaticMarkup(
      <SelectContentScrollable>x</SelectContentScrollable>
    );
    expect(html).toMatch(CAP);
    expect(html).not.toContain('height:240px');
    expect(html).not.toContain('max-h-60');
  });
});
