/**
 * The tones a value's state is shown in — one vocabulary for every widget that colours by state.
 *
 * - `ok` · `watch` · `warn` · `alarm` — how far from normal: `watch` is the early sign before a warning.
 * - `info` — something to know, not a fault; its own colour, not the accent.
 * - `off` (switched off, not running) and `idle` (on, waiting for work) — both quiet, not alike.
 * - `accent` — picked out, with no judgement (the page's primary colour).
 * - `past` · `now` · `next` — where an item is in a sequence: a timeline, a queue, a schedule.
 *
 * An app's own state names (`cooking`, `boarding`, `free`) are mapped to these by the app; the tone is what a widget
 * draws.
 */
export const TONES = ['ok', 'info', 'watch', 'warn', 'alarm', 'off', 'idle', 'accent', 'past', 'now', 'next'] as const;

export type Tone = (typeof TONES)[number];

const TONE_SET = new Set<string>(TONES);

export function isTone(value: unknown): value is Tone {
  return typeof value === 'string' && TONE_SET.has(value);
}

const warned = new Set<string>();

/**
 * `value` as a tone, or `undefined` when there is none. A value that is not a tone warns once per widget and word,
 * naming the tones — a misspelt tone draws as no tone rather than as a wrong one.
 */
export function normalizeTone(value: unknown, widget: string): Tone | undefined {
  if (value == null || value === '') return undefined;
  if (isTone(value)) return value;
  const key = `${widget}:${String(value)}`;
  if (!warned.has(key)) {
    warned.add(key);
    console.warn(`[@iyulab/u-widgets] ${widget}: unknown tone "${String(value)}" — expected one of ${TONES.join(', ')}.`);
  }
  return undefined;
}
