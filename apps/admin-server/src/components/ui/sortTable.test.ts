import { describe, expect, it } from 'vitest';

import { applySort } from './sortTable';

const rows = [
  { id: 2, name: 'b' },
  { id: 3, name: 'C' },
  { id: 1, name: 'a' },
];

describe('applySort', () => {
  it('sorts "up" with the sort function as written', () => {
    expect(applySort('id', 'up', rows).map((r) => r.id)).toEqual([3, 2, 1]);
    expect(applySort('name', 'up', rows).map((r) => r.name)).toEqual([
      'a',
      'b',
      'C',
    ]);
  });

  it('reverses for "down"', () => {
    expect(applySort('id', 'down', rows).map((r) => r.id)).toEqual([1, 2, 3]);
  });

  it('does not mutate the input', () => {
    const copy = [...rows];
    applySort('id', 'up', rows);
    expect(rows).toEqual(copy);
  });

  it('returns the same data for an unknown key', () => {
    expect(applySort('nope', 'up', rows)).toBe(rows);
  });
});
