// @vitest-environment node
import { describe, it, expect } from 'vitest';
import * as echarts from 'echarts/core';
import { applyChartTheme } from '../../src/renderers/chart-theme.js';
import { fitToVersion, toEChartsOption } from '../../src/renderers/echarts-adapter.js';
import { tokenTable } from '../../src/renderers/static-tokens.js';
import type { UWidgetSpec } from '../../src/core/types.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
const MONTHS = [{ m: 'Jan', a: 12, b: 9 }, { m: 'Feb', a: 19, b: 14 }, { m: 'Mar', a: 8, b: 11 }];
function themed(spec: object, theme: 'light' | 'dark' = 'dark', tokens: Record<string, string> = {}): any {
  const option = toEChartsOption(spec as UWidgetSpec);
  applyChartTheme(spec as UWidgetSpec, option, tokenTable(theme, tokens), echarts.color);
  return option;
}
const radar = { widget: 'chart.radar', data: MONTHS, mapping: { axis: 'm', y: ['a', 'b'] } };

describe('fitToVersion', () => {
  const bar = () => toEChartsOption({ widget: 'chart.bar', data: MONTHS, mapping: { x: 'm', y: 'a' } } as UWidgetSpec) as any;

  it('asks ECharts 5 to keep the axis labels in, and leaves 6 the bounds it knows', () => {
    const [five, six] = [bar(), bar()];
    fitToVersion(five, '5.5.0');
    fitToVersion(six, '6.1.0');
    expect(five.grid.containLabel).toBe(true);
    expect(six).toEqual(bar());
    expect(JSON.stringify(six)).not.toContain('containLabel');
  });

  it('sets a radar\'s legend at its foot in 5, clear of a web the size 6 draws', () => {
    const web = toEChartsOption(radar as unknown as UWidgetSpec) as any;
    fitToVersion(web, '5.5.0');
    expect([web.legend.bottom, web.radar.radius]).toEqual([16, '50%']);
  });

  it('leaves alone a grid the spec lays out with containLabel, and a legend it places', () => {
    const own: any = { grid: { outerBoundsMode: 'same', containLabel: false }, radar: {}, legend: { top: 4 } };
    fitToVersion(own, '5.6.0');
    expect(own).toEqual({ grid: { outerBoundsMode: 'same', containLabel: false }, radar: {}, legend: { top: 4 } });
  });
});

describe('a chart on a dark page', () => {
  it('is told so, since its own background is transparent — ECharts outlined labels in white', () => {
    expect(themed(radar).darkMode).toBe(true);
    expect(themed(radar, 'light').darkMode).toBe(false);
  });

  it('says nothing where the background is a colour ECharts cannot read, and leaves a spec its own word', () => {
    expect(themed(radar, 'light', { '--u-widget-bg': 'oklch(0.2 0 0)' })).not.toHaveProperty('darkMode');
    expect(themed({ ...radar, options: { echarts: { darkMode: false } } }).darkMode).toBe(false);
  });

  it('writes a donut\'s centre in the theme\'s text colours, and leaves a graphic of the spec\'s own alone', () => {
    const pie = { widget: 'chart.pie', data: MONTHS, mapping: { label: 'm', value: 'a' } };
    const { graphic } = themed({ ...pie, options: { donut: true, center: { label: 'Total', value: '39' } } });
    expect(graphic[0].children.map((c: any) => c.style.fill)).toEqual(['#94a3b8', tokenTable('dark').token('--u-widget-text')]);
    expect(graphic[0].children[1].style.fontFamily).toBe(tokenTable('dark').token('--u-widget-font-family'));
    const own = { type: 'text', style: { text: 'x', fill: '#c00' } };
    expect(themed({ ...pie, options: { echarts: { graphic: [own] } } }).graphic).toEqual([own]);
  });

  it('draws a radar\'s names and web, and a colour scale\'s ends, in the theme\'s colours', () => {
    const { radar: web } = themed(radar);
    expect([web.axisName.color, web.splitLine.lineStyle.color, web.axisLine.lineStyle.color]).toEqual(['#94a3b8', '#374151', '#374151']);
    expect(web.splitArea.areaStyle.color).toEqual(['rgba(55,65,81,0.25)', 'transparent']);
    const heat = themed({ widget: 'chart.heatmap', data: [{ x: 'a', y: 'b', v: 1 }], mapping: { x: 'x', y: 'y', value: 'v' } });
    expect(heat.visualMap.textStyle.color).toBe('#94a3b8');
  });

  it('fills a box and parts funnel steps with the page\'s colour, unless the spec says otherwise', () => {
    const box = { widget: 'chart.box', data: [{ g: 'A', a: 1, b: 3, c: 5, d: 7, e: 9 }], mapping: { x: 'g', y: ['a', 'b', 'c', 'd', 'e'] } };
    expect(themed(box).series[0].itemStyle.color).toBe('#1e1e2e');
    expect(themed({ ...box, options: { echarts: { series: [{ itemStyle: { color: '#abc' } }] } } }).series[0].itemStyle.color).toBe('#abc');
    expect(themed({ widget: 'chart.funnel', data: MONTHS, mapping: { label: 'm', value: 'a' } }).series[0].itemStyle.borderColor).toBe('#1e1e2e');
  });
});
