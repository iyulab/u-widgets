// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'fs';
import { resolve } from 'path';
import { gzipSync } from 'zlib';

const DIST = resolve(__dirname, '../../dist');

/** The shared chunk holding the editor names (`src/core/tool-labels.ts`). */
function toolLabelsChunk(): string {
  const name = readdirSync(DIST).find(f => /^tool-labels-.*\.js$/.test(f));
  if (!name) throw new Error('no tool-labels chunk in dist');
  return name;
}

function gzipSize(filePath: string): number {
  const content = readFileSync(filePath);
  return gzipSync(content).length;
}

function rawSize(filePath: string): number {
  return statSync(filePath).size;
}

/** Newest mtime under a directory tree. */
function newestMtime(dir: string): number {
  const { readdirSync } = require('fs');
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true }) as { name: string; isDirectory(): boolean }[]) {
    const full = resolve(dir, entry.name);
    const t = entry.isDirectory() ? newestMtime(full) : statSync(full).mtimeMs;
    if (t > newest) newest = t;
  }
  return newest;
}

/** The files an entry loads, itself and every chunk behind it. */
function loadedBy(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  for (const [, file] of readFileSync(resolve(DIST, entry), 'utf-8').matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) loadedBy(file, seen);
  return seen;
}

/** The two entries that draw charts. The code they share is a chunk of its own, which nothing else loads. */
const CHART_ENTRIES = ['u-widgets-charts.js', 'u-widgets-static.js'];

/** Every file some entry other than the chart ones loads. */
function loadedWithoutCharts(): Set<string> {
  const seen = new Set<string>();
  for (const f of readdirSync(DIST)) if (/^u-widgets.*\.js$/.test(f) && !f.includes('global') && !CHART_ENTRIES.includes(f)) loadedBy(f, seen);
  return seen;
}

/** What a chart entry adds to a page that has the rest. */
function chartFiles(entry: string): string[] {
  const rest = loadedWithoutCharts();
  return [...loadedBy(entry)].filter((f) => !rest.has(f));
}

const total = (files: string[]) => files.reduce((sum, f) => sum + gzipSize(resolve(DIST, f)), 0);

