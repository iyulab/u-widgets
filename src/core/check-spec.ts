import { help } from './catalog.js';
import { result, validate, type ValidationIssue, type ValidationResult } from './schema.js';
import { OPTION_TYPES, WIDGET_OPTIONS, getWidgetOptions } from './widget-meta.js';
import { safeLinkUrl } from './link.js';
import { checkMediaUrl, getMediaOrigins } from './media.js';
import { FRAMES, isFrame } from './frame.js';
import { infer } from './infer.js';
import { toRows } from './tabular.js';
import { parseDateText } from './format.js';
import { placeAmong, readTimes } from './times.js';

/** The options every widget reads, whatever its own list says: the frame it is drawn in, and whether that frame is compact (`u-widget` applies both to any widget). */
const UNIVERSAL_OPTIONS = new Set(['frame', 'compact']);

/** The top-level keys a spec may carry, besides `widget` — anything else is not read by any widget. */
const SPEC_KEYS = new Set([
  'id', 'title', 'description', 'data', 'mapping', 'fields', 'formdown', 'fieldStates', 'options', 'actions',
  'type', 'version', 'layout', 'columns', 'children', 'span', 'collapsed',
]);

/**
 * Validates a spec as {@link validate} does, and also holds it to what the catalog knows — for a spec someone (or
 * something) wrote by hand, before it is shown:
 *
 * - a `widget` the library does not have is an error (it would draw nothing useful);
 * - a top-level key no widget reads, an option the widget does not have, an option value of the wrong type, and a
 *   field a reference line or a series does not have (or of the wrong kind) are warnings, each naming what that place takes — and an option of the widget written at the top level says to
 *   move it into `options`.
 *
 * The widgets a `compose` holds are held to the same, and named by their place: `children[0]: …`.
 *
 * `validate` stays the lighter check a renderer runs; this one needs the catalog, so it lives in `./tools`.
 */
export function checkSpec(spec: unknown): ValidationResult {
  const base = validate(spec);
  if (!base.valid || spec === null || typeof spec !== 'object') return base;
  const found = checkCatalog(spec as Record<string, unknown>, help().map((info) => info.widget));
  return result([...base.issues, ...found.issues], [...base.warnings, ...found.warnings]);
}

/** What the catalog has against a spec `validate` found sound — its depth held, so the children are walked without a count. */
function checkCatalog(obj: Record<string, unknown>, known: readonly string[]): { issues: ValidationIssue[]; warnings: string[] } {
  const widget = obj.widget as string;
  const warnings: string[] = [];

  if (!known.includes(widget)) {
    const issue: ValidationIssue = { code: 'widget-unknown', params: { widget }, path: [] };
    const near = known.filter((name) => oneEditApart(name, widget) || oneEditApart(name.split('.').pop() ?? name, widget));
    if (near.length) warnings.push(`did you mean ${near.map((n) => `"${n}"`).join(', ')}?`);
    return { issues: [issue], warnings };
  }

  const optionKeys = new Set(widget in WIDGET_OPTIONS ? getWidgetOptions(widget).map((info) => info.key) : []);
  for (const key of Object.keys(obj)) {
    if (key === 'widget' || SPEC_KEYS.has(key)) continue;
    warnings.push(optionKeys.has(key)
      ? `"${key}" is an option of ${widget} — put it in options: { "${key}": … }`
      : `"${key}" is not read by any widget — a spec takes ${[...SPEC_KEYS].join(', ')}`);
  }

  const options = obj.options;
  if (options !== undefined && (options === null || typeof options !== 'object' || Array.isArray(options))) {
    warnings.push('options should be an object');
  } else if (options && widget in WIDGET_OPTIONS) {
    const allowed = new Map(getWidgetOptions(widget).map((info) => [info.key, info]));
    for (const [key, value] of Object.entries(options as Record<string, unknown>)) {
      const info = allowed.get(key);
      if (!info && UNIVERSAL_OPTIONS.has(key)) {
        const problem = key === 'compact' ? typeProblem(value, 'boolean') : undefined;
        if (problem) warnings.push(`options.compact ${problem}`);
        if (key === 'frame' && !isFrame(value) && value !== 'none') warnings.push(`options.frame ${JSON.stringify(value)} is not a frame — ${[...FRAMES, 'none'].join(', ')}`);
        continue;
      }
      if (!info) {
        warnings.push(allowed.size
          ? `options.${key} is not an option of ${widget} — it takes ${[...allowed.keys()].join(', ')}`
          : `options.${key} is not an option of ${widget} — it takes none`);
        continue;
      }
      const problem = typeProblem(value, info.type, info.enum);
      if (problem) warnings.push(`options.${key} ${problem}`);
      else if (info.items && Array.isArray(value)) warnings.push(...itemProblems(key, value));
    }
  }

  warnings.push(...mediaWarnings(widget, obj.data), ...linkWarnings(widget, obj));
  warnings.push(...timeLineWarnings(widget, obj), ...shareWarnings(widget, obj), ...xPlaceWarnings(widget, obj));
  // A chart may be drawn wholly through `options.echarts`, its rows left empty.
  if (widget.startsWith('chart.') && Array.isArray(obj.data) && obj.data.length === 0 && !(options as Record<string, unknown> | undefined)?.echarts && !(options as Record<string, unknown> | undefined)?.empty) warnings.push(`data is empty — ${widget} draws nothing until it has rows`);

  const issues: ValidationIssue[] = [];
  if (widget === 'compose') {
    (obj.children as Record<string, unknown>[]).forEach((child, i) => {
      const inner = checkCatalog(child, known);
      issues.push(...inner.issues.map((issue) => ({ ...issue, path: [`children[${i}]`, ...issue.path] })));
      warnings.push(...inner.warnings.map((w) => `children[${i}]: ${w}`));
    });
  }
  return { issues, warnings };
}

