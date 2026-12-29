// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { renderToSvgString, type StaticChartOptions } from '../../src/static.js';
import { STATIC_TOKENS, tokenTable } from '../../src/renderers/static-tokens.js';
import { themeStyles } from '../../src/styles/tokens.js';
import type { UWidgetSpec } from '../../src/core/types.js';

const MONTHS = [{ m: 'Jan', a: 12, b: 9 }, { m: 'Feb', a: 19, b: 14 }, { m: 'Mar', a: 8, b: 11 }];
const bar = (options: Record<string, unknown> = {}): UWidgetSpec =>
  ({ widget: 'chart.bar', title: 'Sales', data: MONTHS, mapping: { x: 'm', y: ['a', 'b'] }, options }) as UWidgetSpec;
const desc = (svg: string) => /<desc[^>]*>([\s\S]*?)<\/desc>/.exec(svg)?.[1];
const ids = (svg: string) => [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);

const EVERY: Record<string, UWidgetSpec> = Object.fromEntries((([
  ['chart.bar', MONTHS, { x: 'm', y: ['a', 'b'] }, { showLabel: true }],
  ['chart.line', MONTHS, { x: 'm', y: 'a' }, {}],
  ['chart.area', MONTHS, { x: 'm', y: 'a' }, { lastValue: true }],
  ['chart.pie', MONTHS, { label: 'm', value: 'a' }, {}],
  ['chart.scatter', MONTHS, { x: 'a', y: 'b' }, {}],
  ['chart.radar', MONTHS, { axis: 'm', y: ['a', 'b'] }, {}],
  ['chart.heatmap', [{ x: 'Mon', y: 'am', v: 1 }, { x: 'Tue', y: 'pm', v: 4 }], { x: 'x', y: 'y', value: 'v' }, {}],
  ['chart.box', [{ g: 'A', a: 1, b: 3, c: 5, d: 7, e: 9 }], undefined, {}],
  ['chart.funnel', MONTHS, { label: 'm', value: 'a' }, {}],
  ['chart.waterfall', MONTHS, { x: 'm', y: 'a' }, { connectors: true, showLabel: true }],
  ['chart.treemap', [{ name: 'One', value: 5 }, { name: 'Two', value: 3 }], undefined, {}],
  ['chart.histogram', [1, 2, 2, 3, 5, 8].map((v) => ({ v })), { value: 'v' }, {}],
  ['chart.gantt', [{ r: 'A', s: 0, e: 4, k: 'hatch', l: 'Check' }], { y: 'r', start: 's', end: 'e', texture: 'k', label: 'l' }, {}],
]) as [string, unknown, unknown, unknown][]).map(([widget, data, mapping, options]) => [widget, { widget, data, ...(mapping ? { mapping } : {}), options } as UWidgetSpec]));

