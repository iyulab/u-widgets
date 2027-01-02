import type { Tone } from './tone.js';

// ── Widget Type Identifiers ──

/**
 * Chart widget type identifiers using dot notation (`chart.<variant>`).
 *
 * @example
 * ```json
 * { "widget": "chart.bar", "data": [...] }
 * ```
 */
export type ChartType =
  | 'chart.bar'
  | 'chart.line'
  | 'chart.area'
  | 'chart.pie'
  | 'chart.scatter'
  | 'chart.radar'
  | 'chart.heatmap'
  | 'chart.box'
  | 'chart.funnel'
  | 'chart.waterfall'
  | 'chart.treemap'
  | 'chart.histogram'
  | 'chart.gantt';

/**
 * All supported widget type identifiers.
 *
 * - **Display:** chart.*, metric, stat-group, gauge, progress, table, list
 * - **Input:** form, confirm
 * - **Composition:** compose
 * - **Content:** markdown, image, callout
 */
export type WidgetType =
  | ChartType
  | 'metric'
  | 'stat-group'
  | 'gauge'
  | 'progress'
  | 'bar-list'
  | 'table'
  | 'list'
  | 'form'
  | 'confirm'
  | 'compose'
  | 'markdown'
  | 'image'
  | 'callout'
  | 'kv'
  | 'code'
  | 'citation'
  | 'status'
  | 'status-card'
  | 'status-grid'
  | 'steps'
  | 'rating'
  | 'video'
  | 'gallery'
  | 'math'
  | 'actions'
  | 'divider'
  | 'header';

// ── Mapping ──

/**
 * Column definition for table widgets.
 *
 * @example
 * ```json
 * { "field": "price", "label": "Price", "format": "currency", "align": "right" }
 * ```
 */
export interface UWidgetColumnDefinition {
  /** Data field name to display in this column. */
  field: string;
  /** Display header label. Defaults to the field name. */
  label?: string;
  /** Value format (`formatValue` — e.g. `"number:2"`, `"compact"`, `"currency:EUR"`, `"percent"`; or a spreadsheet code: `"#,##0.00"`, `"0.0%"`, and with `@iyulab/u-widgets/components` imported any other, such as `"#,##0;(#,##0)"`). */
  format?: 'number' | `number:${number}` | 'compact' | `compact:${string}` | 'currency' | `currency:${string}` | 'percent' | `percent:${number}` | 'date' | 'datetime' | 'time' | `${'date' | 'datetime' | 'time'}:${'ms' | 's'}` | `${'date' | 'datetime'}:${'short' | 'weekday'}` | 'bytes' | (string & Record<never, never>);
  /** Text alignment within the column. */
  align?: 'left' | 'center' | 'right';
  /** The tone (`core/tone.ts`) this column's cells are drawn in — bold, in the tone's colour. */
  tone?: Tone;
  /** A field of the row holding this cell's tone — a cell coloured by its own state (over `tone`). */
  toneField?: string;
  /** Written after each value. */
  unit?: string;
  /**
   * How a cell is drawn: `text` (the default), `bar` (the value as a bar against the column's scale, written beside
   * it) or `tone` (the value is a tone — drawn as its mark and its name in the widget's locale).
   */
  cell?: 'text' | 'bar' | 'tone';
  /** The scale of a `bar` column (default: its largest value). */
  max?: number;
}

/**
 * Mapping connects data fields to visual channels.
 *
 * Which keys are relevant depends on the widget type:
 * - **chart.bar/line/area:** `x`, `y`, `color` (a series per value)
 * - **chart.pie/funnel:** `label`, `value`
 * - **chart.scatter:** `x`, `y`, `color`, `size`
 * - **chart.radar:** `axis`, `value`
 * - **chart.gantt:** `y` (row), `start`, `end`, `label`, `color`
 * - **table:** `columns`
 * - **list:** `primary`, `secondary`, `avatar`, `icon`, `trailing`
 *
 * When omitted, mapping is auto-inferred from the data shape.
 */
