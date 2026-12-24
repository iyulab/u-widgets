import { escapeHtml } from '../core/escape.js';
import { normalizeTone } from '../core/tone-names.js';

/** One bar of a waterfall: what it is called, its own value, and where it stands on the axis. */
export interface WaterfallStep {
  label: string;
  /** The row's value — a change, or for a total the level itself. */
  value: number;
  total: boolean;
  /** The bar's two ends; the running level after it is `value` for a total, else `from + value`. */
  from: number;
  to: number;
  tone?: string;
}

/**
 * Rows as bars: a change starts at the running level, a total stands from zero and resets the level to its own value (a
 * leading total is an opening balance, a trailing one a closing balance — not added, or it would be drawn at twice its size).
 */
export function waterfallSteps(
  rows: Record<string, unknown>[],
  fields: { x: string; y: string; total?: string; tone?: string },
): WaterfallStep[] {
  let level = 0;
  return rows.map((row) => {
    const value = Number(row[fields.y] ?? 0) + 0; // a −0 is written and drawn as 0
    const total = fields.total != null && !!row[fields.total];
    const from = total ? 0 : level;
    level = from + value;
    return {
      label: String(row[fields.x] ?? ''),
      value,
      total,
      from,
      to: level,
      tone: fields.tone ? normalizeTone(row[fields.tone], 'chart.waterfall') : undefined,
    };
  });
}

const CONNECTORS = 'Connectors';

/** The gap between bars, as a part of a category's width — ECharts' own, named so that the connectors know where a bar ends. */
const BAR_GAP = 0.2;

interface CustomApi {
  value: (dim: number) => unknown;
  coord: (point: number[]) => number[];
  size: (delta: number[]) => number[];
  visual: (key: string) => unknown;
}

/** From the end of a bar to the start of the next, at the level between them. */
function drawConnector(_params: unknown, api: CustomApi): Record<string, unknown> {
  const [centre, y] = api.coord([Number(api.value(0)), Number(api.value(1))]);
  const band = api.size([1, 0])[0];
  const y1 = Math.floor(y) + 0.5;
  return {
    type: 'line',
    shape: { x1: centre + band * (1 - BAR_GAP) / 2, y1, x2: centre + band * (1 + BAR_GAP) / 2, y2: y1 },
    style: { stroke: api.visual('color'), fill: null, lineWidth: 1 },
  };
}

type Cell = number | null | { value: number; itemStyle: { color: string } };

/**
 * The stacked series that draw the steps: an invisible base up to each bar, then the bar in the series of its kind. ECharts
 * stacks values above zero and below it apart, so a bar on one side stands on a base of that side, and a bar that crosses
 * zero — a loss larger than what was left — has no base and two parts, the lower one in a second series of the same name
 * (and so the same colour).
 */
export function waterfallSeries(steps: WaterfallStep[], connectors: boolean, colors: unknown = []): Record<string, unknown>[] {
  const kindOf = (s: WaterfallStep) => (s.total ? 'Total' : s.value >= 0 ? 'Positive' : 'Negative');
  const ends = steps.map((s) => [Math.min(s.from, s.to), Math.max(s.from, s.to)] as const);
  const crosses = ([low, high]: readonly [number, number]) => low < 0 && high > 0;
  const cell = (s: WaterfallStep, value: number): Cell =>
    (s.tone ? { value, itemStyle: { color: `var(--u-widget-tone-${s.tone})` } } : value);

  const series: Record<string, unknown>[] = [{
    name: 'Base',
    type: 'bar',
    stack: 'waterfall',
    barCategoryGap: `${BAR_GAP * 100}%`,
    itemStyle: { borderColor: 'transparent', color: 'transparent' },
    emphasis: { itemStyle: { borderColor: 'transparent', color: 'transparent' } },
    data: ends.map(([low, high]) => (low >= 0 ? low : high <= 0 ? high : 0)),
  }];
  // A spec's own colours, in the order increase, decrease, total — the invisible base takes none of them.
  const own = (kind: string) => (Array.isArray(colors) ? colors[['Positive', 'Negative', 'Total'].indexOf(kind)] as string | undefined : undefined);
  const kinds = steps.some((s) => s.total) ? ['Positive', 'Negative', 'Total'] : ['Positive', 'Negative'];
  for (const part of ['upper', 'lower'] as const) {
    for (const kind of kinds) {
      const data = steps.map((s, i): Cell => {
        const [low, high] = ends[i];
        if (kindOf(s) !== kind) return null;
        if (part === 'lower') return crosses(ends[i]) ? cell(s, low) : null;
        return cell(s, crosses(ends[i]) ? high : high <= 0 && low < 0 ? low - high : high - low);
      });
      if (part === 'lower' && data.every((v) => v === null)) continue;
      series.push({
        name: kind,
        type: 'bar',
        stack: 'waterfall',
        // A total is a neutral slate unless told otherwise, apart from the changes.
        ...((own(kind) || kind === 'Total') && { itemStyle: { color: own(kind) ?? '#607d8b' } }),
        data,
      });
    }
  }

  if (connectors && steps.length > 1) {
    series.push({
      name: CONNECTORS,
      type: 'custom',
      silent: true,
      animation: false,
      tooltip: { show: false },
      itemStyle: { color: 'var(--u-widget-text-secondary, #64748b)' },
      encode: { x: 0, y: 1 },
      renderItem: drawConnector,
      data: steps.slice(0, -1).map((s, i) => [i, s.to]),
    });
  }
  return series;
}

/** A step's value in words: a change carries its sign, a total does not. */
export function stepText(step: WaterfallStep, format: (value: number) => string): string {
  return !step.total && step.value > 0 ? `+${format(step.value)}` : format(step.value);
}

/** The value over each bar — on the bar's top part, so one that crosses zero is labelled once. */
export function labelSteps(series: Record<string, unknown>[], steps: WaterfallStep[], format: (value: number) => string): void {
  const labelled = new Set<string>(['Base', CONNECTORS]);
  for (const s of series) {
    // The second series of a name holds the parts under zero.
    if (labelled.has(s.name as string)) continue;
    labelled.add(s.name as string);
    s.label = { show: true, position: 'top', formatter: ({ dataIndex }: { dataIndex: number }) => stepText(steps[dataIndex], format) };
  }
}

/** The tooltip names the bar and its value — not the stack it is drawn with. */
export function stepTooltip(steps: WaterfallStep[], format: (value: number) => string): (params: unknown) => string {
  return (params) => {
    const step = steps[([params].flat()[0] as { dataIndex: number }).dataIndex];
    return step ? `${escapeHtml(step.label)}<br/><b>${escapeHtml(stepText(step, format))}</b>` : '';
  };
}