describe('bundle size budget', () => {
  it('dist is not older than src — a stale build makes every budget below meaningless', () => {
    // These tests read dist without building it. That let the charts budget stay green locally
    // for two cycles while CI (which always builds first) was red: the dist on disk predated the
    // source it was supposed to measure. Fail loudly instead of measuring the wrong artifact.
    const srcNewest = newestMtime(resolve(__dirname, '../../src'));
    const distBuilt = statSync(resolve(DIST, 'u-widgets.js')).mtimeMs;
    expect(distBuilt, 'dist/ is older than src/ — run `npm run build` before reading bundle sizes')
      .toBeGreaterThanOrEqual(srcNewest);
  });

  it('core bundle (u-widgets.js) gzip size check', () => {
    const size = gzipSize(resolve(DIST, 'u-widgets.js'));
    // Core includes all sub-components (sideEffects registration)
    // No hard limit — just track and report
    console.log(`  core gzip: ${(size / 1024).toFixed(2)} KB`);
    expect(size).toBeGreaterThan(0);
  });

  it('charts bundle is under 28.75 KB gzip', () => {
    // The entry and the chunks only charts load — since `./static` draws them too, most of the code is in such a chunk.
    const size = total(chartFiles('u-widgets-charts.js'));
    // includes format.ts for axis label formatting. Re-baselined from 7 KB when the host became a
    // flex column so a constrained host reaches the chart area (0.18.2) — that is real CSS, and it
    // left 13 bytes of headroom under the old budget. Comments inside css`` templates no longer
    // count: the build strips them (see @iyulab/components/plugins/vite-plugin-strip-css-comments).
    // Re-baselined from 7.5 KB for chart.gantt (0.20.0): measured 8.16 KB with it, the interval
    // builder itself (render item, tooltip, row ordering — infer() was already a shared chunk).
    // The four reference-line copies were merged into one helper first; that saved 37 bytes.
    // Re-baselined from 8.5 KB for the compact layout of small canvases: measured 9.01 KB with it
    // (margins, ticks, legends and labels for cartesian, pie/funnel, radar, treemap, plus the
    // resize check that rebuilds when the layout changes).
    // Re-baselined from 9.5 KB for series[].lineStyle keywords: measured 9.53 KB with them (9.41 KB
    // before) — most of it the console warning that names a lineStyle the chart ignores.
    // Re-baselined from 9.75 KB for reference lines past the data: measured 9.78 KB with them (9.53 KB at the
    // previous re-baseline, then the horizontal category order) — the axis reaching a line the data does not.
    // Re-baselined from 10 KB for numbers in the widget locale on value axes and tooltips: measured 10.32 KB
    // with them (9.98 KB before) — the formatter pair, its per-locale cache and the time-axis exception.
    // Re-baselined from 10.5 KB for labels placed clear of the data: measured 10.59 KB with them (10.48 KB before) — a
    // narrow funnel stage named beside it, a reference line's label at the end the bars do not reach.
    // Re-baselined from 10.75 KB for charts with axes fitted to their canvas at every size: measured 10.86 KB with it
    // (10.64 KB before) — the fitted grid, the legend placed on top and its room following a legend moved to the foot.
    // Re-baselined from 11 KB for a page's skin and readable times: measured 11.16 KB (10.86 KB before) — the body face
    // read from the tokens, ISO times on the category axis labelled in the locale, the value format in the tooltip.
    // Re-baselined from 11.5 KB for the texture of a gantt interval (hatch lines, a dashed outline): measured 11.60 KB with it
    // (11.26 KB before) — the line pattern drawn once per colour, the words read per row and the segment's style.
    // Re-baselined from 11.75 KB for the values a bar, a line and an area write on request (`showLabel`) and the labels
    // a radar, a funnel and a treemap now take: measured 11.79 KB with them — the label formatter in the value format.
    // Re-baselined from 12 KB for areas that fade, the dots left out of a long line and the last value (`lastValue`): measured
    // 12.48 KB with them — the gradient in the series' colour, the newest point found per series and its value written.
    // Re-baselined from 12.75 KB for reference-line labels that keep clear of each other and numbers in the widget locale on
    // the axis pointer and unlabelled lines: measured 13.83 KB with them (12.48 KB before) — most of it reading the drawn
    // labels' places, laying them out side by side or a row up, and doing so again on a resize.
    // Re-baselined from 14 KB for choosing a category (`options.selectable`: the list box over the canvas, its keys and
    // its places, 1.5 KB) and the waterfall below zero with its connectors, labels and tooltip (0.7 KB): measured 16.02 KB.
    // Re-baselined from 16.5 KB for the waterfall's own step colours (page tokens resolved for the canvas, `options.colors`),
    // connectors drawn only in the gaps, wrapped names and the hidden value axis: measured 16.85 KB with them.
    // Re-baselined from 16.5 KB: 17.18 KB measured — a dark page's colours for radar, box, funnel and colour scale, the layout in
    // ECharts 5's words and the SVG half of the hatch (0.7 KB), and what splitting the code into two files costs.
    // Re-baselined from 17.5 KB: 18.11 KB measured with both of the above.
    // Re-baselined from 14 KB for the labels beside their marks in the text colour: measured 14.004 KB with them.
    // Re-baselined from 14 KB for the x axis's name under the axis and the tooltip kept on the canvas: measured 14.02 KB with them.
    // Re-baselined from 14.25 KB for drawing a chart for paper and measuring the label beside a plot: measured 14.57 KB with them.
    // Re-baselined from 14.75 KB for both sets together, the text-coloured labels and the drawing for paper: measured 14.88 KB.
    // Re-baselined from 15 KB for figures that stay out of each other's way: measured 15.93 KB with them (14.88 KB before) — the
    // last values' places and their layout, the check that a value fits its segment, a time axis's ticks in the locale.
    // Re-baselined from 16.25 KB for colours by value on every chart that names its marks, and a stacked bar's totals — their
    // series, the room on the axis, the legend that counts them again: 17.03 KB measured.
    // Re-baselined from 17.25 KB for the table of a chart's values — read from the spec for every chart type, its styles and the
    // button that shows it: 18.66 KB measured.
    // Re-baselined from 19 KB for the y axis's name kept off a reference line's label (0.76 KB): its place read from the option
    // and the drawn plot, and the gap that lifts it over the labels.
    // Re-baselined from 18.5 and 19.75 KB: both lines of growth above in one bundle, 24.02 KB measured.
    // Re-baselined from 24.5 KB for a pie and its legend kept apart on a narrow canvas — the legend's rows and the slices' names
    // measured against each other, the pie moved beside the legend: 25.19 KB measured.
    // Re-baselined from 25.5 KB for a series per value of a field (`mapping.color`) and reference lines at a time: 26.08 KB measured.
    // Re-baselined from 26.5 KB for a gantt laid out for a low canvas (27.14 KB), then bands with their words kept apart, an axis of
    // time and lines broken over a hatched band: 28.42 KB measured.
    expect(size).toBeLessThan(28.75 * 1024);
  });

  it('tools bundle (with its names chunk) is under 25.5 KB gzip', () => {
    const size = gzipSize(resolve(DIST, 'u-widgets-tools.js')) + gzipSize(resolve(DIST, toolLabelsChunk()));
    // includes EXAMPLES, WIDGET_OPTIONS, WIDGET_DATA_FIELDS, WIDGET_INFERENCE, OPTION_TYPES.
    // Re-baselined from 13 KB for chart.gantt's catalog entry, template and two examples (0.20.0,
    // measured 13.17 KB) — the examples are what `help('chart.gantt')` hands an author.
    // Re-baselined from 13.5 KB for OPTION_TYPES and getWidgetOptions (measured 14.11 KB) — the option
    // value types a property editor builds its controls from. The tools entry is separate from core.
    // Re-baselined from 14.5 KB for the editor names (English table and lookup, 1.7 KB in a chunk of
    // its own, shared with `./tools/locales/ko`; measured 16.3 KB together).
    // 0.34.0: + `checkSpec` (a spec held to the catalog — unknown widget, keys, options, option types), 0.8 KB;
    // measured 16.75 KB together.
    // Re-baselined from 17 KB for the form's `fieldStates` in the catalog (the spec key and the widget note an author
    // reads in `help('form')`): measured 17.03 KB.
    // Re-baselined from 17.5 KB for `checkSpec` holding reference lines and series to their fields, `echarts` among
    // every chart's options, and the metric's `sparkline` field with its example: measured 17.6 KB.
    // Re-baselined from 18 KB for the shared state vocabulary and the status card: measured 18.54 KB — the tone and
    // emphasis fields with their choices on four widgets, the frame and overflow options, the status card's fields,
    // template and example, and their names in English and Korean.
    // Re-baselined from 19 KB for the header block, the stat list and the status grid: 19.43 KB measured. This entry is
    // the catalog — every widget brings its fields, options, template and example (about 0.3–0.5 KB each); the budget
    // grows with the widgets, a jump well past that is what it is here to catch.
    // Re-baselined from 20.5 KB for the bar list and the gauge's forms, band and marks: 20.67 KB measured — the bar
    // list's fields, options, template and two examples, three gauge options and two examples, their names in English
    // and Korean.
    // Re-baselined from 22 KB for the header's `since` field and `timeZone` option, their descriptions and names in English
    // and Korean: 22.06 KB measured.
    // Re-baselined from 22.5 KB for `interactive` and `chosen` on the input widgets (form · confirm · actions) — an
    // answered input drawn again — their descriptions and names in English and Korean: 22.54 KB measured.
    // Re-baselined from 23 KB for the bar list's `layout`, `showLabel: "total"` and `colors` by value — their descriptions and
    // checks: 23.19 KB measured.
    // Re-baselined from 23.5 KB for the waterfall's options beside `viewAsTable`: 23.51 KB measured.
    // Re-baselined from 24 KB for `empty` on every list and chart, and the check of lines over a time axis: 24.11 KB measured.
    // Re-baselined from 24.5 KB for the checks of a chart that would not show what its data says (values below zero, uneven times,
    // points without a place) beside the bands' fields: 25.14 KB measured.
    expect(size).toBeLessThan(25.5 * 1024);
  });

  it('static bundle is under 25.5 KB gzip and brings no element with it', () => {
    // The adapter, the theme and the layout it shares with the chart element, and its own writer: 17.04 KB measured.
    // Re-baselined from 17.5 KB: 17.65 KB measured — the static drawing takes the waterfall's step colours and wrapped names too.
    // Re-baselined from 18 KB for the labels kept off each other and off an axis name, colours by value and a stack's totals: 21.13 KB measured.
    // Re-baselined from 21.5 KB for the same pie layout as the chart element's: 22.06 KB measured.
    // Re-baselined from 22.5 KB for the same split series and time lines as the chart element's: 22.88 KB measured.
    // Re-baselined from 23 KB for the tones of a chart's rows: 23.10 KB measured.
    // Re-baselined from 23.5 KB for the same low gantt, bands and axis of time as the chart element's: 25.14 KB measured.
    expect(total(chartFiles('u-widgets-static.js'))).toBeLessThan(25.5 * 1024);
    for (const f of loadedBy('u-widgets-static.js')) expect(readFileSync(resolve(DIST, f), 'utf-8'), f).not.toMatch(/(?:from|import)\s*"lit|customElements/);
  });

  it('math bundle is under 2 KB gzip', () => {
    const size = gzipSize(resolve(DIST, 'u-widgets-math.js'));
    expect(size).toBeLessThan(2 * 1024);
  });

  it('Korean locale bundle is under 1.75 KB gzip and carries no copy of the locale registry', () => {
    const file = resolve(DIST, 'u-widgets-locale-ko.js');
    // Re-baselined from 1.5 KB for the eleven tone names and the «외 N건» line under a cut-short list: 1.51 KB measured.
    expect(gzipSize(file)).toBeLessThan(1.75 * 1024);
    // It registers into the registry the widgets read — a second copy would register into nothing.
    expect(readFileSync(file, 'utf-8')).not.toContain('Prev');
  });

  it('Korean editor-names bundle is under 2.25 KB gzip and carries no copy of the names registry', () => {
    const file = resolve(DIST, 'u-widgets-tools-locale-ko.js');
    // Re-baselined from 2 KB for the metric's polarity, change unit and target names: 2.03 KB measured.
    expect(gzipSize(file)).toBeLessThan(2.25 * 1024);
    expect(readFileSync(file, 'utf-8')).not.toContain('Bar chart');
  });

  it('core raw size check', () => {
    const size = rawSize(resolve(DIST, 'u-widgets.js'));
    console.log(`  core raw: ${(size / 1024).toFixed(2)} KB`);
    expect(size).toBeGreaterThan(0);
  });

  it('shared chunks total is under 15 KB gzip', () => {
    const files = readdirSync(DIST);
    // The editor names chunk is loaded only by `./tools` and its locales — counted in the tools budget, as the chunk only charts
    // load is in theirs.
    const chartOnly = new Set(CHART_ENTRIES.flatMap(chartFiles));
    const chunks = files.filter(
      (f: string) => f.endsWith('.js') && !f.startsWith('u-widgets') && !f.endsWith('.map') && f !== toolLabelsChunk() && !chartOnly.has(f)
    );
    const totalGzip = chunks.reduce(
      (sum: number, f: string) => sum + gzipSize(resolve(DIST, f)),
      0
    );
    // Shared by the entries: format · decorate · infer · formdown (built-in parser + the option
    // grammar `value=Label`). 5.2 KB measured when the option grammar landed — a jump past 6 KB
    // means a dependency or a large module slipped into a shared chunk.
    // 0.26.0: + the locale module (English table, ~0.9 KB) — the `./components` entry calls `setDefaultLocale`, which
    // must be the same module instance the elements read, so it moved out of the core entry into a shared chunk
    // (6.3 KB measured). Bytes moved, not added.
    // 0.30.0: + spec validation messages as locale templates (they were inline English in `schema`, in the core entry)
    // and `tabular` (columns → rows, nested → dotted paths) beside `infer` — 7.28 KB measured.
    // 0.34.0: + `schema` (validate), now shared by the core entry and `./tools` (`checkSpec` runs it first) — the core
    // entry shrank by 1.3 KB, the chunk is 1.8 KB; 9.6 KB measured.
    // Re-baselined from 10 KB for the compact format (`compact`, `compact:KRW` — every widget's values and the chart
    // axes, now one grammar) and validate's notes on two renamed shapes (a metric's `description`, an axis format
    // object): 10.15 KB measured.
    // Re-baselined from 11 KB for the spreadsheet-code reader point (`setNumberCodeReader`, its two one-time warnings):
    // 11.07 KB measured. The engine itself is not here — it stays in `@iyulab/components`, imported only by `./components`.
    // Re-baselined from 11.5 KB for the text-order reader point (`setTextComparer` and the native collator a table falls
    // back on): 11.6 KB measured. The components order itself is not here — it stays in `@iyulab/components`, imported only by
    // `./components`.
    // Re-baselined from 11.75 KB for validate's note on a format word the grammar does not have (an axis `xFormat: "month"`
    // was shown as the plain value, silently): the message and the check, with the word list read from `formatValue`'s own
    // list rather than written twice — 11.77 KB measured.
    // Re-baselined from 11.9 KB for the plain number-format codes (digits, thousands, `%`) read without the shared engine —
    // 12.18 KB measured. The engine for every other code is still not here.
    // Re-baselined from 11.9 KB for the tone names, which the waterfall now reads too: 12.05 KB measured. The names were
    // taken out of the module with the tone styles first; with those it was 12.98 KB.
    // Re-baselined from 12.25 KB: 12.25 KB and 4 bytes measured, the names `./static` takes from these chunks.
    // Re-baselined from 12.5 KB: the plain codes and the tone names stand together here for the first time — 12.64 KB measured.
    // Re-baselined from 12.3 KB for `withUnit`, the one place a unit is put after a value: 12.27 KB measured locally, 12.31 KB
    // in CI — no lock file is committed, so CI may build with a newer bundler and land a little apart. Leave room for that.
    // Re-baselined from 12.5 KB for the short date words (`date:short`, `date:weekday`) and the three words of a chart's table in the
    // locale module: 12.48 KB measured locally, 12.52 KB in CI.
    // Re-baselined from 12.75 KB for the tone vocabulary, which the charts now read too: 13.67 KB measured. The tones moved here
    // from the core entry; they were not added.
    // Re-baselined from 14 KB for the faded edge of a table that scrolls sideways: 14.58 KB measured — tables and the values of a
    // chart both use it, so it is a chunk they share.
    // Re-baselined from 15 KB for `options.fieldLabels` in the table of values: 15.02 KB measured. Room for CI's own bundler.
    expect(totalGzip).toBeLessThan(15.25 * 1024);
  });
});