/**
 * The media URLs a widget will not request because the host restricted where media may load from
 * (`setMediaOrigins`) and the URL is outside — the widget draws its `alt` text instead, which a spec's author
 * would otherwise take for a broken image. With no restriction set a URL to another site is ordinary and says nothing.
 */
function mediaWarnings(widget: string, data: unknown): string[] {
  if (getMediaOrigins() === null) return [];
  const urls: Array<[string, unknown]> = [];
  const record = data !== null && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : undefined;
  if (widget === 'image' && record) urls.push(['data.src', record.src]);
  else if (widget === 'video' && record) {
    urls.push(['data.src', record.src], ['data.poster', record.poster]);
    if (Array.isArray(record.tracks)) record.tracks.forEach((t, i) => urls.push([`data.tracks[${i}].src`, (t as Record<string, unknown> | null)?.src]));
  } else if (widget === 'gallery' && Array.isArray(data)) {
    data.forEach((d, i) => urls.push([`data[${i}].src`, (d as Record<string, unknown> | null)?.src]));
  }

  const out: string[] = [];
  for (const [where, value] of urls) {
    if (typeof value !== 'string' || !value) continue;
    const media = checkMediaUrl(value);
    if (media.blocked) out.push(`${where} is outside the origins media may load from (setMediaOrigins) — it will not be requested`);
  }
  return out;
}

/** The URLs a widget will not link to (`safeLinkUrl`): it draws the text alone, which would otherwise read as a link that is lost. */
function linkWarnings(widget: string, spec: Record<string, unknown>): string[] {
  const urls: Array<[string, unknown]> = [];
  const url = (entry: unknown) => (entry as { url?: unknown } | null | undefined)?.url;
  if (widget === 'citation') {
    if (Array.isArray(spec.data)) spec.data.forEach((item, i) => urls.push([`data[${i}].url`, url(item)]));
    else urls.push(['data.url', url(spec.data)]);
  }
  if (Array.isArray(spec.actions)) spec.actions.forEach((action, i) => {
    if ((action as { action?: unknown } | null)?.action === 'navigate') urls.push([`actions[${i}].url`, url(action)]);
  });
  return urls
    .filter(([, value]) => typeof value === 'string' && value !== '' && safeLinkUrl(value) === undefined)
    .map(([where]) => `${where} is not linked to — a link takes http, https, mailto, tel, sms or a relative URL`);
}

/** The lines over a time axis (`axis: "x"`) that are not drawn: outside the times of the data, or not written as a time. */
function timeLineWarnings(widget: string, obj: Record<string, unknown>): string[] {
  const options = obj.options as { referenceLines?: unknown; horizontal?: unknown; xAxisType?: unknown } | undefined;
  if (!/^chart\.(bar|line|area)$/.test(widget) || !Array.isArray(options?.referenceLines) || options.horizontal || options.xAxisType === 'value') return [];
  if (options.xAxisType === 'time') {
    // The axis widens to reach a line; only one that is not a time has no place on it.
    return options.referenceLines.flatMap((line, i) => (line?.axis !== 'x' ? [] : (['value', 'to'] as const).flatMap((end) => (
      typeof line[end] === 'string' && !readTimes([line[end]]) ? [`options.referenceLines[${i}].${end} ${JSON.stringify(line[end])} is not a time — it is not drawn`] : []))));
  }
  const data = toRows(widget, obj.data);
  const x = ((obj.mapping ?? infer(widget, data as Record<string, unknown>[])) as { x?: string } | undefined)?.x;
  const times = x && Array.isArray(data) ? readTimes(data.map((row) => (row as Record<string, unknown> | null)?.[x])) : undefined;
  if (!times) return [];
  return options.referenceLines.flatMap((line, i) => {
    if (line?.axis !== 'x' || line.to !== undefined || typeof line.value !== 'string') return [];
    const at = placeAmong(times, line.value);
    const where = `options.referenceLines[${i}].value ${JSON.stringify(line.value)}`;
    if (at === null) return [`${where} is outside the times of the data — the line is not drawn`];
    return at === undefined ? [`${where} is not a time — write it as the data writes "${x}"`] : [];
  });
}

