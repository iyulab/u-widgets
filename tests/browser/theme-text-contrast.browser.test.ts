/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import bridge from '../../src/themes/components.css?raw';
import light from '@iyulab/components/styles/light.css?raw';
import dark from '@iyulab/components/styles/dark.css?raw';

/**
 * **다리 시트 + 실제 `@iyulab/components` 시트에서, 역할색으로 칠한 글자가 바탕 위 4.5:1 을 넘는다 — 칠해진 색으로 잰다.**
 *
 * 다리가 역할색 하나를 면과 글자에 함께 넘겨, 어두운 테마의 링크 · 증감 · 오류 글자가 3.07 · 3.80 · 2.74 였다. 면 위의 글자
 * (`on-*`)도 함께 잰다 — 글자를 밝히려고 면의 색을 올리면 그쪽이 깨진다.
 */
const sheets: HTMLStyleElement[] = [];
const addSheet = (css: string) => {
  const s = document.createElement('style');
  s.textContent = css;
  document.head.appendChild(s);
  sheets.push(s);
};

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('theme');
  sheets.splice(0).forEach((s) => s.remove());
});

const canvas = document.createElement('canvas');
canvas.width = canvas.height = 1;
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

/** 바탕부터 차례로 겹쳐 칠한 결과 — color-mix · 반투명을 엔진이 푼다. */
function paint(...colors: string[]): number[] {
  ctx.clearRect(0, 0, 1, 1);
  for (const c of colors) {
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
  }
  return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
}
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** 글자색과, 그 요소에서 조상으로 올라가며 겹친 바탕의 대비. */
function contrast(el: Element, pageBg: string): number {
  const layers: string[] = [];
  for (let n: Node | null = el; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) {
    if (n instanceof Element) layers.unshift(getComputedStyle(n).backgroundColor);
  }
  const bg = paint(pageBg, ...layers);
  const fg = paint(pageBg, ...layers, getComputedStyle(el).color);
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

const CASES: [string, Record<string, unknown>, string][] = [
  ['링크', { widget: 'markdown', data: { content: '[a](https://example.com)' } }, 'a'],
  ['증가', { widget: 'metric', data: { value: 1, change: 5, trend: 'up' } }, '.metric-change'],
  ['감소', { widget: 'metric', data: { value: 1, change: -5, trend: 'down' } }, '.metric-change'],
  ['지금 단계', { widget: 'steps', data: [{ label: 'a', status: 'active' }] }, '[data-status="active"] .step-label'],
  ['실패한 단계', { widget: 'steps', data: [{ label: 'a', status: 'error' }] }, '[data-status="error"] .step-label'],
  ['톤 ok', { widget: 'status', data: [{ label: 'a', value: 'x', tone: 'ok' }] }, '[data-tone="ok"] .status-value'],
  ['톤 alarm', { widget: 'status', data: [{ label: 'a', value: 'x', tone: 'alarm' }] }, '[data-tone="alarm"] .status-value'],
  ['톤 accent', { widget: 'status', data: [{ label: 'a', value: 'x', tone: 'accent' }] }, '[data-tone="accent"] .status-value'],
  ['면 위 — 지금 단계', { widget: 'steps', data: [{ label: 'a', status: 'active' }] }, '[data-status="active"] .step-icon'],
  ['면 위 — 실패한 단계', { widget: 'steps', data: [{ label: 'a', status: 'error' }] }, '[data-status="error"] .step-icon'],
  ['면 위 — 뒤집은 alarm', { widget: 'status', data: [{ label: 'a', value: 'x', tone: 'alarm', emphasis: 'invert' }] }, '[data-emphasis="invert"] .status-value'],
];

/** 톤을 옅게 깐 바탕 위의 그 톤 글자 — 바탕이 글자색을 닮아 대비가 준다. */
const TINTED = ['ok', 'info', 'watch', 'warn', 'alarm', 'off', 'idle', 'accent', 'past', 'now', 'next'].flatMap((tone): typeof CASES => [
  [`상태 카드 배지 ${tone}`, { widget: 'status-card', data: { title: 'a', status: 'x', tone } }, '.badge'],
  [`머리 상태 ${tone}`, { widget: 'header', data: { text: 'a', status: 'x', tone } }, '.status'],
  [`알약 ${tone}`, { widget: 'status', data: [{ label: 'a', value: 'x', tone }], options: { face: 'pill' } }, '.status-value'],
  [`표의 톤 행 표식 ${tone}`, { widget: 'table', data: [{ a: 'x', tone }], mapping: { columns: [{ field: 'a' }], tone: 'tone' } }, '.row-mark'],
  ...(tone === 'past' ? [] : [[`목록 배지 ${tone}`, { widget: 'list', data: [{ name: 'a', kind: 'b', tone }], mapping: { primary: 'name', badge: 'kind', tone: 'tone' } }, '[data-tone] .list-badge'] as (typeof CASES)[number]]),
]);
const CODE: typeof CASES = (['k', 's', 'c', 'n'] as const).map((k) => [
  `코드 ${k}`,
  { widget: 'code', data: { content: "const a = 1; // b\nconst c = 'd';", language: 'javascript' }, options: { highlight: [1, 2] } },
  `.line-hl .hl-${k}`,
]);

describe.each(['light', 'dark'])('위젯 자신의 테마에서 옅은 바탕 위의 글자 대비 — %s', (theme) => {
  it.each([...TINTED, ...CODE])('%s', async (_name, spec, selector) => {
    const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
    w.setAttribute('theme', theme);
    w.spec = spec;
    document.body.appendChild(w);
    await w.updateComplete;
    await expect.poll(() => w.shadowRoot!.querySelector('[nested]')?.shadowRoot?.querySelector(selector)).toBeTruthy();
    const el = w.shadowRoot!.querySelector('[nested]')!.shadowRoot!.querySelector(selector)!;
    expect(contrast(el, getComputedStyle(w).getPropertyValue('--u-widget-bg').trim())).toBeGreaterThanOrEqual(4.5);
  });
});

describe.each(['light', 'dark'])('components 테마의 글자 대비 — %s', (theme) => {
  it.each([...CASES, ...TINTED])('%s', async (_name, spec, selector) => {
    addSheet(light);
    addSheet(dark);
    addSheet(bridge);
    document.documentElement.setAttribute('theme', theme);
    const w = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
    w.spec = spec;
    document.body.appendChild(w);
    await w.updateComplete;
    await new Promise((r) => setTimeout(r, 250));
    const inner = w.shadowRoot!.querySelector('[nested]');
    const el = inner?.shadowRoot?.querySelector(selector);
    if (!el) throw new Error(`${selector} not rendered: ${inner?.shadowRoot?.innerHTML ?? w.shadowRoot!.innerHTML}`);
    const pageBg = getComputedStyle(w).getPropertyValue('--u-widget-bg').trim();
    expect(contrast(el, pageBg)).toBeGreaterThanOrEqual(4.5);
  });
});