export interface UWidgetMapping {
  /** Category axis field (chart x-axis). */
  x?: string;
  /** Value axis field(s). A string for single series, string[] for multi-series. */
  y?: string | string[];
  /**
   * Interval start field (gantt charts). A number, or a date-like string / timestamp for a time
   * axis. Rows come from `y`; a row can hold several intervals.
   */
  start?: string;
  /** Interval end field (gantt charts). Same kind as `start`; an end before its start is drawn in order. */
  end?: string;
  /** Label field (pie/funnel charts; in-bar segment label for gantt charts). */
  label?: string;
  /** Value field (pie/funnel/heatmap). */
  value?: string;
  /** Color grouping field (scatter). */
  color?: string;
  /**
   * Texture field (gantt charts): words per interval — `hatch` draws it with diagonal lines, `dashed` with a dashed outline and no
   * fill, both together as a hatched box with a dashed outline. A texture says what colour does not (an interval whose value was
   * estimated, or lost), so a reader who cannot tell colours apart still can. Other words, and no field, draw a plain bar.
   */
  texture?: string;
  /** Size encoding field (scatter bubble). */
  size?: string;
  /** Opacity encoding field (scatter). Maps data values to point opacity (0.1–1.0). */
  opacity?: string;
  /** Axis field (radar chart indicators). */
  axis?: string;
  /**
   * Total-flag field (waterfall charts). Names a per-row field whose truthy value
   * marks that row as an absolute total bar drawn from zero (not a delta stacked on
   * the running total). Total rows reset the running total to their own value, so a
   * leading total acts as an opening balance and a trailing total as a closing
   * balance. Omit for a pure cumulative-delta waterfall (current default behavior).
   */
  total?: string;
  /** Explicit column definitions for table widgets. */
  columns?: UWidgetColumnDefinition[];
  /** Primary text field (list widget). */
  primary?: string;
  /** Secondary/subtitle text field (list widget). */
  secondary?: string;
  /** Icon letter field (list widget fallback when no avatar). */
  icon?: string;
  /** Avatar image URL field (list widget). */
  avatar?: string;
  /** Trailing value field displayed on the right (list widget). */
  trailing?: string;
  /** Badge/tag field (list widget). */
  badge?: string;
  /** A time shown first in each row — a date-time is shown as its time of day (list widget). */
  time?: string;
  /** The field holding each row's tone (`core/tone.ts`): its mark and colour; `past` dims a row, `now` picks it out (list widget). In a bar chart and a waterfall, the bar's colour; in a line, area or scatter chart, the point's — of a lone series. */
  tone?: string;
  /** The field holding each row's mark, in place of its tone's (list and table widgets). */
  glyph?: string;
  /** The field holding each row's emphasis — `invert`, `hatch`, `blink`, `strike` — a second channel besides its tone (table widget). */
  emphasis?: string;
}

/**
 * Normalized mapping where `y` is always `string[]`.
 * Produced by {@link normalizeMapping} for internal processing.
 */
export interface NormalizedMapping extends Omit<UWidgetMapping, 'y'> {
  y?: string[];
}

// ── Fields (Input Widgets) ──

/** Supported input field types for form widgets. */
export type FieldType =
  | 'text'
  | 'email'
  | 'password'
  | 'tel'
  | 'url'
  | 'textarea'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'date'
  | 'datetime'
  | 'time'
  | 'toggle'
  | 'range'
  | 'radio'
  | 'checkbox';

/**
 * A choice whose submitted value differs from the text shown for it.
 *
 * @example
 * ```json
 * { "value": "hw", "label": "Hardware" }
 * ```
 */
export interface UWidgetFieldOption {
  /** The value submitted when this choice is picked. */
  value: string;
  /** The text shown for it. Defaults to `value`. */
  label?: string;
}

/**
 * Field definition for form/confirm input widgets.
 *
 * @example
 * ```json
 * { "field": "email", "label": "Email", "type": "email", "required": true }
 * ```
 */
export interface UWidgetFieldDefinition {
  /** Data field name (maps to `data[field]` for defaults and output). */
  field: string;
  /** Display label. Defaults to the field name. */
  label?: string;
  /** Input type. Defaults to `"text"`. */
  type?: FieldType;
  /** Whether the field must be filled before submit. */
  required?: boolean;
  /** Placeholder text shown when the field is empty. */
  placeholder?: string;
  /**
   * Choices for select, multiselect, radio, and checkbox types. A string is a value shown as
   * itself; `{ value, label }` shows `label` and submits `value`.
   */
  options?: (string | UWidgetFieldOption)[];
  /** Minimum character length for text inputs. */
  minLength?: number;
  /** Maximum character length for text inputs. */
  maxLength?: number;
  /** Custom regex pattern for validation (e.g. `"^[A-Z]{3}$"`). */
  pattern?: string;
  /** Number of visible rows for textarea type. */
  rows?: number;
  /** Minimum value (number) or date string. */
  min?: number | string;
  /** Maximum value (number) or date string. */
  max?: number | string;
  /** Step increment for number and range inputs. */
  step?: number;
  /** Custom validation error message (overrides locale default). */
  message?: string;
}