describe('renderToSvgString', () => {
  describe.each(Object.keys(EVERY))('%s', (widget) => {
    it.each(['light', 'dark'] as const)('draws marks on a %s page, with nothing a strict content security policy drops', (theme) => {
      const svg = renderToSvgString(EVERY[widget], { theme });
      expect(svg).toMatch(/^<svg width="600" height="300"/);
      expect((svg.match(/<(path|rect|circle|polyline)\b/g) ?? []).length).toBeGreaterThan(3);
      expect(svg).not.toMatch(/<style|<script|\sstyle=|\sclass=|\sfont="|data:|NaN|undefined/);
    });

    it('gives the same string for the same spec, whatever was drawn between', () => {
      const first = renderToSvgString(EVERY[widget]);
      renderToSvgString(bar());
      expect(renderToSvgString(EVERY[widget])).toBe(first);
    });
  });

  it('a waterfall takes the colours given for its steps, and writes a long name whole', () => {
    const svg = renderToSvgString({ widget: 'chart.waterfall', data: [{ s: 'Sales', v: 9 }, { s: 'Labour and materials', v: -4 }, { s: 'Fees', v: -1 }, { s: 'Tax', v: -1 }], mapping: { x: 's', y: 'v' } } as UWidgetSpec,
      { width: 340, tokens: { '--u-widget-chart-increase': '#123456', '--u-widget-chart-decrease': '#654321' } });
    expect(svg).toContain('#123456');
    expect(svg).toContain('#654321');
    expect(svg).toMatch(/>Labour[^<]*</);
    expect(svg).toMatch(/>[^<]*materials</);
    expect(svg).not.toContain('>Labour and materials<');
  });

  it('writes the label and the value in a donut\'s hole', () => {
    const svg = renderToSvgString({ ...EVERY['chart.pie'], options: { donut: true, center: { label: 'Total', value: '39 kg' } } } as UWidgetSpec);
    expect(svg).toMatch(/>Total<\/text>/);
    expect(svg).toMatch(/>39 kg<\/text>/);
  });

  it('keeps the ids of two pictures apart, and every reference inside its own', () => {
    const [one, two] = [renderToSvgString(EVERY['chart.gantt']), renderToSvgString(EVERY['chart.line'])];
    expect(ids(one).length).toBeGreaterThan(2);
    expect(ids(one).filter((id) => ids(two).includes(id))).toEqual([]);
    for (const [, used] of one.matchAll(/url\(#([^)]+)\)/g)) expect(ids(one)).toContain(used);
  });

  it('is an image named by the title and described by its values — in words and numbers of the locale', () => {
    const svg = renderToSvgString(bar({ unit: 'kg' }), { locale: 'de' });
    expect(svg).toMatch(/^<svg[^>]* role="img" aria-labelledby="(\S+)" aria-describedby="(\S+)">\n<title id="\1">Sales<\/title>\n<desc id="\2">/);
    expect(desc(svg)).toBe('Jan, a 12 kg, b 9 kg; Feb, a 19 kg, b 14 kg; Mar, a 8 kg, b 11 kg'.replace(/ kg/g, '\u00a0kg'));
    const points = { widget: 'chart.scatter', data: [{ x: 0.5, y: 1200 }], mapping: { x: 'x', y: 'y' } } as UWidgetSpec;
    expect(desc(renderToSvgString(points, { locale: 'de' }))).toBe('x, y: 0,5, 1.200');
  });

  it('counts the rows past fifty instead of reading them out, and takes words of the page instead', () => {
    const many = { widget: 'chart.scatter', data: Array.from({ length: 80 }, (_, i) => ({ x: i, y: i })), mapping: { x: 'x', y: 'y' } } as UWidgetSpec;
    expect(desc(renderToSvgString(many))).toMatch(/; 49, 49; \+30 more$/);
    expect(desc(renderToSvgString(many, { description: 'It rises <steadily>.' }))).toBe('It rises &lt;steadily&gt;.');
    expect(renderToSvgString(many, { description: '' })).not.toMatch(/<desc|describedby/);
  });

  it('escapes what the spec says', () => {
    const svg = renderToSvgString({ ...bar(), title: '<img src=x onerror=1> & "$1"', data: [{ m: '</text><script>', a: 1, b: 2 }] } as UWidgetSpec);
    expect(svg).toContain('>&lt;img src=x onerror=1&gt; &amp; &quot;$1&quot;</title>');
    expect(svg).not.toMatch(/<img|<script/);
  });

  it('lets nothing out of an attribute — a colour or a font is a value, whatever it holds', () => {
    const break_ = '"/><script>alert(1)</script><path d="';
    const svg = renderToSvgString({ widget: 'chart.pie', data: MONTHS, mapping: { label: 'm', value: 'a' }, options: { colors: [break_] } } as UWidgetSpec, {
      tokens: { '--u-widget-font-family': `x; onload=alert(1) y: ${break_}`, '--u-widget-text': break_ },
    });
    expect(svg).not.toMatch(/<script|\sonload=/);
  });

  it('puts points at their numbers, lays close reference labels side by side, and dashes the series that asks for it', () => {
    const svg = renderToSvgString({
      widget: 'chart.line', data: [{ x: 0, y: 0, d: 0 }, { x: 0.1, y: 0.6, d: 0.1 }, { x: 1, y: 1, d: 1 }], mapping: { x: 'x', y: ['y', 'd'] },
      options: { xAxisType: 'value', series: [{ lineStyle: 'dashed' }, {}], referenceLines: [{ axis: 'x', value: 0.1, label: 'limit 10%' }, { axis: 'x', value: 0.14, label: 'target 14%' }] },
    } as UWidgetSpec);
    const anchor = (text: string) => new RegExp(`text-anchor="(\\w+)"[^>]*>${text}`).exec(svg)?.[1];
    expect([anchor('limit 10%'), anchor('target 14%')]).toEqual(['end', 'start']);
    const [, x0, x1, x2] = /d="M([\d.]+) [\d.]+L([\d.]+) [\d.]+L([\d.]+) [\d.]+"[^>]*stroke-dasharray/.exec(svg)!.map(Number);
    expect((x1 - x0) / (x2 - x0)).toBeCloseTo(0.1, 2);
  });

  it('marks the chosen category of a selectable chart', () => {
    const mark = /<rect [^>]*fill-opacity="0.12"[^>]*>/;
    const x = (selected: string) => Number(/ x="([\d.]+)"/.exec(mark.exec(renderToSvgString(bar({ selectable: true, selected })))![0])![1]);
    expect(x('Jan')).toBeLessThan(x('Mar'));
    expect(renderToSvgString(bar({ selectable: true, selected: 'Dec' }))).not.toMatch(mark);
  });

  it('writes the chosen category\'s name where not every name has room', () => {
    const data = Array.from({ length: 24 }, (_, i) => ({ m: `Month ${i + 1}.`, a: i + 1 }));
    const named = (selected: string) => {
      const svg = renderToSvgString({ widget: 'chart.bar', data, mapping: { x: 'm', y: 'a' }, options: { selectable: true, selected } } as UWidgetSpec, { width: 400 });
      return [...svg.replace(/<(title|desc)[\s\S]*?<\/\1>/g, '').matchAll(/>(Month \d+\.)</g)].map((m) => m[1]);
    };
    for (const month of ['Month 1.', 'Month 11.', 'Month 24.']) {
      expect(named(month)).toContain(month);
      expect(named(month).length).toBeLessThan(24);
    }
  });

  it('draws with the page\'s own tokens', () => {
    const tokens: StaticChartOptions['tokens'] = {
      '--u-widget-chart-color-1': 'var(--u-widget-primary)', '--u-widget-primary': '#0b7a55', '--u-widget-font-family': '"Noto Sans KR", serif', '--u-widget-font-size-caption': '1rem',
    };
    const svg = renderToSvgString(bar(), { tokens });
    expect(svg).toContain('fill="#0b7a55"');
    expect(svg).toMatch(/font-size="16px" font-family="&quot;Noto Sans KR&quot;, serif"/);
  });

  it('says why a spec cannot be drawn', () => {
    expect(() => renderToSvgString({ widget: 'metric', data: { value: 1 } } as UWidgetSpec)).toThrow(/"metric" is not a chart/);
    expect(() => renderToSvgString({ widget: 'chart.bar' } as UWidgetSpec)).toThrow(/no data|data/);
    expect(() => renderToSvgString({} as UWidgetSpec)).toThrow(/renderToSvgString: .+/);
  });

  it('stops at a spec that would leave an empty picture', () => {
    const draw = (spec: object) => () => renderToSvgString({ widget: 'chart.line', data: MONTHS, ...spec } as UWidgetSpec);
    expect(draw({ data: [] })).toThrow('has no data');
    expect(draw({ widget: 'chart.foo' })).toThrow('there is no "chart.foo"');
    expect(draw({ mapping: { x: 'm', y: 'missing' } })).toThrow('no row of the chart.line spec has a value for "missing" (mapping.y)');
    expect(draw({ widget: 'chart.waterfall', mapping: { x: 'm', y: 'missing' } })).toThrow('mapping.y');
    expect(draw({ widget: 'chart.pie', mapping: { label: 'm', value: 'missing' } })).toThrow('mapping.value');
    // A series without values yet beside one that has them is a picture.
    expect(draw({ data: MONTHS.map((r) => ({ ...r, b: null })), mapping: { x: 'm', y: ['a', 'b'] } })).not.toThrow();
  });

  it('warns about nothing', () => {
    const warn = vi.spyOn(console, 'warn');
    for (const spec of Object.values(EVERY)) renderToSvgString(spec);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('static tokens', () => {
  it('are the ones the elements declare', () => {
    const css = themeStyles.cssText.replace(/\/\*[\s\S]*?\*\//g, '');
    const block = (selector: string) => {
      const body = css.slice(css.indexOf(`${selector} {`)).split('}')[0];
      return Object.fromEntries([...body.matchAll(/(--u-widget-[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));
    };
    const light = block(':host(:not([nested]))');
    const dark = { ...light, ...block(':host([theme="dark"]:not([nested]))') };
    expect(Object.keys(light).length).toBeGreaterThan(40);
    expect(light).toMatchObject(STATIC_TOKENS.light);
    expect(dark).toMatchObject(STATIC_TOKENS.dark);
  });

  it('read var() with its fallback, and end at a circle', () => {
    const { token, fontPx } = tokenTable('light', { '--a': 'var(--b, rgb(1, 2, 3))', '--c': 'var(--d)', '--d': 'var(--c)', '--s': 'clamp(1px, 2vw, 3px)' });
    expect([token('--a'), token('--c'), fontPx('--s'), fontPx('--u-widget-font-size-label')]).toEqual(['rgb(1, 2, 3)', '', 0, 13]);
  });
});
