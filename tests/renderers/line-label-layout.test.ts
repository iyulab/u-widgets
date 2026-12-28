import { describe, it, expect } from 'vitest';
import { highestRowUnder, placeLineLabels, type LineLabel, type LineLabelPlace } from '../../src/renderers/line-label-layout.js';

const covers = ({ x, width }: LineLabel, { align }: LineLabelPlace) =>
  align === 'center' ? [x - width / 2, x + width / 2] : align === 'right' ? [x - 3 - width, x - 3] : [x + 3, x + 3 + width];

/** No two labels of one row share a pixel. */
function expectApart(labels: LineLabel[], places: LineLabelPlace[]) {
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
    if (places[i].row !== places[j].row) continue;
    const [a, b] = [covers(labels[i], places[i]), covers(labels[j], places[j])];
    expect(a[1] <= b[0] || b[1] <= a[0], `${i} and ${j}: ${a} / ${b}`).toBe(true);
  }
}

describe('placeLineLabels', () => {
  it('leaves labels with room centred on their lines', () => {
    expect(placeLineLabels([{ x: 100, width: 60 }, { x: 300, width: 60 }], 600)).toEqual([{ align: 'center', row: 0 }, { align: 'center', row: 0 }]);
  });

  it('parts two that meet — the left one ends at its line, the right one starts at its own, whatever their order', () => {
    expect(placeLineLabels([{ x: 150, width: 90 }, { x: 140, width: 20 }], 600)).toEqual([{ align: 'left', row: 0 }, { align: 'right', row: 0 }]);
  });

  it('sets a lone label that would leave the canvas beside its line; one no side has room for stays centred', () => {
    expect(placeLineLabels([{ x: 40, width: 90 }], 300)).toEqual([{ align: 'left', row: 0 }]);
    expect(placeLineLabels([{ x: 280, width: 90 }], 300)).toEqual([{ align: 'right', row: 0 }]);
    expect(placeLineLabels([{ x: 150, width: 400 }], 300)).toEqual([{ align: 'center', row: 0 }]);
  });

  it('goes a row up where parting would leave the canvas or meet a third', () => {
    const edge = [{ x: 30, width: 50 }, { x: 40, width: 90 }];
    expect(placeLineLabels(edge, 600)[1].row).toBe(1);
    const three = [{ x: 200, width: 80 }, { x: 205, width: 80 }, { x: 210, width: 80 }];
    const places = placeLineLabels(three, 600);
    expectApart(three, places);
    expect(places.map((p) => p.row)).toEqual([0, 0, 1]);
  });

  it('keeps any crowd apart', () => {
    const labels = Array.from({ length: 9 }, (_, i) => ({ x: 40 + ((i * 37) % 90), width: 30 + ((i * 53) % 70) }));
    expectApart(labels, placeLineLabels(labels, 400));
  });
});

describe('highestRowUnder', () => {
  const name = { x: 50, width: 80 };
  it('answers the highest row that stands under a name', () => {
    const labels = [{ x: 60, width: 60 }, { x: 70, width: 60 }, { x: 400, width: 60 }];
    const places: LineLabelPlace[] = [{ align: 'center', row: 0 }, { align: 'center', row: 1 }, { align: 'center', row: 2 }];
    expect(highestRowUnder([name], labels, places)).toBe(1);
  });
  it('answers -1 when no label meets a name, or there is none', () => {
    expect(highestRowUnder([name], [{ x: 200, width: 60 }], [{ align: 'center', row: 0 }])).toBe(-1);
    expect(highestRowUnder([], [{ x: 50, width: 60 }], [{ align: 'center', row: 0 }])).toBe(-1);
  });
  it('counts where the label really stands, beside its line', () => {
    const label = { x: 95, width: 60 };
    expect(highestRowUnder([name], [label], [{ align: 'center', row: 0 }])).toBe(0);
    expect(highestRowUnder([name], [label], [{ align: 'left', row: 0 }])).toBe(-1);
  });
});