/** The rows of a chart with the field `channel` reads — mapped, or guessed as the chart guesses it. */
function readChannel(widget: string, obj: Record<string, unknown>, channel: 'x' | 'value'): { field: string; values: unknown[] } | undefined {
  const data = toRows(widget, obj.data);
  if (!Array.isArray(data)) return undefined;
  const field = (obj.mapping as Record<string, unknown> | undefined)?.[channel] ?? (infer(widget, data as Record<string, unknown>[]) as Record<string, unknown> | undefined)?.[channel];
  return typeof field === 'string' ? { field, values: data.map((row) => (row as Record<string, unknown> | null)?.[field]) } : undefined;
}

const andMore = (count: number) => (count > 1 ? ` (and ${count - 1} more)` : '');

/** The first of the rows at `places`, and how many more there are. */
const rowsAt = (places: readonly number[], { field, values }: { field: string; values: unknown[] }) =>
  `data[${places[0]}].${field} ${JSON.stringify(values[places[0]!])}${andMore(places.length)}`;

/** The values of a pie, a funnel or a treemap below zero, which have no share of a whole and are not drawn. */
function shareWarnings(widget: string, obj: Record<string, unknown>): string[] {
  const isBelow = (value: unknown) => Number(value) < 0;
  let named: string | undefined;
  if (widget === 'chart.treemap') {
    const below: string[] = [];
    const walk = (nodes: unknown, at: string) => {
      if (Array.isArray(nodes)) nodes.forEach((node: { value?: unknown; children?: unknown } | null, i) => {
        if (isBelow(node?.value)) below.push(`${at}[${i}].value ${JSON.stringify(node!.value)}`);
        walk(node?.children, `${at}[${i}].children`);
      });
    };
    walk(obj.data, 'data');
    named = below[0] && below[0] + andMore(below.length);
  } else if (widget === 'chart.pie' || widget === 'chart.funnel') {
    const read = readChannel(widget, obj, 'value');
    const below = read?.values.flatMap((value, i) => (isBelow(value) ? [i] : [])) ?? [];
    named = below.length ? rowsAt(below, read!) : undefined;
  }
  return named ? [`${named} is below zero — ${widget} does not draw it, and the rest fill the whole; chart.bar draws values on both sides of zero`] : [];
}

/** Where a line or an area puts its points along x, against where the data has them. */
function xPlaceWarnings(widget: string, obj: Record<string, unknown>): string[] {
  const { xAxisType = 'category', horizontal } = (obj.options ?? {}) as { xAxisType?: unknown; horizontal?: unknown };
  const read = (widget === 'chart.line' || widget === 'chart.area') && !horizontal ? readChannel(widget, obj, 'x') : undefined;
  if (!read) return [];
  const times = readTimes(read.values);
  if (xAxisType === 'category') {
    const uneven = times && unevenSteps(times);
    return uneven ? [`the times in "${read.field}" are unevenly spaced (the longest step is ${uneven} times the shortest) and are drawn evenly — options.xAxisType: "time" puts each point at its time`] : [];
  }
  if (xAxisType !== 'time' && xAxisType !== 'value') return [];
  const isPlaced = xAxisType === 'time'
    ? (x: unknown) => x instanceof Date || Number.isFinite(x) || (typeof x === 'string' && parseDateText(x) !== null)
    : (x: unknown) => x != null && x !== '' && Number.isFinite(Number(x));
  const lost = read.values.flatMap((x, i) => (isPlaced(x) ? [] : [i]));
  if (!lost.length) return [];
  return [`${rowsAt(lost, read)} is not a ${xAxisType === 'time' ? 'time' : 'number'} — with options.xAxisType: "${xAxisType}" the point is not drawn${times ? '; "time" places dates and times' : ''}`];
}

const DAY = 86_400_000;

/**
 * How many times longer the longest step between `times` is than the shortest, where that is more than twice — a month is not always as
 * long as the next, and one reading may be missing. Days without a weekend among them are held to that in working days.
 */