/**
 * What the host says about one form field (`spec.fieldStates[field]`).
 *
 * The first suggestion shows in the empty field in place of its placeholder; every suggestion is listed under the
 * field as a button, beside the note. Picking one puts it in the field (a `suggestion-pick` event, then `change`);
 * with `decline`, a button with that label follows (a `suggestion-decline` event — nothing in the form changes).
 */
export interface UWidgetFieldState {
  /** Values offered for the field, as text — a number field reads them as numbers. */
  suggestions?: string[];
  /** Why — shown beside the suggestions (the evidence behind them). */
  note?: string;
  /** Label of a button that declines the suggestions. */
  decline?: string;
}

// ── Actions ──

/**
 * Action button definition.
 *
 * Reserved actions: `"submit"`, `"cancel"`, `"navigate"`.
 * Custom action strings are forwarded to the host via the `u-widget-event`.
 *
 * @example
 * ```json
 * { "label": "Submit", "action": "submit", "style": "primary" }
 * ```
 */
export interface UWidgetAction {
  /** Button display text. */
  label: string;
  /** Action identifier emitted in the widget event. */
  action: string;
  /** Visual style hint. */
  style?: 'primary' | 'danger' | 'default';
  /** Whether the button is disabled. */
  disabled?: boolean;
  /** URL for `"navigate"` actions. */
  url?: string;
}

// ── Events ──

/**
 * Event payload emitted by `<u-widget>` via the `u-widget-event` custom event.
 *
 * | type | trigger | payload |
 * |---|---|---|
 * | `submit` | Form/confirm submit · interactive rating pick | Field values · `{ value }` |
 * | `action` | Action button · form cancel · citation link | `{ url }` / field values / `{ url, title }` |
 * | `change` | Form field edited | `{ field, value }` |
 * | `select` | Table row / list item · chart mark | Row fields + `_index` · `{ name, seriesName, value, dataIndex, _index? }` |
 *
 * The full table is in `docs/widgets.md` (Events).
 */
export interface UWidgetEvent {
  /** Event category. */
  type: 'submit' | 'action' | 'change' | 'select' | 'suggestion-pick' | 'suggestion-decline';
  /** The widget type that emitted this event. */
  widget: string;
  /** Widget instance `id` (if set in the spec). */
  id?: string;
  /** Action identifier (for `"action"` type events). */
  action?: string;
  /**
   * Event payload data.
   *
   * `suggestion-pick` on `form`: `field` and the `value` picked (already in the field). `suggestion-decline`: `field`.
   *
   * `select` on `table`/`list`: the row's fields plus `_index`, its index in `spec.data`. On a
   * chart: `name`, `seriesName`, `value` and `dataIndex` (the mark's index within its series), plus
   * `_index` where a series index does not identify the row — `chart.gantt`, and a bar, line,
   * area or scatter chart with a `color` mapping.
   */
  data?: Record<string, unknown>;
}

// ── Chart Options ──

/**
 * Reference line drawn on a chart axis.
 * Used in `options.referenceLines` for bar, line, area, scatter, histogram and gantt charts.
 */
export interface ReferenceLineOption {
  /** Which axis the line is drawn on — `'y'` the value axis of an upright chart, `'x'` the category or time axis (the
   *  value axis of a `horizontal` bar chart). Default: `'y'`. */
  axis?: 'x' | 'y';
  /** Position value on the axis. */
  value: number | string;
  /** Where it ends, for a band from `value` to here instead of a line: a target range, a stretch without data. */
  to?: number | string;
  /** Label text — for a `y` line inside the plot above its right end (its left end when the data reaches the line at
   *  the right and not at the left), for an `x` line at its end. */
  label?: string;
  /** Line color (CSS color or named color). */
  color?: string;
  /** Line style. Default: `'solid'`. A band is a faint fill, or with `'hatch'` diagonal lines: nothing is known there, and on a measured
   *  x axis (`xAxisType`) a solid line is not drawn across it. */
  style?: LineStyleKeyword | 'hatch';
}

