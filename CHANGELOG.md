# Changelog

## [Unreleased]

### Added

- **A reference line with an end is a band.** `to` beside `value` in `referenceLines` fills the stretch between them — a target range on the value axis, a shift along the time axis — with its `label` inside. `style: 'hatch'` draws it in diagonal lines: a stretch nothing is known of.
- **`xAxisType: 'time'`** on a line or an area puts each point at its instant, so a gap of an hour is as wide as an hour. A solid line is not drawn across a hatched band of a measured x axis, from the value before it to the value after; a dashed or dotted one, an estimate, goes on.
- **`checkSpec` says where a chart would not show what its data says**: a value below zero in a `chart.pie`, `chart.funnel` or `chart.treemap`; the dates or times of a `chart.line` or `chart.area` drawn evenly though they are not evenly spaced (one step more than twice another — a working week, months and a single missing reading pass); a point whose `x` is not what `options.xAxisType` places; and an `xAxisType` there is none of.

- **`options.fieldLabels` names the columns of a chart's table of values** — `{ "name": "Point", "start": "Begin" }`. The table a screen reader gets was headed by field names wherever no axis name was drawn, and `start`, `end`, `label` and `color` of a gantt could not be named at all.

### Changed

- **A gantt reads on a low canvas.** Where its rows are low, the room above the plot goes to the bars, the words of a vertical reference line stand among the tick labels (which make way for them), and every row keeps its name, in a smaller size. On the lowest canvases the tick labels go before the names do. A strip 72 px high drew bars of 2 px, and one of four rows lost two names without a sign.
- **Midnight on a gantt of a day or two is written as a date** — `1/2` among the hours, not a bare `2`.

### Fixed

- **A value of a spec that goes into a style stays there.** A threshold `color` of a `gauge` or `progress`, `maxHeight` of a `code`, `columns` of a `compose` and `aspectRatio` of a `gallery` could add declarations of their own, and make the browser load an address (`url(…)`) that `setMediaOrigins` never saw. Such a value is dropped.
- **A `table` with `pageSize` prints all its rows**, sorted and searched as on screen and without the page buttons. Only the rows of the page on screen were on the paper. Past 2,000 rows the paper says how many are left out. A table in the dark theme prints in the light one, as charts do.
- **A value below zero is not drawn in a funnel, nor named in the legend of a pie or a funnel.** It has no share of a whole: a funnel drew it as a small step, and a pie, which drew no slice, kept its name in the legend in another slice's colour. The table of values and the description still hold it. A `select` from either chart now carries the row's `_index`.
- **Stripes show in Firefox** — `emphasis: 'hatch'` on cards and table rows, the hatched cells of a `status-grid`, and the lines of `steps`. Firefox lost most stripes of a repeating gradient whose colour is made with `color-mix()`.
- **Requires `@formdown/core` and `@formdown/ui` 0.32.2**: a long `description` of a choice no longer pushes the other choices out of a long select's list.

## [0.62.1] - 2026-12-31

### Fixed

- **A press on the legend of a chart with `options.selectable` no longer chooses the category under it.** It hid or showed a series and chose at once. The mark of the chosen category leaves the legend's row out as well, in `<u-widget>` and in `renderToSvgString`.

## [0.62.0] - 2026-12-31

### Added

- **A table wider than its place shows that there is more to the side.** The edge toward the hidden columns fades, and the fade goes once the table is scrolled to that end. Where scrollbars hide at rest (phones, macOS) the last column was cut through a letter with no sign that it scrolls. The table of a chart's values does the same.

## [0.61.0] - 2026-12-30

### Added

- **A chart of one series takes a tone per row — `mapping.tone`** names the field that holds it, as in a waterfall: the bars of a `chart.bar`, the points of a `chart.line`, `chart.area` and `chart.scatter` are drawn in the tone's colour, in both themes. A line and a fill keep the colour of the series, and a line of many points marks only the ones in `watch`, `warn` or `alarm`. `checkSpec` says when a chart has several series and the tones are not drawn.

## [0.60.1] - 2026-12-30

### Fixed

- **Requires `@formdown/core` and `@formdown/ui` 0.32.1**, a security fix for pages that draw forms other people write. A `form` widget writes the attributes of its fields itself, so what the fix is about does not reach it; an app that also uses `<formdown-ui>` or `@formdown/core` of its own gets the fixed copy with this version.

## [0.60.0] - 2026-12-30

### Added

- **A bar, line or area chart draws long rows — `mapping.color`** names the field whose values each get a series, so the answer of a query grouped by two fields (`{ month, region, sales }`) is drawn as it came: stacked, coloured by name, in the legend, the tooltip and the table of values. The key was ignored on these charts, and the same category was drawn again for each row.
- **`options.empty`** on every chart, `table`, `list`, `bar-list` and `status-grid` writes words in place of a list without rows — your own, or `true` for the locale's. A locale can give them as `noRows`.

### Changed

- **Requires `@formdown/core` and `@formdown/ui` 0.32.0.** `checkSpec` now says when a line of `formdown` text holds two fields, of which only the first is read; the second was dropped without a word. An app that installs that version beside this library has one copy of it.

### Fixed

- **A reference line over an axis of times stands at its time.** With `axis: 'x'` it was drawn only when `value` was the text the axis shows, which follows the reader's locale; an ISO date or time drew nothing. It stands at that time or the nearest one now, and `checkSpec` names a line outside the times of the data, which is not drawn.
- **Text on a tint of its own colour is read on a light page.** The words of a status badge — `status-card`, `header`, a `status` pill, a list's badge, a toned table row — stood at 3.9 to 4.3 to 1 in most tones; they are a little darker now, 4.5 or more (`--tone-ink`). The colours of `code` (keywords, strings, comments, numbers) and its line numbers were 2.6 to 4.2 and are 4.5 or more too, on a highlighted line as well.
- **The table of a histogram's values names its first column** — by the data's field, or "Range" (`구간`) for plain numbers. The head cell was empty.
- **A pie's legend no longer stands on the names beside its slices, or on the pie.** On a narrow canvas, where they would meet, the slices' names stay and the legend, which repeats them, goes; where those names would be shortened or are not drawn, or with `legend: true`, the legend stays and the pie moves into the room beside it. The words in a donut's hole move with it. Nothing changes where they do not meet, or where `options.echarts` places the legend or the series.

## [0.59.0] - 2026-12-29

### Added

- **Charts without a browser — `renderToSvgString` in `@iyulab/u-widgets/static`** draws a `chart.*` spec to an SVG string at build time or on a server: the picture `<u-widget>` draws, in the light or the dark theme or with tokens of your own. It holds no script and no style, so it shows under a strict content security policy and prints; it is an image named by the spec's `title` and described by its values; and the same spec always gives the same string.
- **A chart's categories can be chosen — `options.selectable`** on bar, line, area and waterfall: a press anywhere in the category's band, or the keyboard (one Tab stop, arrows, Enter). It reports a `select` event and draws the choice picked out; `options.selected` sets it. Where the axis has no room for every name, the chosen one is among those written; a category with no value says so. Until now a chart reported only presses on a mark, and the keyboard had no way in.
- **`chart.waterfall` draws a statement of profit and loss**: `options.connectors` joins the bars at the running level, `options.showLabel` writes each value over its bar with its sign, `mapping.tone` colours a row, `--u-widget-chart-increase`, `-decrease` and `-total` colour the kinds of step, and `yFormat` and `unit` reach the labels and the tooltip. A name wider than its bar's place wraps instead of being left out.
- **`options.valueAxis: false`** hides the value axis of a bar, line, area or waterfall chart whose marks carry their values, with room kept for a value at the top.

### Changed

- **Bars, meters and gauges go to a new value in a short transition** (`--u-widget-duration-slow`, 300ms) instead of jumping: a `bar-list`'s bars, a card's or a metric's meter and ring, a gauge's arc and its rising levels, as the progress bar already did. Nothing moves at the first draw, and nothing where the reader asked for less motion. The written figure changes at once. A row of a sorted `bar-list` moves from its own last length when it changes places.

### Fixed