function unevenSteps(times: readonly Date[]): number | undefined {
  // Days counted from a Monday, without the hour a clock change adds or takes.
  const days = times.map((t) => Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / DAY - 4);
  const weekday = (day: number) => ((day % 7) + 7) % 7;
  const working = times.every((t, i) => t.getHours() + t.getMinutes() + t.getSeconds() === 0 && weekday(days[i]!) < 5);
  if (working && spread(days.map((day) => Math.floor(day / 7) * 5 + weekday(day))) <= 2) return undefined;
  const ratio = spread(times.map(Number));
  return ratio > 2 ? Math.round(ratio) : undefined;
}

/** The longest step between neighbours among `places` over the shortest; 1 where there are not two steps to compare. */
function spread(places: readonly number[]): number {
  const sorted = [...new Set(places)].sort((a, b) => a - b);
  const steps = sorted.slice(1).map((place, i) => place - sorted[i]!);
  return steps.length < 2 ? 1 : steps.reduce((a, b) => Math.max(a, b)) / steps.reduce((a, b) => Math.min(a, b));
}

/** What a list of settings is called where the check names it — the fields each item takes are in `OPTION_TYPES[key].items`. */
const ITEM_NAMES: Readonly<Record<string, string>> = { referenceLines: 'a reference line', series: 'a series' };

/** What is wrong with the items of the list option `key` — fields it does not have, values of the wrong kind. */
function itemProblems(key: string, items: unknown[]): string[] {
  const fields = OPTION_TYPES[key]?.items ?? {};
  const name = ITEM_NAMES[key] ?? 'an item';
  return items.flatMap((item, i) => {
    const at = `options.${key}[${i}]`;
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return [`${at} should be an object`];
    return Object.entries(item as Record<string, unknown>).flatMap(([field, value]) => {
      const info = fields[field];
      if (!info) return [`${at}.${field} is not a field of ${name} — it takes ${Object.keys(fields).join(', ')}`];
      const problem = typeProblem(value, info.type, info.enum);
      return problem ? [`${at}.${field} ${problem}`] : [];
    });
  });
}

/** Whether `typed` is `target` with one letter added, dropped or changed. */
function oneEditApart(target: string, typed: string): boolean {
  if (typed.length < 3 || Math.abs(target.length - typed.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < target.length && j < typed.length) {
    if (target[i] === typed[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (target.length > typed.length) i++;
    else if (typed.length > target.length) j++;
    else { i++; j++; }
  }
  return edits + (target.length - i) + (typed.length - j) <= 1;
}

/** What is wrong with `value` for an option of `type` — only the simple types are judged; a structured one passes. */
function typeProblem(value: unknown, type: string, values?: readonly string[]): string | undefined {
  // A setting that is a word of a list or a settings object (a series' `lineStyle`): an object is taken, anything else is held to the words.
  if (values && type.endsWith(' | object') && value !== null && typeof value === 'object' && !Array.isArray(value)) return undefined;
  if (values) return values.includes(value as string) ? undefined : `should be one of ${values.map((v) => `"${v}"`).join(', ')}, not ${JSON.stringify(value)}`;
  if (type === 'number' || type === 'string' || type === 'boolean') {
    return typeof value === type ? undefined : `should be a ${type}, not ${JSON.stringify(value)}`;
  }
  // `boolean | "total"` — a switch that also takes a word.
  if (/^boolean( \| "[^"]*")+$/.test(type)) {
    const words = [...type.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
    return typeof value === 'boolean' || words.includes(value as string)
      ? undefined
      : `should be true, false or ${words.map((w) => `"${w}"`).join(', ')}, not ${JSON.stringify(value)}`;
  }
  if (type === 'string[] | object') {
    const values = value !== null && typeof value === 'object' ? Object.values(value) : [undefined];
    return values.every((v) => typeof v === 'string') ? undefined : `should be a list of strings, or an object of strings by value, not ${JSON.stringify(value)}`;
  }
  if (type === 'string[]') {
    return Array.isArray(value) && value.every((v) => typeof v === 'string') ? undefined : `should be a list of strings, not ${JSON.stringify(value)}`;
  }
  if (type === 'string | true') {
    return typeof value === 'string' || value === true ? undefined : `should be a string or true, not ${JSON.stringify(value)}`;
  }
  if (type === 'number | string') {
    return typeof value === 'number' || typeof value === 'string' ? undefined : `should be a number or a string, not ${JSON.stringify(value)}`;
  }
  // A list of settings is a list: an object where the list goes is read as a list by nothing (a chart's code calls a list's method on it and stops).
  if (type === 'object[]') {
    return Array.isArray(value) ? undefined : `should be a list of objects, not ${JSON.stringify(value)}`;
  }
  return undefined;
}