/** Line style keyword, shared by `referenceLines[].style` and `series[].lineStyle`. */
export type LineStyleKeyword = 'solid' | 'dashed' | 'dotted';

/**
 * Per-series settings in `options.series`, in `mapping.y` order (bar, line, area).
 */
export interface ChartSeriesOption {
  /** Name in the legend and tooltip. Default: the field name. */
  label?: string;
  /** Series color (CSS color) — over the one `options.colors` gives it by name. */
  color?: string;
  /**
   * A line style keyword, as `referenceLines[].style` takes, or an ECharts `lineStyle` object
   * for finer control (`{ type: 'dashed', width: 2 }`).
   */
  lineStyle?: LineStyleKeyword | Record<string, unknown>;
  /** Point symbol (`'none'` hides the points). */
  symbol?: string;
  /** Series type override — a registered series only. */
  type?: string;
  /** Value axis index on a two-axis chart. */
  yAxisIndex?: number;
}

// ── Spec Envelope ──

/**
 * The u-widget spec envelope — a single, consistent structure for all widgets.
 *
 * Only `widget` is required. All other fields are optional or auto-inferred.
 *
 * @example
 * ```ts
 * const spec: UWidgetSpec = {
 *   widget: 'chart.bar',
 *   data: [{ name: 'A', value: 30 }, { name: 'B', value: 70 }],
 *   mapping: { x: 'name', y: 'value' },
 * };
 * ```
 */
export interface UWidgetSpec {
  /** Widget type identifier (e.g., `"chart.bar"`, `"metric"`, `"form"`). */
  widget: string;
  /** Unique identifier for event correlation and compose children. */
  id?: string;
  /** Optional display title rendered above the widget. */
  title?: string;
  /** Optional second line, drawn small under the title — what the values cover: a period, a unit, a source. */
  description?: string;
  /** Inline data — an object (metric/gauge) or array of records (chart/table). */
  data?: Record<string, unknown> | Record<string, unknown>[];
  /** Maps data fields to visual channels. Auto-inferred when omitted. */
  mapping?: UWidgetMapping;
  /** Field definitions for form/confirm widgets. */
  fields?: UWidgetFieldDefinition[];
  /** Formdown shorthand syntax for form fields (mutually exclusive with `fields`). */
  formdown?: string;
  /**
   * What the host says about each form field, by field name — values it suggests, a note on why, and a way to decline
   * them. Same shape as `fieldStates` of `@formdown/ui`'s `<formdown-ui>`, so one suggestion source serves both.
   */
  fieldStates?: Record<string, UWidgetFieldState>;
  /**
   * Widget-specific rendering options.
   *
   * Chart widgets support an `echarts` sub-key for native ECharts option passthrough:
   * ```json
   * { "options": { "echarts": { "tooltip": { "trigger": "axis" } } } }
   * ```
   * All keys in `options.echarts` are deep-merged into the generated ECharts option.
   * @see https://echarts.apache.org/en/option.html
   */
  options?: Record<string, unknown>;
  /** Action buttons displayed below the widget. */
  actions?: UWidgetAction[];
  /** Interchange format type marker. Always `"u-widget"` if present. */
  type?: 'u-widget';
  /** Interchange format version string. */
  version?: string;

  /** Layout mode for compose widget: `"stack"` (default), `"row"`, or `"grid"`. */
  layout?: 'stack' | 'row' | 'grid';
  /** Number of grid columns for compose `"grid"` layout. Default: 2. */
  columns?: number;
  /** Child widget specs for compose widget. */
  children?: UWidgetChildSpec[];

  /** Grid column span for children inside a compose `"grid"` layout. */
  span?: number;
}

/**
 * Child widget spec inside a compose widget.
 * Inherits `type` and `version` from the parent — no need to repeat them.
 */
export interface UWidgetChildSpec extends Omit<UWidgetSpec, 'type' | 'version'> {
  /** Grid column span within the parent compose layout. */
  span?: number;
  /** When true, the child is initially collapsed (uses native `<details>`). */
  collapsed?: boolean;
}
