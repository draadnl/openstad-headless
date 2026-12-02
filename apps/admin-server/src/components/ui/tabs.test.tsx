// @vitest-environment jsdom
import { act } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function Demo({ value }: { value: string }) {
  return (
    <Tabs value={value}>
      <TabsList>
        <TabsTrigger value="a">A</TabsTrigger>
        <TabsTrigger value="b">B</TabsTrigger>
      </TabsList>
      <TabsContent value="a">one</TabsContent>
      <TabsContent value="b">two</TabsContent>
    </Tabs>
  );
}

const trigger = (label: string) =>
  Array.from(container.querySelectorAll<HTMLElement>('[role="tab"]')).find(
    (t) => t.textContent === label
  )!;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('TabsTrigger', () => {
  it('marks only the active tab with data-state="active"', () => {
    act(() => root.render(<Demo value="a" />));
    expect(trigger('A').getAttribute('data-state')).toBe('active');
    expect(trigger('B').getAttribute('data-state')).toBe('inactive');
  });

  it('gives the active tab dark, semi-bold, underlined text', () => {
    act(() => root.render(<Demo value="a" />));
    const cls = trigger('A').className;
    expect(cls).toContain('data-[state=active]:text-foreground');
    expect(cls).toContain('data-[state=active]:font-semibold');
    expect(cls).toContain('data-[state=active]:underline');
    expect(cls).not.toContain('data-[state=active]:text-primary');
  });

  it('no longer uses the white active background', () => {
    act(() => root.render(<Demo value="a" />));
    expect(trigger('A').className).not.toContain(
      'data-[state=active]:bg-background'
    );
  });

  it('moves the active state when the value changes', () => {
    act(() => root.render(<Demo value="a" />));
    act(() => root.render(<Demo value="b" />));
    expect(trigger('B').getAttribute('data-state')).toBe('active');
    expect(trigger('A').getAttribute('data-state')).toBe('inactive');
  });
});
