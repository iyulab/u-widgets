import type { UWidgetSpec } from '../core/types.js';
import { readTimes } from '../core/times.js';

type Row = Record<string, unknown>;

/** Long rows — one per category and group — laid out as a chart draws them: a row per category, a field per series. */
export interface SplitSeries {
  /** `x` holds the category, `fields[i]` the value of series `i`. */
  rows: Row[];
  fields: string[];
  names: string[];
  /** The row of the data that series `i` has its value from at category `at`; none where the data has no such row. */
  rowOf(at: number, i: number): number | undefined;
}

/**
 * One series per value of `color` (and per field of `y`, where there are several), in the order the values first appear.
 * A category two rows of one group share is repeated rather than losing one of them. Categories keep the order of the data;
 * times and numbers that run one way within every group run that way in the whole, so groups measured at different times
 * still make one axis.
 */
export function splitSeries(data: readonly Row[], x: string, y: readonly string[], color: string): SplitSeries {
  const groups = new Map<string, number>();
  const members: unknown[][] = [];
  // Per category: its places on the axis, and how many of them each group has filled.
  const places = new Map<string, { slots: { x: unknown; from: number[] }[]; filled: number[] }>();
  data.forEach((row, index) => {
    const name = String(row[color] ?? 'unknown');
    if (!groups.has(name)) {
      groups.set(name, members.length);
      members.push([]);
    }
    const g = groups.get(name)!;
    members[g]!.push(row[x]);
    const key = String(row[x] ?? '');
    if (!places.has(key)) places.set(key, { slots: [], filled: [] });
    const { slots, filled } = places.get(key)!;
    const n = filled[g] ?? 0;
    filled[g] = n + 1;
    (slots[n] ??= { x: row[x], from: [] }).from[g] = index;
  });

  const slots = inOrder([...places.values()].flatMap((place) => place.slots), members);
  const series = [...groups].flatMap(([name, g]) => y.map((field) => ({ g, field, name: y.length > 1 ? `${name} ${field}` : name })));
  return {
    rows: slots.map((slot) => ({
      x: slot.x,
      ...Object.fromEntries(series.map(({ g, field }, i) => [`y${i}`, slot.from[g] === undefined ? null : data[slot.from[g]!]![field] ?? null])),
    })),
    fields: series.map((_, i) => `y${i}`),
    names: series.map((s) => s.name),
    rowOf: (at, i) => slots[at]?.from[series[i]!.g],
  };
}

function inOrder<T extends { x: unknown }>(slots: T[], members: unknown[][]): T[] {
  const rank = (values: unknown[]) => readTimes(values)?.map(Number) ?? (values.every((v) => typeof v === 'number') ? (values as number[]) : undefined);
  const ranks = rank(slots.map((s) => s.x));
  if (!ranks) return slots;
  const runs = members.map((m) => rank(m)!);
  if (runs.every((run) => run.length < 2)) return slots;
  const go = [1, -1].find((way) => runs.every((run) => run.every((v, i) => i === 0 || (v - run[i - 1]!) * way >= 0)));
  if (!go) return slots;
  return slots.map((slot, i) => ({ slot, at: ranks[i]! })).sort((a, b) => (a.at - b.at) * go).map(({ slot }) => slot);
}

/** Whether a bar, line or area chart draws a series per value of a field (`mapping.color`) — its categories are then not rows of the data. */
export function splitsSeries(spec: UWidgetSpec): boolean {
  return /^chart\.(bar|line|area)$/.test(spec.widget) && !!spec.mapping?.color;
}
