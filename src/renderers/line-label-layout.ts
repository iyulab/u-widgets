/** A label over a vertical reference line: where the line stands and how wide its words are, in pixels. */
export interface LineLabel {
  x: number;
  width: number;
}

/** Where a label goes: centred on its line, or ending / starting at it, on a row counted up from the plot's top edge. */
export interface LineLabelPlace {
  align: 'center' | 'left' | 'right';
  row: number;
}

const GAP = 6;

/** The pixels a label covers, from left to right, for a way of setting it at its line. */
function span({ x, width }: LineLabel, align: LineLabelPlace['align']): [number, number] {
  if (align === 'center') return [x - width / 2, x + width / 2];
  // A little off the line, so two labels that meet at two lines a pixel apart are still two.
  return align === 'right' ? [x - GAP / 2 - width, x - GAP / 2] : [x + GAP / 2, x + GAP / 2 + width];
}

/**
 * Lay the labels of vertical reference lines out together, so none is written over another. Each is centred on its
 * line where it has the room, else set beside it, on the canvas. Where two neighbours would overlap, the left one ends at its line and the right one
 * starts at its own; where that does not free them either, a label goes a row up.
 *
 * @param labels - In any order; the result is in the same order.
 * @param canvas - The width the labels must stay within.
 */
export function placeLineLabels(labels: LineLabel[], canvas: number): LineLabelPlace[] {
  const inside = ([from, to]: [number, number]) => from >= 0 && to <= canvas;
  // Centred, or at the side of its line that keeps it on the canvas.
  const own = (label: LineLabel): LineLabelPlace['align'] => (['center', 'left', 'right'] as const).find((align) => inside(span(label, align))) ?? 'center';
  const places: LineLabelPlace[] = labels.map((label) => ({ align: own(label), row: 0 }));
  const order = labels.map((_, i) => i).sort((a, b) => labels[a].x - labels[b].x);
  /** Whether label `i`, set this way, is clear of every label already standing on `row`. */
  const clear = (i: number, align: LineLabelPlace['align'], row: number, placed: number[]) => {
    const [from, to] = span(labels[i], align);
    return placed.every((j) => {
      if (places[j].row !== row) return true;
      const [f, t] = span(labels[j], places[j].align);
      return to + GAP <= f || t + GAP <= from;
    });
  };

  const placed: number[] = [];
  for (const i of order) {
    const previous = placed[placed.length - 1];
    if (!clear(i, places[i].align, 0, placed)) {
      const others = placed.slice(0, -1);
      const parted = places[previous].row === 0
        && inside(span(labels[previous], 'right')) && inside(span(labels[i], 'left'))
        && clear(previous, 'right', 0, others) && clear(i, 'left', 0, others);
      if (parted) {
        places[previous] = { align: 'right', row: 0 };
        places[i] = { align: 'left', row: 0 };
      } else {
        const ways = (['center', 'left', 'right'] as const).filter((align) => inside(span(labels[i], align)));
        for (let row = 0; ; row++) {
          const align = (ways.length > 0 ? ways : (['center'] as const)).find((way) => clear(i, way, row, placed));
          if (!align) continue;
          places[i] = { align, row };
          break;
        }
      }
    }
    placed.push(i);
  }
  return places;
}

/** The highest row on which a placed label stands under one of these names, each centred on its `x`; -1 when none does. */
export function highestRowUnder(names: LineLabel[], labels: LineLabel[], places: LineLabelPlace[]): number {
  return Math.max(-1, ...places.filter(({ align }, i) => {
    const [from, to] = span(labels[i], align);
    return names.some((name) => {
      const [f, t] = span(name, 'center');
      return from < t + GAP && f < to + GAP;
    });
  }).map(({ row }) => row));
}
