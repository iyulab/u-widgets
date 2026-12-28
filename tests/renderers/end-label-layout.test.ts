import { describe, it, expect } from 'vitest';
import { placeEndLabels, END_DOT_SIZE, type EndLabel } from '../../src/renderers/end-label-layout.js';

const H = 14;
const at = (...ys: number[]): EndLabel[] => ys.map((y) => ({ x: 300, y, width: 24 }));
/** The top of each figure, as the chart engine draws it: `distance` counts from the dot's edge. */
const tops = (labels: EndLabel[], floor = 300) => placeEndLabels(labels, H, floor)
  .map((p, i) => (p.position === 'top' ? labels[i].y - END_DOT_SIZE / 2 - p.distance - H : labels[i].y + END_DOT_SIZE / 2 + p.distance));
const apart = (values: number[]) => [...values].sort((a, b) => a - b).every((v, i, all) => i === 0 || v - all[i - 1] >= H);

describe('placeEndLabels', () => {
  it('leaves figures with room over their points', () => {
    expect(placeEndLabels(at(40, 150), H, 300)).toEqual([{ position: 'top', distance: 6 }, { position: 'top', distance: 6 }]);
  });

  it('puts the lower of two that meet under its point, whichever comes first', () => {
    expect(placeEndLabels(at(115, 100), H, 300).map((p) => p.position)).toEqual(['bottom', 'top']);
  });

  it('keeps a figure off the dot of the line above it', () => {
    const [upper, lower] = tops(at(100, 118));
    expect(upper).toBeLessThan(100);
    expect(lower).toBeGreaterThan(118);
  });

  it('stacks more than two in the order of their points, none over another or over a dot', () => {
    const labels = at(100, 104, 108, 112);
    const placed = tops(labels);
    expect(apart(placed)).toBe(true);
    expect([...placed].sort((a, b) => a - b)).toEqual(placed);
    for (const top of placed) expect(labels.every(({ y }) => top >= y + END_DOT_SIZE / 2 || top + H <= y - END_DOT_SIZE / 2)).toBe(true);
  });

  it('stands all of them over the points where there is no room under the plot, and under where there is none over', () => {
    const low = tops(at(290, 296));
    expect(Math.max(...low) + H).toBeLessThan(290);
    expect(apart(low)).toBe(true);
    const high = tops(at(8, 12));
    expect(Math.min(...high)).toBeGreaterThan(12);
    expect(apart(high)).toBe(true);
  });

  it('NEGATIVE — points at the same height but far apart along the axis do not meet', () => {
    const labels = [{ x: 100, y: 80, width: 24 }, { x: 300, y: 80, width: 24 }];
    expect(placeEndLabels(labels, H, 300).every((p) => p.position === 'top')).toBe(true);
  });
});