- **A script address behind a control character is not linked to.** `citation`, `markdown` links and `navigate` actions read a URL's scheme as a browser does and link only to `http:`, `https:`, `mailto:`, `tel:`, `sms:` and relative URLs; `\u0001javascript:…` passed the check as an unknown scheme, became a `javascript:` anchor and was handed on in a citation's `navigate` event, and a `navigate` action was not checked at all. A refused link leaves its text, `checkSpec` says which one, and a link of any other scheme (`ftp:`, an app's own) is now text too.
- **The line under a title is in the widget's font.** `description`, and both lines over a `compose`, took the font of the page around the widget — a serif line under a sans title on a page set in serif.
- **A unit in Hangul, kana or Chinese characters stands on its figure** in charts and table cells — `4,493만`, not `4,493 만`. Other units keep their no-break space.
- **`compact` groups thousands in every locale** — `5,000만` in Korean, which read `5000만` beside grouped figures. A chart writes no `-0`.
- **A donut writes its `options.center`.** The label and value for the hole were accepted and never drawn.
- **Charts on a dark page read as they should.** Labels over bars and beside a pie had a white outline, a radar's names and a colour scale's ends were dark grey on dark, and a box, a radar's web and the gaps of a funnel were painted white.
- **With ECharts 5 the axis labels stay on the canvas.** The room for them was asked for in words only ECharts 6 knows, so on 5.x they were cut off at the edge; a radar's legend no longer stands over its top axis name there.
- **A gantt's `hatch` is drawn as lines wherever the option is built** — `toEChartsOption` without a document gave a plain bar.
- **A waterfall that falls below zero is drawn where it belongs.** A change across zero, or below it, was stacked on the wrong side — a loss larger than what was left stood above zero.
- **`options.colors` on a waterfall is increase, decrease, total.** Its first colour went to the invisible stack the bars stand on, so two colours painted the increases in the second.
- **A waterfall's tooltip names the bar and its value.** It listed the invisible stack the bars stand on.
- **A chart is not cut in two by the end of a printed page**, and a title stays on the page of what it names. A chart that does not fit in what is left of a page goes to the next one.
- **The table of a chart's values writes a measured x as it writes y** — in the widget's locale, rounded — on a `chart.scatter`, and on a chart with `xAxisType: "value"`. It was the raw number: `16.666666666666668` in a German page, `16,667` now. `xFormat` still decides where it is given, and a numeric category (a year) is written as it came.
- **A chart whose `mapping` is complete no longer logs that no fields could be inferred.**
- **The table's previous button reads "Previous" in English**, not "Prev", so its visible word is in its accessible name, "Previous page" (WCAG 2.5.3).

## [0.58.0] - 2026-12-28

### Added

- **`date:short` and `date:weekday`** write a date without its year — `12. 28.` and `12. 28. (월)` in Korean, `12/28` and `Mon, 12/28` in US English — wherever a format goes: a column, a value, an axis. `datetime` takes them too, and they combine with a timestamp's unit (`date:ms:short`).
- **`options.colors` takes a colour per value** — `{ "Done": "#16a34a", "Late": "#dc2626" }` — on every chart whose marks have names: series, `mapping.color` groups, slices, stages, treemap nodes, a bar's categories, a waterfall's `Positive`, `Negative` and `Total`. Values not named take the palette in order. A value may also be a tone (`"Late": "alarm"`), drawn in the theme's colour for it.
- **`showLabel: "total"` on a stacked `chart.bar`** writes the sum past the end of each stack and nothing on the segments. Turning a series off in the legend counts it out.
- **`bar-list` `options.layout: "inline"`** puts each row on one line — name, bar, value — with the name column as wide as the longest name. A box narrower than 240px keeps the stacked rows.
- **`options.viewAsTable`** on every chart: a button that puts a table of the chart's values in its place and back.

### Changed

- **Requires `@formdown/core` and `@formdown/ui` 0.31.2.** It escapes script attributes, button labels and form ids in a form drawn with its text escaped, as the form widget draws. An app that installs that version beside this library now has one copy of it.

### Fixed

- **The names beside a pie stay on the canvas, and read on a dark page.** They took 80px whatever room there was, so near an edge a name was cut off and a long one shortened on a wide chart; a name now takes the room there is. On a dark page they were dark letters doubled by a white edge; they are in the text colour, without an outline.
- **The bars of a compact `bar-list` can be compared.** Each row set its own columns, so the bar beside a longer value was shorter for the same share. Every bar now starts and ends at the same place, and the label column is no wider than its longest label.
- **A chart's values can be read without seeing it.** A screen reader had only the chart's title. Beside each chart there is now a table of what it draws — a column per field, a row per row, in the chart's formats, up to 200 rows — that takes no room on the page. It is `::part(table)`.
- **`description` is drawn under the title of every widget**, small and in the secondary text colour — what the figures cover: a period, a unit, a source. The spec has always taken it, and only `confirm` drew it. It is `::part(description)`, and a chart also carries it as its accessible description. A `header` keeps its own `subtitle`.
- **A lone reference line's label stays on the canvas.** Near an edge its words ran past the canvas and were cut off; it now stands beside its line there.
- **A vertical reference line's label is not written over the name of the y axis.** Near the left edge the two met above the plot; the name now stands over the label where they would. `options.echarts.yAxis.nameGap` still decides where it is given.

## [0.57.1] - 2026-12-28

### Fixed

- **`chart.gantt` reads a timestamp of any precision.** A first `start` longer than 30 characters — seven fraction digits and an offset, `2026-12-28T10:09:23.5630036+09:00` — was not taken as a date, and the chart drew its rows with no bars. A table column of such times is now also read as one of times. When no interval of a chart can be drawn, the console says which values it read.
- **A reference line past the data is drawn on every axis that measures.** A due date before the first bar of a `chart.gantt`, or a limit beyond the points of a `chart.scatter` or of a numeric x axis, was left out; the axis now reaches it. A `min` or `max` in `options.echarts` still wins.
- **`checkSpec` takes `options.compact` for any widget.** The frame has always read it — it closes the panel's padding — but the check called it unknown on a widget without a compact form of its own.

## [0.57.0] - 2026-12-28

### Added

- **`--u-widget-chart-height` can be set on any ancestor.** Each widget declared it on itself, which hid the value of the page around it, so a page could only set it on the widget. Unset, a chart is 300px tall as before.

### Changed

- **Five colours of the light chart palette are darker, so every one stands 3:1 against a white page:** 2 `#069ce4`, 3 `#06a878`, 4 `#cc8400`, 5 `#dc2626`, 8 `#0a94a8`. Four of them were between 2.15 and 2.77 and thin lines were hard to see; red moved with them to stay apart from the darker amber for readers with a colour vision deficiency. The dark palette and pages that set `--u-widget-chart-color-*` or bridge a house palette are unchanged. To keep the old ones: `#0ea5e9`, `#10b981`, `#f59e0b`, `#ef4444`, `#06b6d4`.

### Fixed

- **A time axis names its months in the widget's locale.** The default ticks of `chart.gantt` and of a `time` axis in `options.echarts` had English month names on every page (`29 · Dec · 3`); a Korean one now reads `29 · 12월 · 3`. `xFormat` and a formatter in `options.echarts` still win.
- **`showLabel` on a stacked bar writes a value only where its segment has the room.** A segment of zero wrote its `0` over its neighbour's edge, and a narrow one ran past its sides. The tooltip still has every value.
- **The `lastValue` figures of lines that end close together are laid out apart.** They were written over each other; the upper ones now stand over the points and the lower ones under them, and they are laid out again when the chart is resized.
- **A printed chart is whole, and reads on white.** It kept the width it had on the screen, so its right part fell off the paper, and a dark one printed pale text. It is redrawn for paper before the page is printed, and every widget prints with the light colours. `--u-widget-chart-print-width` sets the width for another page size.
- **Long numbers on a value x axis do not run into each other.** Ticks with no room are left out.
- **A reference line's label beside the plot takes the width of its words.** Twice that was kept free, which on a phone left the plot a few pixels.
- **The name of an x axis stands under the axis, centred.** It stood beside the axis's end and the plot gave up the name's whole width — on a phone the curve kept a third of the canvas, or a tenth. `options.echarts.xAxis.nameLocation` still decides where it is given.
- **A chart's tooltip stays on its canvas.** Near an edge it ran past the canvas and was cut off. `options.echarts.tooltip.confine: false` lets it out.
- **`checkSpec` looks inside `compose`.** A child widget the library does not have, an option it does not take or a value of the wrong type passed as valid; each is now reported by its place (`children[0]: …`). A chart whose `data` is an empty list is a warning.
- **No widget writes a `style` attribute.** Bar and meter lengths, grid columns, a collapsed child's span and a markdown table's column alignment were written as `style` attributes, which a page with `style-src 'self'` refuses — bars were empty and grids fell to one column. They are set as properties (the alignment by the element's own sheet). The charts' tooltip is the chart engine's own markup and is not covered.
- **A markdown table column without a colon in its separator starts at the reading side** — the right one in `dir="rtl"`, where its body cells stood at the left. `:---` still means left.

## [0.56.0] - 2026-12-26

### Added

- **`<uw-chart>` says where its values are drawn.** `plotArea` answers the area between the axes in CSS px (`null` for a chart without axes), so a page can tell a chart whose title and labels left it no room.

### Fixed

- **A `status-card` without a `title` draws its state, readings, meter and note.** An empty title left the whole card blank, values and all. `validate` still warns when there is none.
- **A colour given in `options.echarts` for an axis or the legend is kept.** `axisLabel.color`, `axisLine` and `splitLine` line colours and the legend's `textStyle.color` were replaced by the theme's, so a chart on a ground of its own could not set readable labels.

## [0.55.1] - 2026-12-25

### Fixed

- **The values `showLabel` writes beside a chart's marks are in the text colour, without an outline.** On a dark page they were dark figures doubled by a white edge. A label inside its mark keeps the colour that reads on the mark, and a colour given in `options.echarts` still wins.
- **A `%` unit after a value already written as a percentage is not written again.** `format: "percent"` with `unit: "%"` read `90% %` on a chart's axis, labels and tooltip, and in every widget that takes both.
- **A compact `status-card` wraps a reading wider than the card.** The value ran past the card's side and was cut off there.

## [0.55.0] - 2026-12-24

### Added

- **Plain spreadsheet number-format codes are read without an import** — digits, thousands and `%` (`"#,##0"`, `"#,##0.00"`, `"0.0%"`), in every `format`. They were shown as the plain value unless `@iyulab/u-widgets/components` was imported; that import is still what reads the other codes (sections, colours, literals, currency).
- **`options.lastValue` on `chart.line` and `chart.area`** — a dot on each line's newest point with its value written over it, in the value format and unit.
- **`segments`, one word for an instrument's cut scale** — `options.form: "segments"` on `gauge` (an arc of segments) and `bar-list`, and `form: "segments"` on a `meter` (`metric`, `stat-group`, `status-card`). A bar lights whole segments of twenty: any amount lights one, only a full scale lights all.
- **`options.frame: "glass"`** — a see-through pane that blurs what is under it, for a widget over a drawing or a picture. A reader who asks for less transparency gets the paper whole.

### Fixed

- **The tooltip's header over a numeric x axis reads in the widget's locale.** It was the chart engine's own text whatever the locale — `1,050.00` over values written `2,5` on a German page. It is now written as the axis writes its ticks (`xFormat` included), a long fraction cut to four significant digits. An `axisPointer.label.formatter` in `options.echarts` still wins.
- **A reference line without a `label` writes its value as its axis does**, in the locale: `5,76`, not `5.76`, on a German page.
- **The labels of vertical reference lines that stand close together are laid out side by side** instead of over each other: the left one ends at its line and the right one starts at its own, and one that still has no room goes a row up. They are laid out again when the chart is resized.
- **A `gauge` or `progress` with no value draws an empty scale and `—`, not a reading of zero.** A missing, `null`, blank or non-numeric `data.value` put the needle at 0 (or wrote `NaN`), and told a screen reader 0.
- **Blank text under a number format is `—`, not `0`.** An empty string (a value that has not arrived, an empty cell of a sheet) with a format such as `number:1` was written as a zero, in every widget; it now reads as `null` does.
- **A `sparkline` keeps the place of a missing value.** A `null` (or anything that is not a number) was dropped and the later values moved up; it now holds its place and breaks the line, and a value alone between two gaps is a dot.
- **A value axis writes no tick twice.** With fixed digits (`yFormat: "number:0"`, `"#,##0"`) a short axis read 0, 1, 1, 2, 2; its ticks are now no closer than the format can tell apart.
- **An arc gauge opens at its foot.** The arc was drawn a quarter turn round: the scale began at the lower right and its opening faced right, so a reading's place on the arc did not read as low or high. It now runs from the lower left over the top to the lower right, and takes less height for the same width.

### Changed

- **Requires `@formdown/core` and `@formdown/ui` 0.31.1.** In a read-only form a control the page defines with a `readonly` property is read-only and takes focus, instead of being disabled.
- **A `change` without a `trend` shows the direction of its sign** — an arrow, and with a `polarity` the good or bad colour. It was drawn grey, with no arrow; without a `polarity` it stays grey.
- **An area chart's fill fades from its line to the baseline** instead of a nearly solid block, so the line and the grid under it stay readable. Stacked areas, areas with values below zero and a chart that gives its own `echarts.series[].areaStyle` are drawn as before.
- **A line of more than sixteen points draws no dot on each point.** Hovering still shows the point. A series that names a `symbol`, a chart with `conditionalStyles` and a line with a point alone between gaps keep their dots.

## [0.54.0] - 2026-12-22

### Changed — breaking

- **`@iyulab/u-widgets/components` needs `@iyulab/components` 4** (optional peer `^4.0.0`). That entry imports components
  through the named subpaths that 4.0 introduced, so 3.x no longer works with it. An app that does not import it is not
  affected.

### Changed

- **Requires `@formdown/core` and `@formdown/ui` 0.31.0.** A form field's outline can now be coloured apart from section and table lines with `--formdown-input-border-color`; unset, a form looks as before. A field the author declared `disabled` stays disabled when it has conditions, and a focused select shows its value when the host's `choices` change. A field's "other" choice now works: the text typed beside it is the field's value, and a value the field does not offer shows as "other" with the text filled in.

### Added

- **An input already answered — `options.interactive: false` and `options.chosen` on `form`, `confirm` and `actions`.**
  A widget kept in a conversation and drawn again from the same spec no longer takes a second answer: its buttons are
  off, Escape does nothing and it sends no event. `chosen` names the action that was taken (the `action` the event
  carried) and draws that button pressed — `aria-pressed`, read as pressed by a screen reader — the others faded.
  The default is unchanged (`interactive` is true). The fields of an answered `form` show their values and take no
  change: they keep their focus and are read out, a field one types into as read-only, a choice as unavailable.
- **`--u-widget-primary-text`, `--u-widget-positive-text` and `--u-widget-negative-text`** — the accent, positive and negative colours as text or an icon on the background. Each follows its colour unless set. The tones `ok`, `alarm` and `accent` follow these three.

### Fixed

- **`uw-chart` finishes its first render where `ResizeObserver` is missing** (a test DOM such as jsdom). It was an unhandled rejection, which ends a test run as failed although every assertion passes.
- **The CDN script works on a page without `echarts`.** It threw `echarts is not defined` while loading and defined no
  element at all; every widget but `chart.*` now draws, and a chart names the missing script in the console. The README
  shows the script order.
- **Links, changes, step labels, error messages and toned text are readable in the dark theme of `@iyulab/components`.** `themes/components.css` gave text the colour made for a fill under white text: 3.07:1, 3.80:1 and 2.74:1 on the dark background. Text now takes the `-strong` colours (at least 4.5:1); fills keep theirs. In the light theme the same text is a step darker. A page that loads this sheet and sets its own `--u-widget-primary` on `u-widget` should set `--u-widget-primary-text` with it.
- **`themes/shadcn.css` applies.** Its light block was dropped by the browser (the comment above it closed too early), and it wrapped Shadcn's variables in `hsl()`, which is not a colour when they hold `oklch(…)` or `hsl(…)` as they do with Tailwind v4. It now reads the variables as they are. Variables that still hold bare channels (`--primary: 222 47% 11%`) have to be wrapped in `hsl()`, as Shadcn's Tailwind v4 guide describes. The text on a primary or destructive button comes from Shadcn too, the colours Shadcn does not have follow the page's `.dark` class rather than the system setting, and a page's own `u-widget` rule now wins in dark mode as well.
- **Both theme sheets reach `uw-bar-list`, `uw-header`, `uw-status-card` and `uw-status-grid` used on their own.** They were missing from the sheets' selectors and kept the default colours.

## [0.53.0] - 2026-11-27

### Added

- **`@iyulab/u-widgets/tools` exports the format grammar** — `FORMAT_WORDS` and `isKnownFormat(format)`, the test `validate` warns by, for a checker that holds a format string to it without loading the elements.

### Fixed

- **The value of a reference line without a label is no longer cut off.** In bar, line, area, scatter, histogram and gantt charts such a line's value was left at the chart library's default place, past the plot's right end, where the layout kept no room for it — on a wide chart `26` showed as `2`. It is now placed as a labelled line's words are: inside the plot above the line's end, or, when the data reaches the line at both ends, past the right end with room kept for it.

## [0.52.0] - 2026-11-25

### Changed

- **`validate` says when an axis format is a word the format grammar does not have.** `options.xFormat`, `yFormat`, `valueAxisFormat` and `categoryAxisFormat` given a string such as `"month"` were shown as the plain value without a word; `validate` now warns that it is not a format and lists the words (`number`, `compact`, `currency`, `percent`, `date`, `datetime`, `time`, `bytes`, a spreadsheet number-format code).

## [0.51.0] - 2026-11-19

### Added

- **`custom-elements.json` — a Custom Elements Manifest for every element.** The package ships `dist/custom-elements.json` (reachable as `@iyulab/u-widgets/dist/custom-elements.json`, and declared in the `customElements` field of `package.json`) so editors, documentation tools and AI agents can read each element's attributes, properties, events, slots and CSS parts without parsing the source. It is generated at build time (`npm run analyze`) and covers all 21 elements; events are listed with the type of their `detail`.

### Changed

- `@formdown/core` and `@formdown/ui` are taken at 0.28.0 (they were at 0.26.0): a number field shows its sign at the end it belongs to in a right-to-left page, and number inputs expose their own part. The form widget is drawn as before in a left-to-right page — the unit, end-to-end and MCP suites pass unchanged.
- The MCP server (`@iyulab/u-widgets-mcp` 0.7.14) follows `^0.51.0`.

### Fixed

- **A header with a clock no longer draws a second time when its spec is given after it is on the page.** The clock sets the time it shows
  when it starts, and it started in `updated()`, so a header that got its spec after being attached was drawn again and, in a development
  build of Lit, logged «scheduled an update after an update completed» in the console of the app. The clock now starts before the draw.

## [0.50.0] - 2026-11-16

### Changed

- **A table orders its text columns with digit runs read as numbers, in the widget's locale.** Sorting a column of text used the browser's default string comparison: `A-10` stood before `A-2`, and whether Hangul came before or after Latin followed each user's browser language. A table now compares `A-2` before `A-10`, takes case and diacritics as the same letter (equal rows keep their order), and uses the widget's `options.locale`, then the app default (`setDefaultLocale`), then the page's `lang`. With `@iyulab/u-widgets/components` imported it uses the `@iyulab/components` text order (`compareText`), so the table orders rows as the components tables do; that import now needs `@iyulab/components` 3.1 or later (the optional peer range moves with it). A value that reads as a number still sorts by value.
- `@formdown/core` and `@formdown/ui` are taken at 0.26.0 (they were pinned at 0.24.0); the form widget is drawn as before — the unit, end-to-end and MCP suites pass unchanged.
- The description of the `referenceLines` option says the shape of an item — `[{value, axis?, label?, color?, style?}]` — as `series` and `conditionalStyles` already did. A tool that lists a chart's options had no word for it, and a reference line written in ECharts' own shape (`yAxis`, `lineStyle`, a `label` object) was dropped by the chart without a sign.
- `checkSpec` refuses an object where a list of settings goes (`referenceLines: { y: [...] }`, `series: "x"`): the chart calls a list's method on it and draws nothing, and the check had let it through. It says it wants a list of objects.

### Fixed

- **Code keeps its left-to-right order in a right-to-left page.** The code widget took the page's direction as its paragraph direction, so the closing punctuation of a line (the `)` and `;` of `foo(bar);`) moved to the far end of the line and the line numbers stood on the right of the code. The widget is now isolated and laid out left to right whatever the page's direction is: line numbers on the left, lines starting at the left edge. A left-to-right page is drawn as before.
- **A table cell keeps its own direction in a right-to-left page.** The text of a cell is data. A line of Latin letters in a right-to-left page (a company name, a part number) had the page as its paragraph direction, so its full stop and a leading sign jumped to the other end: "Blue Harbor Co." read ".Blue Harbor Co". Each cell value is now isolated (`<bdi>`): it reads in its own direction and stands where the cell puts it (the start edge, as its alignment says). A left-to-right page is drawn as before.
- **The widgets mirror in a right-to-left page.** Their stylesheets named screen sides (`padding-left`, `border-left`, `margin-right`, `text-align: left|right`, `right: 10px`, four-value `padding`), so in a page with `dir="rtl"` a markdown list's indent, a quote's bar, a status card's tone bar, a key–value list's label axis, a table's text and number columns, the marks beside a value and a stat group's divider stayed on the left. They now use the logical forms (`padding-inline-start`, `border-inline-start`, `text-align: start|end`, `inset-inline-end`, `padding-block` + `padding-inline`), which draw exactly as before in a left-to-right page. A table column's `align: 'left' | 'right'` in a spec reads as the start or end of the line (it flips in a right-to-left page). The `bevel` and `well` frames keep their lit upper-left edge on both directions — a light source is a screen side, not a reading direction.

### Added

- **`date:ms` · `datetime:ms` · `time:ms` (and `:s`) read an epoch timestamp.** The date formats read strings; a number passed through as it was (`formatValue(12345, 'date')` is `'12345'`, and still is — `20250115` could as well be a compact date), so a table cell or a metric holding epoch milliseconds showed the raw number. Naming the unit makes it a date: the moment is written as local wall-clock time, as a date string without an offset is. No parameter, an unknown one, or a value that is not a finite number behaves as before.
- `getWidgetOptions` carries, on an option that is a list of settings (`referenceLines`, `series`), the fields an item takes and the type of each (`items`), from the same table `checkSpec` holds items to — one source, so a tool that reads the options and the check that refuses a misspelt field cannot disagree.

## [0.49.0] - 2026-11-08

### Fixed

- A `status-card` reading with an empty label (`label: ""`) draws its value, with no words beside it, instead of vanishing — a reading with no `label` at all is still left out.
- The CDN script (`u-widgets.global.js`) draws charts again on a page that loads the full `echarts` build: it threw while loading (`Cannot read properties of undefined (reading 'install')`) because the named charts it registers are not exports of that global, and every `chart.*` widget stayed a "module not loaded" notice.
- A `progress` bar reads the `min` and `unit` it lists: the bar runs from `min` to `max` (it always ran from 0, and `aria-valuemin` said 0), and the unit is written after the value in the label (and in a `{value}` of the label template). Both were listed and did nothing. A `gauge` no longer lists `label` — it was never read; the gauge's words under the value are `subtitle`, and `label` is the `progress` template.
- A list of records that holds `null` where a record would be — what a source answers when it cuts or pads a list — no longer breaks the widget that reads it: a `bar-list` or a histogram drew nothing and logged "Cannot convert undefined or null to object". The `null` is no record, so it is no row; a list of values keeps its `null`s (a gap in a series).

### Documentation

- The skill's custom-properties reference lists the knobs a host may set and that are declared nowhere: the figure, value and heading scales and weights, the kicker colour, and the title band/tab tokens (`--u-widget-title-bg`, `-ink`, `-pad`, `-radius`, `-display`, `-width`).

### Added

- `showLabel: true` on a `bar`, `line` or `area` chart writes each value on its bar or point, in the format and unit the value axis uses (above the bar; inside it when stacked; to its right when horizontal). The option was listed for these charts, the scatter, the waterfall, the radar, the funnel and the treemap and changed nothing on any of them. A radar now writes its values with `true`; a funnel and a treemap hide their labels with `false` (they showed them always); the scatter and the waterfall no longer list it. The `echarts` passthrough still sets a series' own label.
- `bar-list` takes `options.sort` (`"desc"` or `"asc"`): the rows are ordered by value before `maxItems` cuts them, so a list of the highest three or the lowest three can be drawn — it showed the first rows in the data's order, which made a title like "highest" false. Ties keep the data's order; the bars still share the scale of all the rows.
- `options.header: false` on a `table` draws the rows alone, with no column headers on screen — a list of rows under a heading of the page's own. The headers stay in the page for a screen reader; a column cannot then be sorted by clicking its header.
- A `kv` value takes the scale and the weight of the figures a host asks for (`--u-widget-value-scale`, `--u-widget-value-weight`), as a `list` row and a `status-card` reading do; with neither set it is drawn as it was.
- `strike` joins the emphasis words (`invert`, `hatch`, `stamp`, `blink`): the item's words are struck through in the colour of its tone — a cancelled flight, a withdrawn order, a retired machine — on a table row, a status cell, a status card, a metric, a status item. Where a widget reads an emphasis it reads this one; an older library draws the item with no emphasis and warns of the word.

## [0.48.0] - 2026-11-05

### Added

- A table row takes an emphasis beside its tone: `mapping.emphasis` names the field holding it, and the row is drawn `invert` (the tone as the row's ground), `hatch` (lines of the tone) or `blink` (its mark blinks; steady for a reader who asks for less motion) — the second channel besides colour that the status card and list already have, so a table row can say it without colour.

### Fixed

- `checkSpec` takes `options.frame` for any widget — every widget reads it, though only `status-card` and `compose` list it — and warns of a word that is not a frame (or `none`).

## [0.47.0] - 2026-11-04

### Added

- **A gantt interval can have a texture: the `texture` mapping field.** An interval was a bar in a colour, so a bar standing for a value that was estimated, or lost, 
  could say so only by colour. `texture` names a field whose words say it otherwise: `hatch` fills the interval with diagonal lines, `dashed` draws a dashed outline 
  and no fill, both together lines inside a dashed outline; a label on one is drawn in the interval's colour (with a halo over lines). Other words, and no field, draw the plain 
  bar. The charts bundle's budget goes from 11.5 to 11.75 KB gzip for it (measured 11.60 KB).

- **The title above a widget can be a band or a tab: `--u-widget-title-bg`, `-ink`, `-pad`, `-radius`, `-display` and `-width`.** The title was plain text over the
  widget. A host that sets the fill and the ink (and `inline-block` and `max-content` for a tab) draws it as a filled strip or tab, as a panel of a printed page or a window of an
  older desktop has one; none of the tokens is declared, so a host that sets nothing gets the plain title it had.

- **Four more frames: `bevel`, `well`, `block` and `double`.** The frames could be a card, a plate, a ticket, a stamp or a sheet of tape, but not the edges that
  make a window of an older desktop (a raised and a sunken panel), a panel of a printed page (a thick rule with a hard offset shadow) or a form (a double rule),
  so a board that wanted them drew its panels by hand. `bevel` and `well` take their light and dark edges from the paper's own colour; `block` and `double` take the
  ink's. A frame you did not name is unchanged.

## [0.46.0] - 2026-11-02

### Added

- **`header` takes `data.since` and `options.timeZone`.** A header could show the date and time a thing is for, but not how fresh it is ("last updated 3 minutes
  ago") and not the source's own clock: a `time` that carries an offset was shown on the viewer's clock, so a source's 14:10 in Seoul read 05:10 anywhere on UTC.
  `data.since` is a date-time written as how long ago it was — "now", "3 minutes ago", "2 hours ago", "2 days ago" — in `options.locale`'s words (a time a little
  ahead of the viewer's clock reads "now"; a text that is no date-time shows nothing), refreshed every 15 s while the header is on the page and never announced.
  `options.timeZone` (an IANA name) is the clock a `date` or `time` that carries an offset is shown on; a time written without an offset is a wall clock where it was
  made and stays as written, and a name that is no zone changes nothing. A header without them is unchanged.

- **A `list` row's badge takes the row's tone, and `status` takes `options.face: "pill"`.** A word that names a state — a stage, a status — reads at a
  glance when it is a rounded fill of the state's colour, but the list's badge was always grey and `status` drew only the
  mark and the text in colour. Now a `list` row that names a tone (`mapping.tone`) gives its `mapping.badge` a tinted fill
  and the tone's colour, as the status card's badge has; a row without a tone keeps the grey badge. And `status` takes
  `options.face`: `"pill"` draws each item as a rounded fill of its tone around the mark, the label and the words (an
  item without a tone gets a neutral fill; an `invert` or `hatch` item keeps its own fill). A list with no tone, and a
  `status` without the option, are unchanged.
- **`markPoint` in `options.echarts` is drawn.** A series's `markPoint` (the lowest or the highest point, or a value at a coordinate, with a label) was merged
  onto the chart's option but never drawn, because the component that draws it was not registered — `markLine` was. It is now, so a chart can mark its
  lowest point or call out its last value through the `echarts` option. A chart that names no `markPoint` is unchanged.
- **`options.compact` for `status-card` and `bar-list`** (`list`, `table`, `steps` and `citation` already had it). A compact
  `status-card` puts the name and the badge on one line, leaves out the subtitle, shrinks the picture and shows each reading as
  its label and value side by side, so a card with a reading or two stays readable at about 50px tall; a compact `bar-list` puts
  each row on one line — label, bar, value. Without the option nothing changes.
- **`options.compact` also gives a frame's padding back.** A widget drawn in a frame (`options.frame`, or a host's skin frame) took 16px × 20px of its box
  for the frame's padding whatever its size, so a small compact card in a frame had its name and readings squeezed into what was left. With `compact` the frame
  keeps its surface and edge and pads 6px × 10px (the masked `ticket` and `postage` frames keep enough to clear their notches). A widget without
  `compact`, or without a frame, is unchanged.
- With `@iyulab/u-widgets/components` imported, a searchable `table` matches its search box as the `@iyulab/components`
  select and table filters do — case and diacritics folded (`zoe` finds `Zoë`), Korean initials (`ㅂㅅ` finds `부산`), and
  rows narrowing while a Korean syllable is still being typed, instead of waiting for it. Without the import the search is
  unchanged.
- **`options.frame` takes `none`, and a `status-card` takes `options.frame`.** `none` is no frame at all — not the panel, and not the panel's
  padding; `card`, `flat` and the rest are as before. A small `status-card` under a host that frames its boxes itself (a board's skin)
  can now say `frame: "none"` and keep the whole box for its name and readings; `compose` takes `none` for a child as well. A card that
  names no frame is unchanged.
- **The headline figure of `metric` and `stat-group` follows two tokens a host may set: `--u-widget-figure-scale` and `--u-widget-figure-weight`.**
  The figure was fixed at 2rem (smaller in a narrow card) and weight 700, so a page that wanted a large light number, or a small one, had to
  restyle the widget from outside. The scale multiplies the size at every width the figure is drawn in; the weight is the font weight.
  Neither token is declared, so a host that sets nothing gets the figure exactly as before.
- **A `status-card` reading and a `list` row's trailing value and time follow `--u-widget-value-scale` and `--u-widget-value-weight`; a `header`'s heading follows
  `--u-widget-title-scale` and its kicker `--u-widget-kicker-color`.** These were fixed (a reading 600 at 0.875rem, a trailing value 500 at 0.8125rem, the heading
  1.5 / 1.25 / 1.1rem by level, the kicker in the secondary text colour), so a page that wanted a large light amount in a row, or a heading that carries a page, had to
  restyle the widget from outside. The value tokens are apart from the figure tokens on purpose: a host that enlarges the headline figure of a `metric` does not thereby
  enlarge every value in a row. None of the four is declared, so a host that sets nothing gets every widget exactly as before.

### Changed

- The optional peer `@iyulab/components` is `>=2.38.0` (was `>=2.36.0`). From 2.38.0 its number-format engine answers `null` for a
  code the platform cannot write, instead of throwing a `RangeError`, so the guard u-widgets kept around the reader is gone — the
  value is shown as it is, with the console warning an unsupported code gets. A host on 2.36 or 2.37 moves to 2.38 or later.

### Fixed

- **A `glow` frame follows the widget's tone.** The frame is documented as taking the widget's tone for its border and halo, but the tone lives
  inside the widget and the frame around it never saw it, so cards in different states all glowed in the accent. The frame now takes the `tone`
  the widget's data names (a `status-card`'s state), so an alarming card glows in the alarm colour and a quiet one in the ok colour; a widget that
  names no tone glows in the accent as before, and the other frames are unchanged.
- **Text cut with «…» can be read in full on hover.** The `bar-list` label, the `kv` value, the `status-card` badge and
  reading names, the horizontal `steps` labels and the secondary line of one-line `table` list rows ended in an ellipsis
  with the full text nowhere — they now carry it as a `title` (the `table` primary line and `status-grid` cells already
  did), like the gauge band names in 0.45.0.
- The widget catalog lists `total` among a waterfall chart's mapping keys and `opacity` among a scatter plot's. The charts read them (a per-row total flag, a point
  opacity field) but the catalog named only `x` and `y` for the waterfall and `x`, `y`, `color` and `size` for the scatter, so anything that offers a chart its
  mapping from the catalog could not name them.
- **Screen readers no longer announce «clickable» on table rows, sortable headers and list items.** Measured with NVDA
  in browse mode, each was announced as «clickable»: it carried a click listener on the element. The handlers are now
  heard on the shadow root; clicking and Enter/Space work as before.

## [0.45.0] - 2026-10-31

### Added

- `status-grid` cells take an `emphasis` — `invert` (a cell filled with its tone), `hatch`, `blink`, or `stamp` (a heavy frame; a cell
  is too small for a stamp's text) — the second channel besides colour that `status-card`, `stat-list` and the other state-coloured
  widgets already draw. A cell with an emphasis word the widget does not know is drawn without one, as before.

- `callout` takes `options.live`: `"auto"` (the default — a `warn` or `alarm` callout is announced at once, the other tones at
  the next pause, as before) or `"off"`, which draws it as a plain `note` that is not announced. A host that shows content
  already written — a saved report, an earlier conversation — is not telling the user anything new, and a screen reader
  broke off for every warning callout in it. The look of the tone is unchanged.
- `metric` and `stat-group` items take `polarity`, `changeUnit` and `target`. The change was coloured by direction —
  a rise green, a fall red — so a defect rate, a lead time or a cost that went up read as good news. `polarity` says
  which way is good: `higher-better`, `lower-better` (a rise is drawn in the negative colour, the arrow still points
  up) or `neutral` (the direction without a judgement). Without it a metric looks as before. `changeUnit` replaces
  the `%` written after `change` (`"pt"`, or `""` for an absolute amount). `target` is the comparison value, written
  under the figure in the value's format and unit («Target 2.5 %», «목표 2.5 %» in Korean — new locale string
  `metricTarget`).
- A `meter` takes `target`: a bar draws a mark across the track at that value — a bullet graph, the value and what it is
  measured against — and announces it («72 %, Target 85 %»). On a `metric`, a meter of the figure itself takes the
  metric's `target`. `metric` and `status-card` both draw it; a ring draws no mark.
- A `format` can be a spreadsheet number-format code — `"#,##0.00"`, `"0.0%"`, `"#,##0;[Red](#,##0)"` — once
  `@iyulab/u-widgets/components` is imported. It is read by `applyNumberFormat` of `@iyulab/components`, the engine its
  table and sheet read their column `format` with, so one code writes one text in a table, a sheet and a widget (and
  never a signed zero). A code the engine does not support, or any code without the import, is shown as the plain value
  with a console warning; the format words (`number:2`, `compact`, `currency:EUR`, …) are unchanged. A `format` is typed as any string for this.

### Changed

- The optional peer `@iyulab/components` is `>=2.36.0` (was `>=2.8.0`) — the `u-widgets/components` entry now imports its
  number-format engine, which 2.36.0 introduced. A package that does not import `u-widgets/components` does not need
  `@iyulab/components` at all; one that does should move to 2.36 or later.

### Fixed

- Number formats never write a signed zero. A negative value that rounds to zero (`-0.00001` at `number:2`, a tiny
  negative percentage, currency or compact value) read `-0.00`; it is now `0.00`. A value that does not round to
  zero keeps its sign.
- `number` without digits no longer writes a small nonzero value as `0`. Its default (at most three decimals) turned
  every value below 0.0005 — data in a small unit — into a column of zeros. Such a value now keeps four significant
  digits in scientific notation (`7.729E-8`, `7,729E-8` in German). `number:N` is unchanged: fixed decimals, as
  asked.
- A chart drawn wholly through `options.echarts` (`data: []`, its axes and series declared there) reads its numbers
  in the widget locale too. The locale default for value axes and the tooltip ran before the passthrough was merged,
  so an axis or a tooltip only the passthrough declared wrote `10,000` and `0.5` on a German page. It now also runs on
  the merged option — still only where no formatter is set, so one given through `options.echarts` keeps winning.
- A spreadsheet number-format code the shared engine cannot write no longer stops a widget drawing. A code with more integer digit
  placeholders than the platform's number formatter takes (about twenty) made the engine throw a `RangeError` out of the render; the
  value is now shown as it is, with the console warning an unsupported code already gets.
- `gauge`: a band label cut with «…» to fit the arc keeps its full text on the page — the subtitle now sits in a group
  whose `<title>` carries the whole label, shown on hover. A short label gets no title. (A screen reader already read
  the whole label from the meter's `aria-valuetext`.)

## [0.44.0] - 2026-10-29

### Added

- `setMediaOrigins(origins)` and `getMediaOrigins()` — say which origins media may load from. `image`, `gallery`,
  `video` (source, poster, subtitle tracks), the `status-card` picture and the `list` avatar request the URL the spec
  gives as soon as they are drawn, which lets a spec from an untrusted source put what it knows in a URL and have the
  browser send it out. They now all pass one check: with origins set, a URL outside them is not requested and the
  widget draws its `alt` text instead (`part="blocked"`); `'self'` is the page's own origin and `[]` allows nothing.
  Nothing is restricted until it is called. `checkSpec` warns of each `image`, `gallery` and `video` URL the
  restriction refuses. An inline `data:image/…` in a `status-card` or an avatar still draws, as it always did.

### Fixed

- The page theme (`<html data-theme>` or `<html theme>`) now reaches a `<u-widget>` that sits inside another element's
  shadow root. The sync looked widgets up with `document.querySelectorAll`, which does not cross a shadow boundary, so
  a widget there kept the light tokens on a dark page. A widget in a shadow tree now reports itself when it connects
  and follows every later change of the page's declaration; one that disconnects is no longer written to.

### Changed

- The MCP server (`@iyulab/u-widgets-mcp` 0.7.8) follows `^0.44.0`.

## [0.43.0] - 2026-10-27

### Fixed

- `gauge` reads `data.min` and `data.max` in every form. The arc and the level forms took the scale from `options`
  only — a capacity the source gave in `data.max` was ignored and the scale stayed at 100 — while `progress` already
  read `data.max`. The data now wins over the options, in `gauge` and `progress` alike; a value that is not a number
  (text that does not read as one, `null`, a boolean) is not a scale.

- With the components bridge (`themes/components.css`), the `warn` tone follows the app again: its text and mark take
  `--u-warning-color-strong`. Since 0.42.0 gave `warn` a colour of its own, the bridge set only `--u-widget-warning`,
  which nothing read, so a themed app kept the widget's `#b45309`.

### Removed

- `--u-widget-warning`. Nothing has read it since 0.42.0 — setting it changed nothing. Set `--u-widget-tone-warn` for
  the `warn` tone's colour.

### Changed

- README: the install section names the components bridge.
- The skill's widget catalog lists `status-card`, `status-grid`, `bar-list` and `header` (with their `uw-*` elements);
  it called `header` inline, without a tag.
- The MCP server (`@iyulab/u-widgets-mcp` 0.7.7) follows `^0.43.0`.

## [0.42.0] - 2026-10-24

### Added

- A toned value takes its own mark in place of its tone's (✓ ▲ ✕ …), so a state an app names its own way keeps its own
  mark: `glyph` on a `status-card`'s, a `header`'s, a `kv` item's and a `status` item's data, and `mapping.glyph` — the
  field holding each row's mark — on a `table` and a `list`. `toneMark(tone, glyph)` is the same for a host's own drawing.
  A `table` lists `mapping.tone` among its mapping keys, as it already read it.

### Fixed

- The `warn` tone reads on a light page: its text and mark are `#b45309` (5.0:1 on the page, 3.8:1 on its own badge),
  where they took the warning colour `#d97706` (3.2:1, and 2.5–2.8:1 on a badge). `--u-widget-warning` — a fill, a chart's
  series — is unchanged, and the dark theme keeps `#fbbf24`. Every tone is now checked at 4.5:1 on the page and 3:1 on
  its own badge, in both themes.

### Changed

- The MCP server (`@iyulab/u-widgets-mcp` 0.7.6) follows `^0.42.0`.

## [0.41.1] - 2026-10-23

### Changed

- Chart text follows the widget's type tokens: axis labels and the chart's own text at `--u-widget-font-size-caption`,
  the legend at `--u-widget-font-size-label` (the compact layout of a small chart keeps its smaller sizes). With the
  defaults this is the same 12px for axes; the legend goes from 12px to 13px.
- `themes/components.css` also bridges the four font sizes to the steps of the same names (`--u-text-body-size`,
  `-label-`, `-caption-`, `-overline-`), so a page that rescales its type — a large-text wall display — rescales the
  widgets and their charts with it. Under the house ladder the label step is 12px where the widget default was 13px.

### Removed

- `--u-widget-duration-normal` — nothing has read it since the form widget moved to `<formdown-ui>` (0.40.0), so
  setting it had no effect. Transitions read `--u-widget-duration-fast` and `--u-widget-duration-slow`.

## [0.41.0] - 2026-10-23

MCP server 0.7.5 follows `^0.41.0`.

### Added

- `table` rows and cells with a state: `mapping.tone` names a field with each row's tone (a stripe, a tint and the
  tone's mark, named, in the first cell; `past` dims a row, `now` picks it out) and a column's `toneField` a field with
  its cell's own tone. A column takes a `unit`, and `cell: "bar"` (the value as a bar against the column's `max`, else
  its largest value) or `cell: "tone"` (the value read as a tone — its mark and name). `options.interactive: false` is a
  table only to be looked at — no search, sorting, pages, row focus or picking a row — and `options.maxItems` shows the
  first rows of a table that is not paged and says how many more. A list's columns take the same.
- The tools list `sortable` among a table's options.

- `gauge` forms and scale marks: `options.form` draws the reading as an `arc` (as before) or a level rising in a
  `vertical` column, a `tank` or a `thermometer`; `options.band: { lo, hi }` draws the acceptable range beside the
  scale, `options.marks: [{ at, label? }]` labelled lines on it. A gauge's colour can be a state — `data.tone`, or a
  `tone` instead of a `color` on a threshold step (on `progress` too).

- `bar-list` widget: items compared as bars, without a chart's axes — `[{ label, value, max?, unit?, format?, tone?,
  note? }]`, each row its label, written value and a bar in its tone, on one scale (`options.max`, else the largest
  value) or an item's own `max`. `options.form: "pictogram"` draws a row of glyphs instead (`options.glyph`, one per
  `options.glyphValue`), `options.maxItems` shows the first rows and says how many more.

- `metric` (and each `stat-group` item) takes a `meter` — its value against a range, the way `status-card` has one —
  and a `note` under the value. A meter's `form` is `bar` or `ring` (on `status-card` too), and it is announced as a
  meter of its own range (`aria-valuemin` · `aria-valuemax`, the written value as its text) rather than as a
  percentage.

- `status-grid` widget: many small cells, each with a state — `[{ label?, tone, value?, unit?, format? }]`, the cells
  `square`, `chip` or `dot` (`options.cell`), `options.columns` to a row, and with `options.counts` a key of how many
  cells are in each tone. Each cell is spoken as its label, value and tone.

- `kv` is a stat list: an array item takes `unit`, `format` (the value formatted), `tone` (its colour and mark) and a
  `note` under the value.

- `header` is a title block: besides `text` and `level`, a `kicker` above, a `subtitle` under, the `date` and `time` it
  is for or a running `clock: true`, `aside` label · value pairs (formatted, toned) and the state as a `tone` badge with
  `status` words. It is drawn by its own element, `<uw-header>` (the heading keeps `role="heading"` and its level).

- `list` rows as a board shows them: `mapping.tone` (each row's tone — its mark and colour; `past` dims a row, `now`
  picks it out), `mapping.time` (a time first in each row, a date-time as its time of day), `mapping.columns` (values
  after the text, each formatted, under a caption row when labelled), `options.maxItems` (then «+N more», new locale
  key `moreItems`) and `options.layout: "tiles"`.
- The JSON schema names the `status-card` widget, and the list's `time` and `tone` mapping fields.

- `status-card` widget: one asset or place — `title`, `subtitle`, its state as a `tone` (a stripe and a badge with the
  tone's mark and the `status` words, or the tone's name in the widget's locale), `emphasis` (`stamp`: the words as a
  stamp), `readings` (label · value pairs, each formatted with `format` and `unit` and optionally toned), a `meter`
  against its range, a picture (`image` — a URL or an inline `data:image/…` — or an `icon`) and a `note`. It fits boxes
  from about 130px wide (narrow, the badge goes under the name and the readings stack), and `options.overflow` clips
  (default), fades or scrolls what does not fit.

- Tones: one vocabulary of eleven for every widget that colours a value by its state — `ok` · `info` · `watch` · `warn`
  · `alarm` · `off` · `idle` · `accent` · `past` · `now` · `next` (`watch` is the early sign before a warning, `off` is
  switched off and `idle` waiting for work, `past` · `now` · `next` are places in a sequence). Each has a mark (✓ ● ◆ ▲ ✕
  – ○ ★ ✓ ▶ ›), a name in the widget's locale (new keys `toneOk` … `toneNext`, in Korean too) and a colour token,
  `--u-widget-tone-<tone>`, in light and dark; `info` is a blue of its own rather than the accent. `TONES`, `isTone`,
  `toneLabel(tone, strings)`, `TONE_GLYPHS`, `EMPHASES`, `isEmphasis` and the types `Tone`, `Emphasis` are exported.
- `emphasis` on a `status` item and a `metric` value — `invert` (a fill of its tone), `hatch`, `stamp` (the value, or
  for a metric the tone's name, as a rubber stamp) or `blink` (a steady outline instead under reduced motion): a second
  channel besides colour for a state that must not be missed.
- A `status` item may have a `tone` and no `value`; it shows the tone's name.
- `options.frame` on any widget draws it, with its title, in a panel — `card` · `flat` · `glow` · `plate` · `ticket`
  (scalloped edges) · `postage` (perforated) · `tape` (askew) — of the page's palette tokens, so a page need not draw a
  panel under a chart. `FRAMES`, `isFrame` and the type `Frame` are exported.
- Typeface tokens: `--u-widget-font-display` (titles, the `header` widget, a stamp) and `--u-widget-font-numeric` (a
  metric's value, a gauge's reading, a right-aligned table column — with digits of one width); both are the body face
  unless set. Charts now draw their text in `--u-widget-font-family`, so a page's face reaches them too.
- A bar, line or area chart whose x values are all dates or times as ISO text labels them in the widget's locale — the
  time of day when they are on one day, the date when they are all midnights, both otherwise — instead of the raw text,
  on the axis and in the tooltip. An x format, `categoryAxisFormat` or `xAxisType` in the spec takes over.
- The tooltip writes values with the value axis format (`yFormat`, or `valueAxisFormat`) when the spec gives one —
  `3.00 kg` in the tooltip as on the axis.

### Changed

- **Breaking:** a format is written one way everywhere. A chart's `xFormat` · `yFormat` · `valueAxisFormat` ·
  `categoryAxisFormat` is a format string, as a value's `format` and a column's are — the object is not read, and
  `validate` names it:

  | Was | Now |
  |---|---|
  | `{ type: 'time' }` (any `type` alone) | `'time'` |
  | `{ type: 'number', decimals: 1 }` | `'number:1'` |
  | `{ type: 'currency', currency: 'KRW' }` | `'currency:KRW'` |
  | `{ type: 'number', compact: true }` · with `currency` | `'compact'` · `'compact:KRW'` |
  | `{ suffix: '%' }` | `'percent'` |
  | `{ suffix: ' kg' }` | `options.unit: 'kg'` (the value axis and the tooltip) |

  A percent on an axis is written as the widget's locale writes one (`50 %` in German). The grammar gains `compact`
  (`1.2M`), `compact:2` and `compact:KRW` (`₩1.2억`) for every widget's values too.

- The JSON schema's table column is the column as it is: `tone` (one of the eleven) where it still named the old
  `variant` — a column with a `tone` failed it; `format` takes the forms with a suffix (`number:2`, `currency:EUR`);
  and the new `unit`, `toneField`, `cell` and `max`.

- **Breaking:** the closed five-level vocabularies are replaced by `tone`:

  | Was | Now |
  |---|---|
  | `status` item `level` | `tone` |
  | `metric` / `stat-group` item `variant` | `tone` |
  | `table` column `variant` | `tone` |
  | `callout` `level` | `tone` (`warn` and `alarm` are announced, as `warning` and `error` were) |
  | `success` · `warning` · `error` / `danger` · `info` · `neutral` | `ok` · `warn` · `alarm` · `info` · `idle` |

  The rename is mechanical; the old words are not read. A word that is not a tone draws as no tone and warns once in
  the console, naming the tones. A `status` item with no tone is drawn plainly — no colour, no mark — where it was
  `info` before. The parts and their names (`status-icon`, `status-value`, …) are as before; the attribute a page can
  style by is `data-tone` (was `data-level` / `data-variant`).
- **Breaking:** the line under a `metric` value is `note` (was `description`) — the word `kv` and `status-card` use for
  it. The part is `note` (was `description`); `validate` warns about an item that still has `description`.
- **Breaking:** a `kv` array item is `{ label, value }` (was `{ key, value }`) — the same `label` · `value` the other
  widgets use. An item with `key` is not drawn, and `validate` says it was renamed.
- **Breaking:** `options.card: true` is `options.frame: "card"` — on a `compose` (each child in a card, as before) and on
  any widget. The panel's look is the frame's: the `.child-card` class is gone; a child in a frame carries
  `data-frame`.

## [0.40.0] - 2026-10-23

MCP server 0.7.4 follows `^0.40.0`.

### Changed

- **Breaking:** the `form` widget's fields are drawn, checked and offered suggestions by `<formdown-ui>`
  (`@formdown/ui`, now a dependency, with `@formdown/core` pinned to the same version). The spec does not change —
  `fields` (or `formdown`), `data`, `fieldStates`, `actions` and the events are as before — but what the fields are
  made of is formdown's:
  - The fields sit in `<formdown-ui>`'s shadow root. A page styles them as before through the parts the widget passes
    on (`uw-form::part(field|label|input|field-error|suggestion|decline|field-note|radio-group|checkbox-group|description)`);
    a `multiselect` is a `<select multiple>`, a `toggle` a switch checkbox.
  - Every rule a field declares is checked on submit — required, length, range, number, email, URL, phone, date and
    `pattern`, which now has to match the whole value. Each failing field shows why under it, is marked
    `aria-invalid`, and the first one takes focus. The sentences are the widget locale's (new keys `invalidNumber`,
    `invalidTel`, `invalidDate`, `dateMin`, `dateMax`).
  - Enter in a field moves to the next field; a form is submitted through its `submit` action. A form with no actions
    is no longer submitted by Enter.
  - A `submit` or action event carries the spec's `data` with the fields' values over it, a number or range field's
    value as a number; a `change` event's value is typed the same way.
  - A field's `message` is its own sentence for whichever rule its value breaks first — not only `required` — as
    `setCustomValidity` gives one sentence a control. In formdown text it is `error-message="…"`, and a form read from
    formdown keeps it as `message`.
  - A suggestion button of a field with options shows the option's label, says with `aria-pressed` whether it is the
    field's value now, and the buttons of a field are a group named for it.
  - A checkbox, radio or switch label is at least 24px tall (WCAG 2.2 target size); an option's label is the part
    `option-label`.
  - `u-widgets/components` draws date and datetime fields with `<u-date-picker>` as a formdown field type, so every
    `<formdown-ui>` on the page draws it, not only the form widget's. A datetime is still sent as
    `YYYY-MM-DDTHH:mm` in local time.
  - `<formdown-ui>` and the formdown core it reads with load when the first form is drawn, so a page that shows no
    form does not carry them (about 70 KB gzipped). An action pressed before they have loaded waits for them.
  - The package can be imported in Node again — `@formdown/ui` 0.24 no longer bundles a second copy of Lit's base
    class (an MCP server that reads specs in Node failed to start).

## [0.39.0] - 2026-10-21

MCP server 0.7.3 follows `^0.39.0`.

### Changed

- A chart with axes (bar, line, area, scatter, box, histogram, waterfall, gantt, heatmap) lays itself out to its canvas
  at every size, not only a small one: the axis labels and names are kept inside the canvas, with room above the plot
  only for a legend (now placed on top) or a reference line's label. ECharts' own margins — 60px above and below and
  a tenth of the width each side — drew the plot in about half of a chart a few hundred pixels tall. A spec that puts
  the legend at the foot through `options.echarts.legend.bottom` gets its room there instead; a spec's own
  `options.echarts.grid` still lays the chart out as before.

## [0.38.2] - 2026-10-21

MCP server 0.7.2 follows `^0.38.0` and takes this release as it is.

### Fixed

- A funnel stage far narrower than the widest (under 30 % of it) is named beside it, on the right with a leader line,
  instead of inside — the name ran past the stage's edges when a funnel narrowed sharply (visits 61,700 → orders
  2,184).
- A y reference line's label is drawn where no bar reaches it: above the line's right end as before, its left end when
  the data at the right end reaches the line, and past the plot's right end — with room made for it on a small
  chart — when the data reaches it at both ends. It was drawn over the last bar.

## [0.38.1] - 2026-10-21

MCP server 0.7.2 follows `^0.38.0` and takes this release as it is.

### Fixed

- A box the `echarts` passthrough places by one side now sits there: its `bottom` replaces a generated `top`, its
  `right` a generated `left` (and the other way round) — a pie legend given `bottom` was drawn across the pie, at the
  `top: 'middle'` a small chart's layout gives it. Both sides given, both are kept.
- A reference line's label no longer reads doubled on a dark board: it is drawn without the outline ECharts gives a label
  inside the plot, in the line's colour when the line has one and in the theme's secondary text colour otherwise.
- A metric with a sparkline in a host shorter than it would grow keeps inside the host: the sparkline gives up its
  room first, instead of the card running past its box onto what is below it.

## [0.38.0] - 2026-10-20

MCP server 0.7.2 follows `^0.38.0`.

### Added

- `metric` and `stat-group` draw `data.sparkline` — the recent values, oldest first — as a small line under the value, scaled to its own range, in the variant's colour.

### Changed

- Every chart lists `echarts` among its options (an object, described in the editor metadata) — `checkSpec` warned that the documented raw ECharts passthrough was not an option.
- `checkSpec` names a field a reference line or a series does not have, and one of the wrong kind — `lineStyle` on a reference line (it takes `style`), `axis: 'z'`. The chart dropped them without a sign.
- A reference line's `axis` may be left out: it means `'y'`, as the chart already drew it — and a line past the data now widens the value axis to reach it without `axis` too.

### Fixed

- `chart.area` lists `referenceLines` among its options — an area chart draws them as a line chart does, but `checkSpec` and `./tools` said it did not take them. The chart options table documents `referenceLines`.
- `chart.bar` with `horizontal`: a reference line's label is drawn at the line's top — it sat at the bottom, over the value axis labels, since the categories run top to bottom.

## [0.37.0] - 2026-10-20

MCP server 0.7.1 follows `^0.37.0`.

### Added

- `form`: a toggle has formdown syntax — `@notify: c[switch]` (formdown 0.22, a single checkbox shown as a switch).

### Changed

- Needs `@formdown/core` `^0.22.0`. Its parser no longer brings a YAML reader, so a bundle with the form is about
  30 KB (gzip) lighter. Front matter in formdown text is reported as unread (a warning); the form never took values
  from it.

## [0.36.0] - 2026-10-20

MCP server 0.7.0 follows `^0.36.0` — `help('form')` and `validate` know `fieldStates`.

### Added

- `form`: `fieldStates` — what the host suggests for each field, by field name: `{ suggestions?, note?, decline? }`,
  the shape `@formdown/ui`'s `<formdown-ui>` takes. The first suggestion shows in the empty field as its placeholder;
  each suggestion is a button under the field beside the note, and picking one puts it in the field
  (`suggestion-pick`, then `change`). `decline` adds a button that sends `suggestion-decline` and changes nothing. A
  new `fieldStates` keeps what the user typed. Parts `suggestions`, `suggestion`, `note`, `decline`.

### Fixed

- Date text with a short offset (`2026-10-09T19:00:00+09`, ISO 8601's `±hh`) reads as that moment; it read as no date.

### Changed

- **Breaking — `formdown` is read by `@formdown/core`, now a dependency (`^0.21.0`).** The built-in subset parser is
  gone, so a form's `formdown` text means what it means to formdown itself. Moving an existing form:
  - Attributes are separated by spaces, not commas: `R[min=0,max=100]` → `R[min=0 max=100]`.
  - `ms[]` (multiselect) → `s[multiple]`.
  - `@[cancel "Reset"]` → `@[reset "Reset"]` (still the `cancel` action); any other action is a named button —
    `@[delete "Delete" danger]` → `@delete: [button label="Delete" style="danger"]`.
  - `^[]` (toggle) has no formdown syntax yet; write that form as a `fields` array.
  - A field written without a label now shows formdown's label made from its name (`@first_name` → «First Name»).
- **Breaking — the `@iyulab/u-widgets/forms` entry is removed**, with `registerFormdownParser`, `getFormdownParser`
  and the `FormdownParser` type: there is one parser, so there is nothing to swap. Drop the
  `import '@iyulab/u-widgets/forms'` line. `parseFormdown(text)` takes no data argument and also returns
  `diagnostics`.
- Bundle size: an app's bundle now carries formdown's parser — about 43 KB gzip, most of it `yaml` (front matter). Only
  the parser is imported (`@formdown/core/parser`, not `FormManager`).
- `validate()` reports each formdown line the parser cannot read — a line that looks like a field but is not one, an
  unclosed `[` — as a warning with its line number. It reported nothing for such a line before, and the line was dropped
  without a word.
- The CDN bundle (`u-widgets.global.js`) carries `@formdown/core`, so a `formdown` form reads the same there.

## [0.35.3] - 2026-10-17

### Security

- `markdown`: a quote in a link URL can no longer close the `href` attribute and add an event handler attribute —
  `[x](https://a/" onmouseover="…)` rendered an `<a>` with an `onmouseover`. Markdown text is now escaped for attribute
  context too (`"` and `'`). Specs are often written by a language model; treat this as a fix to take.
- `chart.heatmap`: the tooltip escapes the row and column names — they went into ECharts' HTML tooltip as markup
  (`chart.gantt` already escaped its names). The cell value is written in the widget locale.

### Fixed

- `markdown`: emphasis marks inside a link URL or inline code stay literal — `[a](https://x/*y*)` put an `<em>` inside
  the `href`, and a link inside inline code became a link. Link text keeps its emphasis.
- Charts: a value axis with no `xFormat` / `yFormat` (or `valueAxisFormat`) writes its numbers in the widget locale, and
  so does the tooltip — a German page read `50,000` (fifty) on the axis where the table below wrote `50.000`. English
  pages look as before. Category and time axes are unchanged; a formatter from `options.echarts` still wins.

### Changed

- Development: `npm run check` runs lint, build (with typecheck), unit and browser tests in CI's order — one command to
  chain a push on (`npm run check && git push`), with no pipe between a step and its exit code.

## [0.35.2] - 2026-10-17

### Fixed

- `help()` / `./tools`: a mapping key's description names every widget that reads it — a Gantt's `color` (bars of a
  group share a colour) and `label`, and a histogram's `value`, were described as the scatter's and the pie's only, and
  read as not available to them.
- `chart.radar` lists its mapping keys as `axis` and `y`, the ones it reads — it listed `value`, which it ignores.
- `docs/widgets.md`: the mapping column for `chart.radar`, `chart.box` and `chart.treemap` matches what they read.

## [0.35.1] - 2026-10-16

### Changed

- `@formdown/core` 0.16 – 0.19 is accepted (optional peer `>=0.15.0 <0.20.0`, was `<0.17.0`) — an app on 0.17 or later no
  longer gets a peer conflict. 0.17 – 0.19 only add to the parser's public types; the forms entry behaves the same.

## [0.35.0] - 2026-10-16

MCP server 0.6.2 follows `^0.35.0` — its option lists gain `format` (gauge · progress · metric · stat-group) and `xAxisType` (line · area).

### Added

- `chart.line` · `chart.area` `options.xAxisType: 'value'` — each point at its numeric `x` on a value axis: a profile over
  uneven times or distances, which a category axis spaced evenly. Reference lines work as before.
- Format hints `number:N` and `percent:N` — a fixed number of decimals (0–20), in the widget's locale: `number:4` shows
  `0.9744` (`0,9744` on a German page). Table columns, metric and stat-group values take them; a table still sorts on the
  raw value.
- `gauge` · `progress` `options.format` — the shown value goes through the same format hints.

### Changed

- `options.echarts` passthrough merges `series`, `xAxis` and `yAxis` arrays element by element onto the generated ones
  (they replaced them whole). `series: [{ type: 'line' }]` on a scatter chart drew an empty chart — the generated data
  and the reference-line markLine were gone. A full series given there still sets its own `data`.
- `checkSpec`: an option of the widget written at the top level of a spec (`{ widget: "list", compact: true }`) is
  named as such — move it into `options` — instead of only as a key no widget reads.

### Fixed

- `gauge` · `progress` show their value in the widget's locale — a German page read `79.17` where every other widget
  wrote `79,17`. The value is the default `number` format; `aria-valuetext` and a progress label's `{value}` follow it.

- Docs: Theming said the `--u-widget-*` tokens could be set on any ancestor element — an inherited value never beats the
  defaults a widget declares on its own host, so such a setting did nothing. It now says to set them on the widget element
  (`u-widget { … }`, or its `style`), with the dark-mode example to match, and which tokens an accent colour runs through.

- MCP server 0.6.1: the tools' open-object inputs (`spec`, `data`) are written `additionalProperties: true` instead of the
  empty schema `{}` — a widely used open-model tool-call parser rewrote the values under the empty schema, so arrays
  reached the server as objects. A test keeps `{}` out of every tool input.

## [0.34.0] - 2026-10-16

### Added

- **`checkSpec(spec)`** in `./tools` — `validate` plus what the catalog knows, for a spec written by hand (an editor,
  an AI tool) before it is shown: a widget the library does not have is an error (`widget-unknown`, with a "did you
  mean" warning for a near spelling), and a top-level key no widget reads, an option the widget does not have and an
  option value of the wrong type are warnings naming what that place takes. Every example the catalog gives passes it
  with no warning.

### Changed

- `UWidgetLocaleStrings` has `specErrorWidgetUnknown` (English and `./locales/ko` carry it) — a host that registers
  a full locale adds it.
- `validate` moved from the core entry into a chunk shared with `./tools` (the core entry is 1.3 KB smaller, the
  shared chunk 1.8 KB).
- MCP server 0.6.0: `validate` uses `checkSpec` — a widget that does not exist is an error, and keys, options and
  option types the catalog does not know are warnings.

## [0.33.2] - 2026-10-15

### Fixed

- A **reference line**’s label on the value axis is drawn inside the plot, above the line’s right end. It sat outside
  the plot’s right edge, where the chart leaves little room, so a label longer than a few characters was cut off — on a
  short chart, down to its first letter.

## [0.33.1] - 2026-10-15

### Fixed

- A **horizontal** bar, line or scatter chart lists its categories top to bottom in the data's order — a ranking's
  first entry on top, where it was drawn last. The category axis of a vertical chart is unchanged.
- A **reference line** on the value axis that the data does not reach — a contract limit, a target ahead — is drawn:
  the axis now reaches past it to a round number, where the line used to fall outside the axis and not show at all.
- **`status`** keeps its rows together at the top of a host taller than its items, where the rows were spread over
  the extra height.

## [0.33.0] - 2026-10-15

### Added

- **`valueAxisZero`** for bar, line and area charts. `false` spans the value axis over the data instead of always
  reaching zero, so values that move far from zero — a control chart around its centre line, a temperature near 180 °C
  — are drawn as a trend rather than a flat line. Default `true` (unchanged). It follows the value axis of a horizontal
  chart, reaches both axes of a two-axis chart, and is listed in the `./tools` option metadata (`값 축을 0부터` in Korean).

### Fixed

- **`series[].lineStyle`** takes the line style keyword `referenceLines[].style` already uses — `'solid'`, `'dashed'`,
  `'dotted'` — besides an ECharts `lineStyle` object. Before, a keyword was spread into the series as if it were an
  object and the line stayed solid with no sign why; a value it cannot read is now ignored with a console warning.
  The option metadata, `docs/widgets.md` and the README name both forms.

### Changed

- Console diagnostics begin with `[@iyulab/u-widgets]`, so a message in a console shared by several packages says which one wrote it (several also say what to do next).
- The published declarations keep each element's own `HTMLElementTagNameMap` merge instead of one block written by hand
  in the build config, through the shared `@iyulab/components` declaration step. The types a consumer sees are the same
  (`u-widget`, `uw-chart` and `uw-math` keep their classes, composed-only elements stay `HTMLElement`), and a merge added
  in source can no longer be left out of the published types.

## [0.32.0] - 2026-10-14

### Fixed

- **Widgets draw with `--u-widget-font-family`.** The token had a default and a bridge (`themes/components.css` maps it
  to `--u-font-base`), but every widget set `font-family: system-ui, …` on its own host, so neither the bridge nor an
  override such as `u-widget { --u-widget-font-family: … }` changed the text. Both now do.

### Added

- `--u-widget-font-mono` — the monospace stack for code (`uw-code`) and inline code in markdown (`uw-content`), which
  used two different hard-coded stacks. The components bridge maps it to `--u-font-mono`.

### Removed

- `--u-widget-shadow-hover`. Nothing read it — widget cards are not interactive and do not lift on hover — so setting
  it had no effect.

## [0.31.1] - 2026-10-14

### Changed

- `u-widgets/forms` accepts `@formdown/core` 0.16 (optional peer range `>=0.15.0 <0.17.0`). An app that had installed
  0.16 could not install u-widgets next to it: the range stopped below 0.16. 0.16 adds an HTML-escaping option for
  rendered form bodies, which u-widgets does not use (it reads the fields and actions and draws its own controls), and
  fixes checkbox defaults given as a list.

## [0.31.0] - 2026-10-13

### Added

- **`time` format.** The time of day alone (`14:30`, in the locale's words when one is given) — for a chart axis
  of hours (`xFormat: { type: 'time' }`), where `datetime` repeats the date on every label, or a table column. It
  reads the same forms as `date` and `datetime`; a date with no time of day is shown as written.

### Fixed

- **A page's theme switch reaches charts already drawn.** The theme sync carried only `<html data-theme>` to widgets,
  and a chart redrew only when its widget's own theme changed — so a page that switched with `@iyulab/components`'
  `Theme` (`<html theme="dark">`), a `dark` class or the system colour scheme turned its cards dark while the charts
  kept the light grid and axis text they were drawn with (white lines on a dark card). The sync now also reads
  `<html theme>` (`data-theme` wins when both are set), and a chart re-reads the tokens it draws with when an attribute
  on `<html>` or `<body>` or the colour scheme changes, redrawing only when they moved.
- A searchable table does not filter on a syllable still being composed with an IME (Korean, Japanese, Chinese).
  Typing «서울» with a Korean IME emptied the table at «ㅅ» and showed «성남» at «성»; it now filters when the
  composition ends.
- The Korean hidden new-tab hint reads `, 새 탭에서 열림` instead of `(새 탭에서 열림)`. NVDA's Korean symbol table speaks
  parentheses at the default punctuation level, so a citation or content link that opens a new tab was announced
  with «여는 괄호 … 닫는 괄호»; a comma is only a pause there.
- **`chart.gantt` places a date alone at its local midnight.** A start or end like `2026-01-01` was read as UTC
  midnight, while the time axis puts its day ticks at local midnight — so a bar began nine hours into its day in
  Seoul and on the evening before west of UTC. Dates on the time axis now go through the same reader as the
  `date` and `datetime` formats: a date alone is local midnight, a date-time without an offset is local wall clock,
  one with an offset is that moment.

## [0.30.1] - 2026-10-10

### Fixed

- **`date` and `datetime` read dates as APIs write them.** Compact digits (`202501151430`, `20250115`,
  `20250115 1430`) and a space or dots between the parts (`2025-01-15 14:30`, `2025.01.15`) are formatted — on a
  chart axis (`xFormat: { type: 'datetime' }`), in a table column, in a metric — where they were shown as written.
  A date alone (`2025-01-15`) formatted in a locale stays on its own day west of UTC (it was read as UTC midnight,
  the day before there). Digits that are not a valid date are shown as written.

### Documentation

- `docs/widgets.md` lists the charts' `series` option — `label` names a series in the legend and tooltip where the
  field name would show (a source's code such as `PM`).

## [0.30.0] - 2026-10-09

### Added

- **`data` as an API returns it.** A widget that takes an array of records now also reads *columns* — one array per
  field, all of one length (`{ "time": [...], "temp": [...] }`), the usual shape of a time series — as one row per
  index; it was rejected with `"chart.line" expects "data" to be an array, got object`. A chart's or table's rows with
  nested fields (GeoJSON `properties`) are read by dotted path, `"mapping": { "y": "properties.mag" }`, and a table
  without `columns` shows them as `properties.mag` columns instead of `[object Object]`. `validate`, `infer` and
  `suggestMapping` read `data` the same way.
- **Validation errors as data.** `validate()` returns `issues` — `{ code, params, path }` for each error, in the order of
  `errors` — and `specErrorMessage(issue, strings)` gives its text in a locale. The "Invalid widget spec" card now lists
  its errors in the widget's locale (only its heading was translated); `@iyulab/u-widgets/locales/ko` includes them.
  `errors` keeps its English text.

### Fixed

- **A gauge's label is fitted once it can be measured.** A gauge first drawn while hidden (inside a closed tab or
  `display: none`) measured its label as 0 wide and left it uncut, so a long label ran past the dial once shown; one
  drawn before a web font loaded was cut for the fallback font. The label is now measured again when the gauge is
  shown and when the page's fonts are ready.
- **No warning for an entry point that is loading.** A host that imports `@iyulab/u-widgets/charts` (or `/math`)
  lazily, so it loads beside the app, rendered its first charts before the entry registered and got
  `"chart.line" needs import '@iyulab/u-widgets/charts'` in the console on every page load, although nothing was
  wrong. The warning now waits five seconds and is given only if the entry has still not registered. The "Widget
  module not loaded" card and the re-render once the entry arrives are unchanged.

## [0.29.0] - 2026-10-09

### Changed

- **Media scales down to fit a host height instead of scrolling.** When the host is given a `height` or `max-height`
  smaller than an `image`, `video` or `gauge`, the media now shrinks whole with its aspect ratio kept; before, it kept
  its natural size and the box around it scrolled, so a gauge in a 120px cell hid a third of its dial. Without a host
  height nothing changes.
- **`gauge` draws its value, unit and label inside the SVG**, so they scale with the dial (they were an HTML overlay of
  fixed size, which a smaller dial would have left spilling out). The `value`, `unit` and `subtitle` parts are now SVG
  `<text>`: colour them with `fill`, not `color`. A label wider than the dial's inner span ends in an ellipsis, as
  before.

### Fixed

- **Small charts keep a readable plot.** Below about 320×260px a chart switches to a compact layout — margins that
  still contain the axis labels, fewer value ticks, overlapping category labels dropped, a smaller legend (none on a
  canvas under 140px tall), the heatmap colour scale hidden, and pie labels moved off the outside of the pie. Before, a
  140px-tall line chart kept ECharts' default 65px top and 80px bottom margins and drew a plot about 0px high with its
  value labels on top of each other. Larger charts are unchanged, and `options.echarts` still overrides the layout.

### Added

- `toEChartsOption(spec, size)` takes the canvas size (`{ width, height }`) to lay the option out for it, and
  `chartLayoutKey(size)` tells a host whether a resize changes that layout.

## [0.28.1] - 2026-10-09

### Fixed

- **A theme a framework gives a widget is kept.** On a page that declares `<html data-theme>`, a `<u-widget>`
  rendered by React (`@lit/react`, which sets the `theme` property right after adding the element and before it
  reflects to the attribute) had its theme replaced by the page's: the theme sync saw no attribute yet and wrote
  the declared one. The sync now reads the widget's property too, so `theme="dark"` given that way stays dark.

### Changed

- The build strips style comments with the shared transform from `@iyulab/components`
  (`plugins/vite-plugin-strip-css-comments`) instead of its own copy. The published output is unchanged.

## [0.28.0] - 2026-10-09

### Added

- **Korean ships with the package.** `import '@iyulab/u-widgets/locales/ko'` registers Korean for the text widgets
  write themselves (table pagination and search, form validation, region names, the code block's copy button, the
  fallback card); the module also exports the table as `ko`. The table is typed as complete, so a string added later
  cannot stay English unnoticed. Docs gain a Locale section.
- **Short, localizable names for editors.** `OptionInfo.label` and `DataFieldInfo.label` name each option and data
  field for a form label ("Minimum", where the description reads "Minimum range value"), and `WidgetInfo.label` names
  each widget ("Bar chart"). `getWidgetOptions(widget, locale)`, the new `getWidgetDataFields(widget, locale)` and
  `getWidgetLabel(widget, locale)` give them in a language — resolved as a widget's locale is (`locale`, else
  `setDefaultLocale()`, else `<html lang>`). Korean ships as `@iyulab/u-widgets/tools/locales/ko`; another language
  registers its names with `registerToolLabels(lang, labels)`, anything left out staying English. A key that means
  something narrower in one widget has its own name there (`rating` `max` is "Icons").

### Changed

- `DataFieldInfo` has a required `label`. Code that builds `DataFieldInfo` values itself supplies one.

## [0.27.0] - 2026-10-08

### Added

- **Option value types for editors.** `OPTION_TYPES` gives every option in `OPTION_DOCS` a value type (in the notation
  of `DataFieldInfo.type`), with `enum` for a fixed set of choices and `default` where the widget's code fixes one;
  `getWidgetOptions(widget)` returns the options a widget reads with their description, type, choices and default,
  adjusted per widget (gauge `min`/`max` default to 0/100, `kv` layouts, `rating` `max` is the number of icons). A
  property panel can build its controls from these instead of keeping its own table. A test checks every option
  the library's own examples set against the widget's list and type.
- `DataFieldInfo.enum` — the values of a data field typed as a union of string literals (`status` `level`,
  `metric` `trend`, …).

### Changed

- **`help(widget).options`** (`OptionInfo[]`: key, description, type, choices, default) replaces `optionDocs`
  (key → description).
- Releases are published from the commit CI has verified — only after lint, types, build and tests pass on it — and
  carry npm provenance (`npm view @iyulab/u-widgets dist.attestations`), as does the MCP server.

### Fixed

- **A `status` item without a `label` is drawn** — as a badge showing its value and level ("● Running"), with no
  label and no colon. It used to be dropped silently, so `{ data: { value, level } }` drew nothing at all. An item
  still needs a `value`; `validate()` now warns about one that has none. The widget table in the docs names the
  fields `status` actually reads (`value`, `label?`, `level`), and `WIDGET_DATA_FIELDS` no longer marks `label`
  required.
- `WIDGET_OPTIONS` lists what the widgets read: `compose` no longer lists `layout` and `columns` (they are top-level
  spec fields of compose, not options), and `divider` lists `label` and `spacing`, which it reads.
- **A page that declares no theme gets auto mode.** The global theme sync read a missing `<html data-theme>` as
  "light" and wrote `theme="light"` on every `<u-widget>` — the attribute the dark tokens' selector excludes — so a
  visitor whose system was dark saw light widgets on a dark page (secondary text at 3.26:1). It now propagates only a
  declared `data-theme="dark" | "light"`, writes nothing otherwise, and takes back what it wrote when the
  declaration goes away.
- **A `theme` the page sets on a widget is kept.** The sync no longer overwrites (or removes) a `theme` attribute it
  did not write itself.

## [0.26.3] - 2026-10-08

### Fixed

- **`hidden` hides a widget.** Every widget element sets its own host `display`, which outranked the browser's
  `[hidden]` rule — a widget given `hidden` (by the page, or by a container that switches between views) kept drawing.
  The shared theme sheet now carries `:host([hidden]) { display: none !important }`.

## [0.26.2] - 2026-10-08

### Fixed

- `uw-citation` and `uw-content` keep their visually hidden "opens in a new tab" hint inside the element — the
  absolutely positioned hint escaped an unpositioned scroll container and could stretch the document.

## [0.26.1] - 2026-10-07

### Fixed

- **The "Unknown widget" fallback title goes through the locale table** (new key `unknownWidget`) — the last chrome
  string that was English in every locale.

## [0.26.0] - 2026-10-07

### Added

- **Switching the locale at runtime reaches widgets on screen.** `setDefaultLocale()` (to another value) and
  `registerLocale()` now notify, and every connected `<u-widget>` re-renders; one detached during the switch catches up
  when attached again. `onLocaleChange(listener)` (returns the unsubscribe function) and `getLocaleRevision()` for your
  own code.
- **`@iyulab/u-widgets/components` follows the `@iyulab/components` locale** — u-widgets' default locale becomes
  `Locale.get()` and moves with every `Locale.set()`, so one call switches the app. A widget's own `locale` still wins.
  The optional peer is now `@iyulab/components` `>=2.8.0`.

### Fixed

- **A re-render of `<u-widget>` no longer wipes a form's input.** `u-widget` builds a new spec object on every render
  and `uw-form` reset its data and errors on any new spec, so a theme switch threw away what the user had typed. Only
  new `data` or `fields` from the caller starts a new form now; an error on screen is rewritten when the locale changes.
- **Chrome strings that bypassed the locale table now go through it** — the accessible names of the actions, citations,
  gallery, key-value, rating, status and steps regions (when the spec has no title), the code block's language fallback
  and Copy/Copied! button, and the fallback and error cards. They were English in every locale. New
  `UWidgetLocaleStrings` keys: `actions`, `citations`, `gallery`, `keyValuePairs`, `status`, `steps`, `ratingOutOf`,
  `code`, `copy`, `copied`, `moduleNotLoaded`, `addImportHint`, `didYouMean`, `invalidSpec`.

## [0.25.3] - 2026-10-06

### Documentation

- The React example that sets `spec` through a ref typed the ref as `null`, so `ref.current.spec` did not type-check. It now types the ref as the `<u-widget>` element (`HTMLElementTagNameMap['u-widget']`) and the prop as `UWidgetSpec`.

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/), and this project adheres to [Semantic Versioning](https://semver.org/).

## [0.25.2] - 2026-10-06

### Fixed

- **The `u-widget-event` typing now reaches the published types.** 0.25.1 declared it in source, but
  the build replaces every global declaration in the bundled `.d.ts` with its own block, which did not
  carry the event map — so consumers still saw a plain `Event`. The block now includes it, and a build
  test checks that every global key declared in source is present in the published `.d.ts`.

## [0.25.1] - 2026-10-06

### Fixed

- **`u-widget-event` is typed for TypeScript listeners.** The event is now declared on the global event
  map as `CustomEvent<UWidgetEvent>`, so `el.addEventListener('u-widget-event', (e) => e.detail.type)`
  — on the element, `document` or any ancestor — type-checks without a cast. Before, `e` was a plain
  `Event` and reading `e.detail` failed under `strict`.

### Documentation

- **Quick Start** — a first page (a metric and a bar chart) that builds, type-checks and renders as
  written. The installation example no longer shows a Lit property binding inside plain HTML (it
  rendered nothing when copied); it says `spec` is a property and how to set it. The Next.js guide
  drops its casts.

## [0.25.0] - 2026-10-06

### Added

- **Field options can submit a value other than the text they show.** `options` on a select,
  multiselect, radio or checkbox field takes `{ "value": "hw", "label": "Hardware" }` alongside plain
  strings (a string is still a value shown as itself). Formdown writes the same option as
  `@kind{hw=Hardware,sw=Software}: s[]` — the built-in parser now reads that grammar exactly as
  `@formdown/core` does, `\,` and `\=` included. New type: `UWidgetFieldOption`.
- **`u-widgets/components` — date fields with `<u-date-picker>`.** An app that uses
  `@iyulab/components` imports this entry and `uw-form` draws `date` and `datetime` fields with its
  date picker (typed entry, calendar, the app's locale) instead of the browser's native inputs.
  Submitted values keep the native shape — `YYYY-MM-DD`, and `YYYY-MM-DDTHH:mm` in local time — so
  opting in changes how the field looks, not what the form sends. Without the import nothing
  changes and u-widgets still runs without `@iyulab/components`.

### Changed

- **`u-widgets/forms` requires `@formdown/core` 0.15** (optional peer `>=0.15.0 <0.16.0`, was
  `>=0.4.0 <0.11.0`). 0.15 reports options as `{ value, label? }`; they reach the form as above, so a
  `value=Label` option no longer shows as `hw=Hardware`.
- **The optional `@iyulab/components` peer starts at 1.58** (was 1.41) — the first release whose
  `u-date-picker` takes a typed date and time with the chosen time's UTC offset. The theme bridge
  (`themes/components.css`) works with it unchanged.

### Fixed

- **A pre-filled select shows its value on first render.** The select got its value before its
  options existed, so a form with `data` for a select field showed `--` and submitted nothing for it
  until changed.

## [0.24.1] - 2026-10-05

### Changed

- **The optional `katex` peer accepts 0.19** (`>=0.17.0 <0.20.0`, was `<0.19.0`). `uw-math` renders
  MathML only, which the 0.19 change (characters without metrics reported through `strict`) does not
  touch.

## [0.24.0] - 2026-10-03

### Added

- **Motion tokens `--u-widget-duration-fast` / `-normal` / `-slow`, and reduced motion is honoured.**
  Every widget transition (hover lift, focus ring, rating icons, gauge fill, form controls) now reads
  these tokens instead of fixed durations, and they drop to `0ms` under
  `prefers-reduced-motion: reduce` — standalone, with the `themes/components.css` bridge alone, and with
  the `@iyulab/components` sheet (the bridge links them to its `--u-duration-*` axis). Durations stay
  what they were (150 / 200 / 300 ms) unless the bridge links them to the house scale.

## [0.23.0] - 2026-09-30

### Added

- **`video` takes subtitle / caption tracks** — `data.tracks: [{ src, srclang?, label?, kind?, default? }]`
  (WebVTT; `kind` defaults to `subtitles`). The `<video>` is inside the widget's shadow tree, so the spec
  is the only place a `<track>` can come from. Track URLs go through the same filter as `src`.

### Fixed

- **Links that open a new tab now say so to screen readers.** Citation cards (`citation`) and links
  in `markdown` open in a new tab; their accessible name now ends with "(opens in a new tab)",
  visually hidden. The text is the new `opensInNewTab` locale string — register a translation with
  `registerLocale(lang, { opensInNewTab })`; it is inserted as text, never as HTML.

### Documentation

- README: the Accessibility section links the KWCAG 2.2 table in `@iyulab/components`.

## [0.22.1] - 2026-09-30

### Fixed

- **`u-widgets/forms`: the submit and reset buttons of a formdown form are recognized again.**
  `@formdown/core` names a shorthand button `@[submit "Save"]` `submit_<random>` and puts its kind in
  `attributes.type`; the adapter compared the name, so with `@formdown/core` installed the Save button
  was not styled as primary, and the reset button became an action called `reset_…` instead of
  `cancel`. The kind is now read from `attributes.type` (the name is still used for named buttons).

### Changed

- Peer range of `@formdown/core` is `>=0.4.0 <0.11.0` (was `^0.4.0`, which excluded every release
  after 0.4). The part of `@formdown/core` this package uses behaves the same from 0.4.0 to 0.10.0, and
  the tests now run against the real package.
- Peer range of `@lit/react` is `^1.0.8` (was `^1.0.0 || ^2.0.0` — there is no 2.x to test against).

## [0.22.0] - 2026-09-28

### Added

- **`themes/components.css` bridges the chart palette.** Charts drew the widgets' own palette
  even with the components theme loaded, because the components tokens had no chart axis. With
  `@iyulab/components` 1.47 or later, series colours now follow its `--u-chart-color-1…8`, slot
  for slot and in order; with an older version the widgets' palette is kept.

### Fixed

- **A theme applied to `<u-widget>` now reaches the widget it renders.** `<u-widget spec>` draws
  its `uw-*` inside its own shadow root, and each of those declared the default tokens on its own
  `:host` again. A value inherited from the outer element can never beat that declaration, so a
  theme sheet (`themes/components.css`, `themes/shadcn.css`) or a brand rule on `u-widget` stopped
  at the shadow boundary: the outer element had the right colours and the chart, metric or table
  inside it drew the defaults — primary colour, text, secondary text, font family and radius all
  reverted. The inner element is now marked `nested` and declares no defaults, so it inherits what
  the outer element resolved. A `uw-*` used on its own still carries the defaults.

## [0.21.0] - 2026-09-16

### Fixed

- **`themes/shadcn.css` never applied.** It set the widget tokens on `:root`, and a custom
  property set on `:root` reaches a widget as an *inherited* value — which can never beat a
  declaration on the element itself, and the token sheet writes exactly that
  (`:host { --u-widget-*: … }`). Importing the theme therefore changed nothing, silently: no
  error, no warning, just the defaults. The selector is now the element list, wrapped in
  `:where()` so an application's own rules still win. The dark block is scoped the same way.

  Nothing could see this. The unit suite runs on happy-dom, which does not resolve the
  cascade at all, so a sheet that loses and a sheet that wins look identical to it.

### Added

- **`themes/components.css`** — an optional sheet that binds the widget tokens to
  `@iyulab/components`' token axis, so a page using both stops rendering two palettes, two
  type families and two radii. Measured before this release: five axes disagreed on a single
  screen (primary color, body text, secondary text, font family, corner radius).

  It is a **bridge, not a copy**. Every declaration is
  `var(<the components token>, <this package's default>)`, which means the widgets follow that
  sheet as it changes rather than freezing a snapshot of it — and when the sheet is absent, the
  fallback keeps the standalone defaults exactly as they were. That fallback is load-bearing,
  not defensive: omitting it would make the token guaranteed-invalid rather than falling back to
  `:host`, because the outer declaration has already won.

  Dark mode needs no separate block here, which is the point of a bridge: the referenced tokens
  are themselves redefined for dark by the sheet being followed.

  Left unmapped on purpose: the **chart palette** (eight colors whose ordering and mutual
  distinctness are a design in themselves — approximating them from four role colors would
  collide adjacent series) and the **font sizes** (the other axis is a four-tier scale carrying
  size, weight, leading and tracking per tier, while this package has a single size per role, so
  pairing them would mean choosing tiers on the consumer's behalf). The font *family* has no such
  choice, so it is mapped.

- **A browser (chromium) test project**, because the half of this package's theming contract that
  is *cascade* cannot be judged by happy-dom — which is why the `shadcn.css` defect above lived
  for as long as it did. 23 cases pin the three layers (`:host` default → theme sheet → the
  application's own rule), the `var()` fallback, and — as a negative control — the fact that a
  `:root` override loses.

### Changed

- The build's theme copy step now copies everything in the theme source directory instead of one
  hard-coded filename, so adding a sheet no longer requires remembering to add it here too.

## [0.20.0] - 2026-09-15

### Added

- **`chart.gantt` — interval (Gantt) charts.** Rows × `[start, end]` segments on a value axis
  (numbers) or a time axis (date-like strings or timestamps), for schedules, shift plans and
  project timelines. Map `y` (row), `start`, `end`, and optionally `label` (written inside a
  segment when it fits) and `color` (one series and legend entry per value); the mapping is
  inferred when omitted. Rows stay top to bottom in the order they first appear, and
  `options.categories` fixes that order and keeps rows that have no intervals. Adjacent segments on
  a row are separated by a gap, a zero-length interval is still drawn, and `referenceLines` on `x`
  mark a value or a date. `suggestMapping()` proposes it for data whose fields are named as an
  interval (`start`/`end`, `from`/`to`, …). The catalog, JSON schema and MCP `help` describe it.
- **Chart `select` events carry `_index` where `dataIndex` cannot identify the row** — the same key
  `table` and `list` already use for the row's index in `spec.data`. `dataIndex` is the mark's index
  within its series, so on `chart.gantt` (series per `color`, skipped rows) and `chart.scatter` with
  a `color` mapping (series per group) it did not say which row was clicked. `dataIndex` is
  unchanged. In the generated ECharts option, grouped scatter points are `{ value, rowIndex }`
  objects instead of bare arrays.
- **Every `u-widget-event` payload is documented** (Widget Reference → Events): which widget emits
  each `type`, and what `action` and `data` carry.
- **JSON schema: `mapping.total`, `mapping.start`, `mapping.end`.** `total` (waterfall) was
  accepted by the renderer and `validate()` but rejected by the schema's closed mapping object.

### Fixed

- **A table's `select` reported the row's position on screen as `_index` after search or sort.**
  Paging was accounted for, but a searched or sorted table reported the index into the filtered,
  sorted rows, so `spec.data[_index]` was a different row. `_index` is now the row's index in
  `spec.data` in every state.
- **`xFormat: { type: 'date' | 'datetime' }` on a time axis printed raw millisecond counts.** A time
  axis labels its ticks with timestamps, which the date formats passed through unchanged; they are
  now read as local wall-clock time, and overlapping labels are hidden.

## [0.19.0] - 2026-09-15

### Added

- **`widgetEntry(type)`** returns the entry point a widget type needs beyond the core import
  (`chart.*` → `@iyulab/u-widgets/charts`, `math` → `@iyulab/u-widgets/math`), or `undefined`, so a
  build step can check that every rendered widget type has its entry imported.

### Fixed

- **A known `chart.*` or `math` widget whose entry was not imported rendered as a silent JSON dump.**
  The fallback card used the spec's title as its label, so it read like a rendered chart, and nothing
  was logged. It now reads "Widget module not loaded: chart.waterfall", names the import to add, and
  warns once per widget type. When the entry is imported later (a dynamic `import()`), the widget
  re-renders on its own. Unknown types such as `chart.barr` keep the "Unknown widget" card and its
  suggestion.
- **"Did you mean" could not suggest `chart.histogram` or `math`** — the typo list had drifted from
  the widget catalog. It now matches the catalog, and a test keeps it that way.
- **Citation links could not be reached from the keyboard.** A linked citation was a clickable
  `div`: it took no focus, could not be opened with Enter, and was not announced as a link. It is now
  a real anchor (`target="_blank"`, `rel="noopener noreferrer"`) with a visible focus ring, still
  reporting the `navigate` action. Items whose URL is unsafe render as plain cards, as before.
- **The interactive `rating` could not be used from the keyboard, and its icons were below 24px.**
  The icons are now one tab stop (on the current value): arrow keys, Home and End move a preview,
  Enter or Space submits. Exactly one icon is `aria-checked` — the committed value — where previously
  every filled icon was. Each interactive icon is at least 24×24 CSS px (WCAG 2.2 SC 2.5.8); the
  glyph size is unchanged, so the icons sit slightly further apart. Display-only ratings are not
  affected.

## [0.18.3] - 2026-09-12

### Fixed

- **Compact table cells could fall under the 24px pointer-target minimum on Linux.** In the
  narrow (`≤ 30rem`) layout the header cells and rows used `line-height: normal`, which follows
  the font's metrics: 24px with Windows fonts, 22px with the default Linux fonts. Both now carry an
  explicit `line-height: 1.5`, so the WCAG 2.2 SC 2.5.8 floor holds on every platform (the e2e
  gate caught it the first time it ran on Linux CI).

## [0.18.2] - 2026-09-12

### Fixed

- **A height given to `<u-widget>` never reached the widget inside it.** The router element laid its
  delegated widget out as a block, so the widget kept its own height while the host box shrank to the
  height that was asked for — and because no widget clips, the content painted *outside* that box and
  over whatever followed it. Measured: every `chart.*` overhung a 200px host by 100px (the chart was
  pinned to its 300px default), a 40-row `table` by 1234px, and a 120-line `code` block by 2203px.
  Constraints now travel from the host through the card wrapper into the widget, where the chart
  canvas, the table's row area and the code body take the remaining space. Unconstrained hosts render
  exactly as before — the defaults are defaults, not caps. `--u-widget-chart-height` keeps its value
  and now means "height when the host is free to grow".

- **The same break existed in every other widget, and they are fixed too.** A host constraint now
  reaches each widget's own scroll area: the item area of `list`, `citation`, `steps` and `status`, the
  prose box of `markdown` and `callout`, the thumbnail grid of `gallery`, the field area of `form`, the
  layout area of `compose` (its title stays put), the cell area of `stat-group` — where the horizontal
  clip that hides the leading divider is deliberately kept — and the box around `image`, `video` and
  `gauge`. Media is never squashed to fit, since that would change its aspect ratio; the box scrolls
  instead. Measured overhang before the fix, against a 200px host: 4254px for `citation`, 2501px for
  `markdown`, 2119px for `list`, 1929px for `steps`, 1422px for `gallery`, 858px for `video`, 717px for
  `callout`, 343px for `stat-group`, 234px for `status`, 324px for `form`, 204px for `image`. `compose`
  and `gauge` needed a tighter constraint to show it at all — 72px and 36px against a 120px host —
  which is why a widget that fits its constraint is recorded as untested rather than passing.

### Documentation

- **`## Sizing`** in `docs/widgets.md` (and a short form in the README) states which element owns a
  widget's height, what a host `height`/`max-height` reaches, and what each widget does when nothing
  constrains it.
- **`## Code Options`** documents `lineNumbers`, `wrap`, `maxHeight` and `highlight`, which the `code`
  widget has always read but which appeared in no document.

### Build

- **Comments inside `css` templates no longer ship in the bundles.** A tagged template is a string
  to the minifier, so every design note written inside one was delivered to consumers — the
  `charts` entry alone carried 574 gzip bytes of them and crossed its size budget. The build now
  strips block comments from `css` templates in shipped source; nothing else in the output changes.

## [0.18.1] - 2026-09-10

### Fixed

- **Two pointer targets were below the 24×24 CSS px minimum** (WCAG 2.2 SC 2.5.8). The form's
  checkbox and radio rows measured 343×19 — the pointer target is the wrapping label, not the
  13×13 native input, so the fix is a minimum row height and the check glyph is untouched. The
  copy button grew from 21px to the floor; its width is unchanged.

### Changed

- **The optional `katex` peer range widens to `>=0.17 <0.19`** (was `^0.17.0`). An optional peer
  is a statement that the consumer picks the version, and narrowing to a single minor works
  against that. The range stops below 0.19 because that break is a CSS class prefix: the
  stylesheet is loaded by the consuming app, so pulling only the JavaScript forward would break
  rendering silently whenever the two disagree.

- **The lockfile is no longer committed.** It had exactly one consumer — the demo deploy's
  `npm ci` — and that is where it broke: once the lock drifted from the manifest, `npm ci`
  failed outright while CI stayed green, because CI installs with `npm install`. The deploy now
  installs the same way every other path here does. This is internal to the repository and does
  not affect consumers of the published package.

## [0.18.0] - 2026-09-08

### Changed

- **`katex` is now declared as `^0.17.0` (was `^0.16.0`) in `peerDependencies`.** The old
  range did not include the version this package is actually built and tested against:
  `devDependencies` has specified `^0.17.0`, and semver treats a `0.x` minor as a major, so
  `^0.16.0` excludes `0.17.0`. A consumer that satisfied the declared range therefore ran
  `uw-math` against a version this package had never exercised. The range also failed to
  overlap `@iyulab/chat-components`, which depends on `katex ^0.17.0` — an application using
  both could not resolve a single shared install. `katex` remains an optional peer
  dependency; nothing changes for consumers who do not use the `math` widget.

## [0.17.1] - 2026-08-30

### Fixed

- **`chart.histogram`'s `referenceLines` landed on the wrong position, or overlapped
  regardless of their actual value.** The histogram's X axis is a category axis
  (each category is a bin-range label), but a reference line's raw domain value was
  passed straight through as the axis coordinate — on a category axis, ECharts reads
  a numeric coordinate as a bin **index**, not a data value, so lines landed at
  effectively arbitrary positions and any line whose value exceeded the bin count
  clamped onto the same trailing index. Reference line values are now converted to
  their fractional bin-index position, and the bin domain is extended to cover any
  reference line outside the data's own range so it still appears on the axis. Also
  widened bin-label decimal precision for narrow bins, which previously rounded to a
  fixed one decimal place and could render identical start/end labels (e.g. "9.7–9.7").

## [0.17.0] - 2026-08-30

### Added

- `getPrimaryDataField(widgetType)` — names the single data field that holds a widget's
  headline/live value, for widget types where that's unambiguous (`metric`/`gauge`/`progress`/
  `status`/`stat-group`, all `→ "value"`). `required: true` on a widget's data fields can't
  answer this alone — `status`/`stat-group` each have more than one required field, and the
  non-value ones (e.g. `status.label`) are typically static captions rather than a bound live
  value. Returns `undefined` for widget types with free-form user-defined mapping (`chart.*`,
  `table`, `list`, ...), which have no single fixed headline field.

## [0.16.2] - 2026-08-25

### Added

- Agent-skill reference docs (`skills/iyulab-u-widgets/`) — the `<u-widget spec="...">` usage
  pattern, the full widget catalog (`widget` value → element → description), events, and the
  complete `--u-widget-*` CSS Custom Properties token sheet.

## [0.16.1] - 2026-08-12

### Fixed

- **Published `.d.ts` declarations were broken for 16 of the 17 registered custom elements,
  across all 6 build entries.** The dts bundler strips `declare global` blocks (which hold each
  element's `HTMLElementTagNameMap` entry) and a build-time patch step was meant to restore
  them, but its guard only recognized the one element it had originally been written for and
  silently skipped the rest, leaving orphaned/broken global declarations behind. The patch now
  detects and restores every stripped block (brace-depth aware, not a single string match),
  covers all 17 elements, and runs against every build entry. `uw-chart` and `uw-math` are now
  typed with their real exported classes instead of a generic `HTMLElement`.

## [0.16.0] - 2026-08-11

### Added

- **A rem-based typography scale**: `--u-widget-font-size-label` (0.8125rem), `-caption`
  (0.75rem), `-overline` (0.6875rem), alongside the existing `--u-widget-font-size` (body,
  0.875rem). Every element previously hardcoded one of these four values directly in dozens of
  places; they now reference the shared tokens, so a host page can retune the whole scale (or
  a single tier) by setting one custom property instead of overriding each element's internal
  selectors. Values are unchanged — this is purely additive, no visual difference at defaults.
  The scale stays local to this package (not a reference to any other package's tokens), so
  `u-widgets` remains installable and themeable without any other design-system package
  present.

### Fixed

- **`@iyulab/components` is no longer a required peer dependency.** It was declared in 0.15.0
  but nothing in this package's source actually imports it or references its tokens — this
  package has always styled itself through its own local `--u-widget-*` custom properties.
  Installing `u-widgets` no longer requires installing (or satisfying a version range for) a
  package it does not use.

## [0.15.0] - 2026-08-05

### Changed

- ⚠**`@iyulab/components` is now a required peer dependency (`>=1.24.0`).** The token
  sheet is a runtime premise rather than a nicety — the styles reference it in 58 places,
  and installing without it lets the fallback literals quietly stand in for the theme.

  Consumers pinned to `@iyulab/components@1.23.x` will see an `ERESOLVE` on install.

### Fixed

- **`sideEffects` no longer misses part of the emitted entry points.** The declaration
  named four output files, but with multiple entries the bundler splits shared code —
  custom-element registrations included — into hash-named chunks that were not listed. A
  consumer's bundler could drop them and the widgets would never register, with no build
  error. It now covers `./dist/*.js`.

- **The `./themes/shadcn.css` subpath points back at the built output.** It had been
  rewritten to a source path, which does not exist in the published package.

## [0.14.1] - 2026-08-03

### Fixed

- **포커스 링·강조 배경이 브랜드 색을 따라가지 않던 문제** — 세 곳이 인디고 값을
  `rgba(79, 70, 229, …)` 리터럴로 굽고 있었다. `--u-widget-primary` 는 **테마마다 다른
  값**(라이트 `#4f46e5` / 다크 `#818cf8`)인데 리터럴은 그것을 모르므로, 다크에서
  테두리와 포커스 링이 서로 다른 인디고가 됐다. 소비자가 브랜드를 덮어도 따라오지 않았다.
  `color-mix()` 로 토큰에서 파생하도록 고쳤다(무효 오류 배경도 `--u-widget-negative` 기준).

## [0.14.0] - 2026-08-02

### Fixed

- ★**채움 버튼의 글자가 다크 테마에서 읽히지 않던 문제.** `[data-style="primary"]` ·
  `[data-style="danger"]` · 완료된 단계(`uw-steps`)가 `color: white` 를 유채색 면 위에
  칠하는데, 다크 팔레트는 그 색들을 **밝게** 만든다(다크 페이지에서 *글자*로 읽히게 하려고):

  ```
  흰 글자 대비 —  primary #818cf8  2.98 ✗   ·  negative #f87171  2.77 ✗
                 positive #4ade80  1.74 ✗            (AA 기준 4.5)
  ```

  한 토큰이 **면**과 **글자**를 겸할 수 없어서 생긴 결함이다. 전경을 토큰으로 분리하고
  테마에 따라 뒤집는다 — 아래 Added 참조. 라이트는 종전대로 흰색이다(6.29 / 4.83 / 5.02).

- **`--u-widget-positive` 가 라이트에서 AA 미달.** `#16a34a` 는 흰 바탕 대비 **3.30** 인데
  이 토큰은 틴트만이 아니라 **글자**로도 쓰인다(`uw-metric` 값, `uw-code` diff 표시).
  `#15803d`(**5.02**)로 한 단 내렸다.

- **`--u-widget-text-secondary` 가 표면 위에서 AA 미달.** `#64748b` 는 `--u-widget-bg`
  위에서는 4.76 으로 통과하지만 `--u-widget-surface`(`#f1f5f9`) 위에서는 **4.34** 였고,
  보조 텍스트는 표면 위에 놓이는 경우가 그만큼 많다. `#5b6777`(**5.25** / 바탕 5.75).

### Added

- **`--u-widget-on-primary` · `--u-widget-on-negative` · `--u-widget-on-positive`** —
  채움 면 위의 전경색. 라이트 `#ffffff` / 다크 `#1e1e2e`.
  브랜드를 바꿀 때 `--u-widget-primary` 와 **함께** 조정하면 된다. 종전에는 전경이
  리터럴이라 조정할 방법이 없었다.

### Known issues

- `--u-widget-border` 가 바탕 대비 **1.23**(라이트) · **1.59**(다크)로 WCAG 1.4.11(3.0)에
  미달한다. 무엇이 "UI 컴포넌트 경계"인지의 판단이 선행돼야 한다.

## [0.13.0] - 2026-07-16

### Added
- `chart.waterfall`: **행 단위 총계(total) 막대** 지원 — `mapping.total`(필드명)로 지정한 행은 절대 총계 막대로 `base=0`에서 그려지고 누적(running total)을 자기 값으로 리셋한다(선행 총계=개시 잔액, 후행 총계=마감 잔액). 지금까지 모든 행이 예외 없이 델타(증감)로 누적되어, 표준 waterfall 관례(첫·마지막 행은 절대 총계)를 따라 데이터를 넘기면 **마지막 총계 행이 `2×total` 높이로 그려지던** 결함(프로덕션 실재현 — 같은 지표가 게이지에서는 81.2%, waterfall 에서는 ~162 로 어긋남)을 해소. 총계 행 미지정 시 3-시리즈 출력이 byte-identical하게 유지되어 파괴적 변경이 없다. 총계 막대는 중립색(slate)으로 증감 막대와 시각 구분. schema mapping 검증 allowlist에도 `total` 반영. 실사용에서 관측.

### Fixed
- `echarts-adapter`: 축 config를 `options` 최상위(`options.xAxis`/`yAxis`)에 두면 조용히 무시되던 문제에 **dev 경고**를 추가 — `options.echarts.xAxis`(생성된 축 위에 재귀 deep-merge)로 유도한다. 축 라벨 제어(`axisLabel.interval`/`rotate` 등 긴 라벨 자동 소실 방지)는 `options.echarts` passthrough로 **이미 지원**되고 있었으나(문서·회귀 테스트로 명시), 최상위 경로로 넘기던 기존 소비자(`energy/transformer-loss` 등)의 값이 버려지고 있었다. `docs/widgets.md`에 waterfall total 매핑 + 축 라벨 제어 레시피 문서화, adapter의 "one level" 주석을 실제 재귀 deep-merge로 정정.

### Build
- `@microsoft/api-extractor`를 명시적 devDependency로 추가 — `vite-plugin-dts` v5에서 `bundleTypes`(선언 파일 번들)는 `@microsoft/api-extractor`를 optional peerDependency로 요구한다. 표준 `npm ci`(단독 저장소)에서 자동 설치되지 않아 번들이 조용히 per-file로 폴백(그리고 `afterBuild` 훅이 stale toolchain 조합에서 `dist/u-widgets.d.ts` 미생성으로 실패)하던 릴리스 정합 문제를 해소. 이제 v4 시절과 동일한 번들된 엔트리별 단일 `.d.ts`(`u-widgets.d.ts` 등)를 출력한다.

## [0.12.1] - 2026-07-13

### Fixed
- `chart.treemap`: **계층 데이터에서 부모 노드에 `value`를 생략하면 트리맵 전체가 빈 화면으로 렌더**되던 무음 결함 수정. `toTreeNode`가 `value: Number(item.value ?? 0)`으로 부모에 명시적 0을 주입해 ECharts가 children 합산 대신 면적 0으로 그렸다. value가 있을 때만 전달하고 합산은 ECharts에 맡긴다(leaf는 기존대로 0 기본값). e2e 렌더 커버리지 확장 중 데모 스크린샷 육안 검증에서 발견 — 캔버스 존재 검사로는 못 잡는 결함이라 픽셀 비율 e2e 가드 추가. 회귀 가드: 유닛(RED→GREEN) + e2e 픽셀 검사.
- `uw-metric`(stat-group): **항목 수가 많고 값이 긴 경우(예: 7항목 × 12자리 천단위 값) 값 텍스트가 이웃 셀 위로 겹쳐 판독 불가**하던 표시 결함 수정. 원인은 `flex: 1; min-width: 100px`(콘텐츠 무관 균등분할·shrink 허용) × `white-space: nowrap`(0.11.10) × overflow 미처리 조합. 셀에 `min-width: min(100%, max-content)`를 적용해 값보다 좁아질 수 없게 하고, 넘치는 항목은 다음 행으로 wrap한다. wrap 도입에 따라 `+` 셀렉터 구분선(한 줄 전제)이 둘째 행 선두에도 붙는 동반 결함을 클립 래퍼(음수 마진) 기법으로 함께 해결 — 구분선은 같은 행 인접 셀 사이에만 나타난다. 좁은 폭(≤30rem) 컬럼 모드는 기존 동작 유지. 알려진 한계: 단일 값이 위젯 전체 폭을 넘는 극단(60자+)은 위젯 경계에서 클립. 회귀 가드: e2e 바운딩 검사(7항목 × 12자리, RED→GREEN 검증) + 유닛 CSS 가드 + 데모 스트레스 카드. 실사용에서 관측.
- `README.md` React 예제: `widget: 'stat-group'`에 metric 형태의 객체 `data`를 넘겨 아무것도 렌더되지 않는 예제였던 것을 배열 data로 교정 (stat-group `data`는 배열 필수).
- `e2e/widgets.spec.ts` `deepShadowText` 헬퍼: `title`이 있는 스펙에서 첫 요소(`.widget-title`)만 보고 중첩 shadow 텍스트를 놓쳐 `confirm` 테스트가 오탐 실패하던 것을 호스트+전 shadow 자식 텍스트 합산으로 수정.
- `playwright.config.ts`: webServer 부팅 타임아웃 30s→120s — `vite --force` 콜드 부팅(의존성 사전번들 재생성)이 30s를 초과해 e2e가 서버 기동 단계에서 실패하던 문제.
- `src/types/jsx.ts`: `@typescript-eslint/no-namespace` 린트 에러 해소 — JSX 전역 증강은 namespace 선언만 가능하므로 사유 명시 인라인 disable.

## [0.12.0] - 2026-07-07

### Added
- `chart.*`: ECharts **CustomChart(custom series)** 등록 — `options.series[i].type: "custom"` 또는 `options.echarts` passthrough로 custom `renderItem`(Gantt/타임라인 등)을 주입하면 이제 바로 렌더된다. 기존에는 임의 series `type` 오버라이드를 허용하면서 CustomChart만 미등록이어서 `[ECharts] Series custom is used but not imported` 경고 후 무음 미렌더되던 비대칭을 해소. 실사용에서 관측 — 소비자 앱측 `use([CustomChart])` 워크어라운드 제거 가능.
- `uw-chart`/echarts-adapter: **미등록 series-type 어포던스 가드** 신설 — `options.series[i].type` 오버라이드와 `options.echarts.series[].type` passthrough가 미등록 series(`graph`/`sankey`/`gauge`/`sunburst` 등)를 요청하면, raw ECharts 경고 대신 u-widgets dev 경고 + `@iyulab/flex-chart` 리디렉트를 출력한다. 등록 series는 `bar`/`line`/`pie`/`scatter`/`radar`/`heatmap`/`boxplot`/`funnel`/`treemap`/`custom`. 컴포넌트 키 가드(`dataZoom`/`toolbox` 등)와 대칭 완성 — tree-shakeable 빌드의 false-affordance를 series 클래스까지 확장.
- `uw-table`: **컬럼 강조(`variant`)** — `UWidgetColumnDefinition`에 `variant?: 'success'|'warning'|'danger'|'info'|'neutral'` 추가. 지정 시 해당 컬럼 셀에 `font-weight:600` + `uw-metric`과 동일한 `--u-widget-*` 색 토큰을 적용해 핵심 열을 강조한다. 그동안 stat-group(`uw-metric`)만 `variant` 강조가 가능하고 `table`은 강조 렌더 경로가 없던 카탈로그 내 표현력 비대칭을 해소. 미등록 variant는 warn-once 후 default fallback. schema `columnDefinition`에도 반영. 실사용에서 관측.

### Fixed
- `tests/core/format.test.ts`: `formatValue(null)`이 빈 문자열을 기대하던 stale 테스트를 수정 — 0.11.x의 em-dash(`—`) null 렌더링(의도된 동작, JSDoc 문서화됨)과 불일치했다.

## [0.11.11] - 2026-07-03

### Documentation
- `README.md`에 `## React` 섹션 신설 — `@iyulab/u-widgets/react` 서브패스가 제공하는 공식 래퍼 `UWidget`(객체 `spec` prop·`onWidgetEvent` 타입드 이벤트·`UWidgetSpec/UWidgetEvent/UWidgetAction` 타입 re-export·peerDependency 안내)을 문서화. 그동안 `/react` 서브패스가 존재함에도 README에 전혀 노출되지 않아 소비자가 공식 래퍼를 발견하지 못했다.
- `## Framework Integration`의 Next.js 예제를 공식 래퍼 사용으로 교정 — 기존 예제는 `<u-widget spec={JSON.stringify(spec)} />` 손수 래퍼를 만들도록 안내해, 같은 패키지에 객체 spec·타입드 이벤트를 처리하는 공식 `UWidget` 래퍼가 있는데도 소비자를 수동 직렬화 우회로 유도하고 있었다.

## [0.11.10] - 2026-07-03

### Fixed
- `uw-metric`: 좁은 카드(모바일 2열 stat-group)에서 큰 통화 값(예: `₩5,122,661,618`)이 천단위 그룹 중간에서 줄바꿈되던 문제 수정. `.metric-value`에 `white-space: nowrap`을 지정해 한 줄을 유지하고, 이미 존재하던 `container: uw-metric / inline-size` 기준으로 카드 폭 티어(16rem → 1.25rem, 12rem → 1.05rem) container 쿼리를 추가해 좁은 카드에서 폰트를 줄여 맞춘다. `part="value"`가 노출되지만 `u-widget` 래퍼의 중첩 shadow DOM(exportparts 없음)에 막혀 소비자 `::part(value)` CSS로 도달 불가하므로 업스트림 수정. 실사용에서 관측.

## [0.11.9] - 2026-07-02

### Fixed
- `UWidgetColumnDefinition.format` 타입이 `currency:${string}` 형태를 허용하지 않아 JSDoc·런타임(`formatValue`)이 이미 지원하는 `"currency:KRW"` 같은 값을 지정할 때마다 `as unknown as` 캐스트가 필요했던 문제 수정 — 템플릿 리터럴 타입 추가(하위 호환)
- `uw-metric`의 `variant`가 유효하지 않은 값(예: `'default'`)을 받으면 타입 캐스트만 거쳐 조용히 no-op 렌더링되던 문제 — 알 수 없는 variant 값에 대해 콘솔 경고(값당 1회)를 추가하고 기본 스타일로 폴백

### Documentation
- `docs/widgets.md`에 `installGlobalThemeSync()` auto-run 동작(import 시점 자동 실행, `data-theme` 감시·전파 메커니즘) 문서화 — 기존에 문서화되지 않아 소비자가 동일 기능을 중복 구현하는 사례 발생

## [0.11.8] - 2026-06-11

### Fixed
- `theme-sync`: import 시점 자동 초기화가 SSR DOM shim 환경(@lit-labs/ssr 등)에서 throw하여 소비자 모듈 로드 자체가 실패하던 문제 수정 — `documentElement`/`querySelectorAll`/`MutationObserver` 부재 시 no-op으로 통과

### Added
- `options.echarts` passthrough에 미등록 ECharts 컴포넌트 키(`dataZoom`, `toolbox`, `title` 등)가 전달되면 키당 1회 콘솔 경고 출력 — 옵션은 병합되지만 런타임에 동작하지 않는 false affordance 방지. 헤비 인터랙션(zoom/pan/toolbox)은 `@iyulab/flex-chart`가 담당 예정

## [0.11.4] - 2026-05-07

### Fixed
- `uw-table`: `pageSize` 미설정 시 1,000행 초과 데이터를 자동으로 100건씩 페이지네이션. 기존에는 전체 행을 한 번에 DOM 마운트하여 대용량 데이터에서 성능 저하 발생. `spec.options.pageSize: 0`으로 명시한 기존 소비자는 영향 없음

## [0.4.0] - 2026-02-18

### Added

- **Widget: `code`** — Syntax-highlighted code display with built-in mini highlighter (12 languages), line numbers, line highlighting, copy button, scroll containment
- **Widget: `citation`** — Source/reference cards with title, URL, snippet, source; compact and numbered modes
- **Widget: `status`** — Inline status badges with 7 semantic variants (success, warning, error, info, pending, neutral, custom)
- **Widget: `steps`** — Multi-step progress indicator with vertical/horizontal layouts, 4 statuses (done, active, pending, error), compact mode
- **Widget: `rating`** — Star/heart/thumb rating with display-only and interactive modes, fractional values, hover preview
- **Widget: `video`** — HTML5 video player wrapper with controls, poster, autoplay (muted), loop, playsinline
- **Widget: `gallery`** — CSS Grid image gallery with lazy loading, figure/figcaption semantics, auto-fill responsive grid
- **Widget: `kv`** — Key-value pair display for structured data
- **Widget: `divider`** — Visual separator for compose layouts
- **Widget: `header`** — Section header for compose layouts
- **Compose:** `options.widths` for proportional grid column widths (fr/auto/stretch values)
- **Compose:** `collapsed` property on child specs for progressive disclosure via native `<details>/<summary>`
- **Metric:** Global `actions` support for display widgets
- **MCP Tools:** Full catalog, templates, and examples for all new widgets

### Fixed

- **Security:** `u-citation` now uses sanitized URL in `window.open` and event data
- **Code:** Fixed `highlightJSON` double-advance bug for `true`/`false`/`null` tokens
- **Rating:** Fixed thumb icon half-star rendering (rounds to nearest full/empty)
- **Steps:** Fixed horizontal layout ignoring `compact` option

### Changed

- Tools bundle budget raised from 10 KB to 12 KB (MCP-only, not in core budget)

## [0.3.3] - 2026-02-18

### Added

- **Accessibility:** `aria-invalid` for select, radio, checkbox, multiselect in forms
- **Accessibility:** `scope="col"` on markdown-generated table `<th>` elements
- **Accessibility:** `aria-live="polite"` on callout widgets
- **Accessibility:** `role="radiogroup"` / `role="group"` on form radio/checkbox/multiselect groups
- **Accessibility:** `role="region"` with `aria-label` on compose widget (when title present)
- **Accessibility:** Sortable table headers now keyboard-operable (`tabindex`, Enter/Space)
- **Theme:** CSS theme tokens (`--u-widget-*`) propagated to all 8 elements via shared `themeStyles`
- **i18n:** Intl API locale-aware formatting for percent, date, datetime values
- **Responsive:** Container query for `u-form` (compact layout at narrow widths)
- **DRY:** Common `isDateLikeString` utility extracted to `core/utils.ts`
- **Tests:** Bundle size budget regression tests (6 tests)
- **Tests:** Theme token verification tests (20 tests)

### Changed

- Bundle budget tests enforce: core < 5 KB, charts < 5 KB, tools < 5 KB, forms < 2 KB, shared < 4 KB (all gzip)

## [0.3.2] - 2026-02-18

### Added

- **Tests:** u-chart direct tests, pipeline integration tests, entry point tests
- **Form:** Textarea `minLength`/`maxLength` validation
- **Inference:** Date string detection (`isDateLikeString`) for auto x-axis mapping
- **Suggest:** Non-chart widget suggestions (progress, chart.area recommendations)
- **Image:** Lazy loading optimization (`loading="lazy"`)
- **Schema:** JSON schema `minLength`/`pattern` support
- **Catalog:** Enhanced `help()` with field type details
- **Inference:** Smart `inferPrimaryKey` for table/list
- **Suggest:** Mapping suggestions for all chart types

## [0.3.1] - 2026-02-18

### Fixed

- **Security:** XSS vulnerability in markdown parser — `javascript:`, `data:`, `vbscript:` URLs now blocked in links and image `src`
- **Security:** `sanitizeUrl` hardened against zero-width Unicode character bypass (`\u200B`, `\uFEFF`, etc.)
- **Form:** `number`/`range` input values now coerced to `Number` — fixes silent `min`/`max` validation skip
- **Form:** `<input type="datetime">` mapped to `datetime-local` — fixes browser fallback to plain text input
- **Form:** Enter key now triggers submit even when no explicit `submit` action is defined
- **Form:** `<label>` elements linked to inputs via `for`/`id` attributes for Shadow DOM accessibility
- **Form:** Removed redundant `?selected` binding on `<select>` options
- **Chart:** Added `ResizeObserver` to `u-chart` — charts now auto-resize when container dimensions change
- **Chart:** Fixed `radar` infer/adapter contract — `infer()` now returns `{ axis, y }` matching adapter expectations
- **Chart:** Waterfall chart uses `null` instead of `'-'` for empty bar slots (correct ECharts stacked bar behavior)
- **Table:** Numeric string values now sorted numerically (`"2" < "10"`) instead of alphabetically
- **Markdown:** Code block newlines preserved — `<br>` conversion no longer corrupts `<pre>` content
- **Validation:** `ARRAY_DATA`/`OBJECT_DATA` converted from string to `Set` — fixes substring false-positive matching

### Added

- **Markdown:** Ordered list support (`1. item` → `<ol><li>`)

## [0.3.0] - 2026-02-18

### Added

- **Developer tools entry point:** `u-widgets/tools` — separate bundle for programmatic APIs
  - `help(widget?)` — widget catalog with descriptions, mapping keys, and data shapes
  - `template(widget)` — minimal template spec generation for all widget types
  - `suggestMapping(data, widget?)` — data-driven widget and mapping recommendations
  - `autoSpec(data)` — one-call convenience to generate a complete spec from data
- **Widget name typo detection:** "Did you mean?" suggestions for unknown widget names using Levenshtein distance
  - `suggestWidget(name)` — exported utility function
  - Integrated into `<u-widget>` fallback card UI
- **Mapping validation warnings:** `validate()` now produces warnings when mapping fields reference data keys that don't exist
- **CDN bundle:** `unpkg` and `jsdelivr` fields in `package.json` for automatic CDN resolution

### Changed

- Tools APIs (`help`, `template`, `suggestMapping`, `autoSpec`) moved to `u-widgets/tools` entry point to keep core bundle within 4 KB budget
- Core bundle: 4.11 KB gzip (was 3.84 KB in v0.2.0)

## [0.2.0] - 2026-02-18

### Added

- **Chart types:** scatter (with bubble/size mapping), radar, heatmap, box plot, funnel, waterfall, treemap
- **Chart options:** `legend`, `grid`, `animate`, `colors`, `stacked`, `horizontal`, `smooth`, `donut`, `showLabel`, `referenceLines`, `echarts` passthrough
- **Content widgets:** `markdown`, `image`, `callout` (via `u-content` element)
- **Formdown integration:** `u-widgets/forms` entry point for `@formdown/core` parser
- **CSS theme system:** dark/light mode via CSS custom properties (`--u-widget-*`)
- **ECharts CSS theme integration:** axis, text, legend colors from CSS variables
- **Accessibility:**
  - ARIA attributes on form and table widgets
  - Keyboard navigation for table (roving tabindex, Arrow/Home/End, Enter/Space)
  - Keyboard navigation for list (roving tabindex)
  - Form keyboard support (Enter submit, Escape cancel, `aria-describedby`)
- **i18n:** locale registry, `locale` attribute on `<u-widget>`, template-based validation messages, per-field message override
- **Responsive:** CSS Container Query layouts on all components
- **Table:** sortable columns, pagination, search, compact mode
- **Form validation:** `required`, `maxLength`, `min`/`max`, `email` pattern
- **Composition:** `compose` widget with `stack`, `row`, `grid` layouts and `span`/`columns`
- **Error handling:** styled error card for invalid specs, data type validation messages
- **JSON Schema:** `schema/u-widget.schema.json` aligned with TypeScript types
- **CDN bundle:** IIFE build (`dist/u-widgets.global.js`) for `<script>` tag usage
- **JSDoc:** comprehensive documentation on all public API exports
- **E2E tests:** 27 Playwright tests across all widget types

### Changed

- Removed hardcoded `en-US` locale from `formatValue()` — respects browser/system locale
- Pagination tabindex reset via reactive `_focusedIdx` state
- Bundle split: `u-widgets` (core), `u-widgets/charts` (ECharts), `u-widgets/forms` (formdown)

### Fixed

- `package.json` exports `types` paths aligned with actual `.d.ts` filenames
- Heatmap performance: `Map` lookup instead of `findIndex`
- ECharts options deep merge for `echarts` passthrough

## [0.1.0] - 2026-02-15

### Added

- **Core widgets:** `metric`, `stat-group`, `gauge`, `progress`
- **Chart widgets:** `chart.bar`, `chart.line`, `chart.area`, `chart.pie`
- **Data widgets:** `table`, `list`
- **Input widgets:** `form`, `confirm`
- **Composition:** `compose` widget
- **Auto-inference:** mapping inferred from data shape when omitted
- **Format hints:** `number`, `currency`, `percent`, `date`, `datetime`, `bytes`
- **Events:** `u-widget-event` custom event with `submit`, `action`, `change`, `select` types
- **Formdown:** built-in lightweight parser for markdown-like form definitions
- **Spec validation:** `validate()` and `isWidgetSpec()` functions
- **Web Component:** single `<u-widget>` element with `spec` property and attribute binding
