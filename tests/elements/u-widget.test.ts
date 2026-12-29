import { describe, it, expect, beforeEach, vi } from 'vitest';
import '../../src/elements/u-widget.js';
import type { UWidget } from '../../src/elements/u-widget.js';
import type { UWidgetEvent } from '../../src/core/types.js';
import { installGlobalThemeSync } from '../../src/theme-sync.js';

function createElement(spec: Record<string, unknown>): UWidget {
  const el = document.createElement('u-widget') as UWidget;
  el.spec = spec as unknown as UWidget['spec'];
  document.body.appendChild(el);
  return el;
}

async function render(el: UWidget) {
  await el.updateComplete;
  return el.shadowRoot!;
}

describe('u-widget', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  // ── Null / Empty ──

  it('renders slot when spec is null', async () => {
    const el = document.createElement('u-widget') as UWidget;
    document.body.appendChild(el);
    const shadow = await render(el);
    expect(shadow.querySelector('slot')).not.toBeNull();
  });

  // ── Validation Error ──

  it('renders error for invalid spec', async () => {
    const el = createElement({ widget: '' });
    const shadow = await render(el);
    expect(shadow.querySelector('[part="error"]')).not.toBeNull();
  });

  it('renders error card with styled structure', async () => {
    const el = createElement({ widget: '' });
    const shadow = await render(el);
    expect(shadow.querySelector('.error-card')).not.toBeNull();
    expect(shadow.querySelector('.error-header')).not.toBeNull();
    expect(shadow.querySelector('.error-list')).not.toBeNull();
  });

  it('renders error messages as list items', async () => {
    const el = createElement({ data: { value: 1 } } as Record<string, unknown>);
    const shadow = await render(el);
    const items = shadow.querySelectorAll('.error-list li');
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].textContent).toContain('widget');
  });

  it('lists the errors in the widget’s locale, not only the heading', async () => {
    await import('../../src/locales/ko.js');
    const el = createElement({ widget: 'chart.line', data: 'x' });
    el.locale = 'ko';
    const shadow = await render(el);
    expect(shadow.querySelector('.error-header')?.textContent).toContain('잘못된 위젯 명세');
    expect(shadow.querySelector('.error-list li')?.textContent).toBe('"chart.line"의 "data"는 배열이어야 하는데 받은 값은 string입니다');
  });

  it('draws columns (one array per field) as table rows', async () => {
    const el = createElement({ widget: 'table', data: { time: ['00:00', '01:00'], temperature: [15.5, 17.5] } });
    const shadow = await render(el);
    expect(shadow.querySelector('[part="error"]')).toBeNull();
    const table = shadow.querySelector('uw-table') as HTMLElement & { spec: { data: unknown } };
    expect(table.spec.data).toEqual([{ time: '00:00', temperature: 15.5 }, { time: '01:00', temperature: 17.5 }]);
  });

  it('gives a table nested fields as dotted columns', async () => {
    const el = createElement({ widget: 'table', data: [{ id: 'a', properties: { mag: 4.8 } }] });
    const shadow = await render(el);
    const table = shadow.querySelector('uw-table') as HTMLElement & { spec: { data: unknown } };
    expect(table.spec.data).toEqual([{ id: 'a', 'properties.mag': 4.8 }]);
  });

  it('renders data type error for wrong data shape', async () => {
    const el = createElement({ widget: 'table', data: { name: 'Alice' } });
    const shadow = await render(el);
    const errorDiv = shadow.querySelector('[part="error"]');
    expect(errorDiv).not.toBeNull();
    expect(errorDiv!.textContent).toContain('array');
  });

  // ── Routing ──

  it('routes metric to uw-metric', async () => {
    const el = createElement({ widget: 'metric', data: { value: 42 } });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-metric')).not.toBeNull();
  });

  it('routes stat-group to uw-metric', async () => {
    const el = createElement({
      widget: 'stat-group',
      data: [{ label: 'A', value: 1 }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-metric')).not.toBeNull();
  });

  it('routes gauge to uw-gauge', async () => {
    const el = createElement({ widget: 'gauge', data: { value: 75, max: 100 } });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-gauge')).not.toBeNull();
  });

  it('routes progress to uw-gauge', async () => {
    const el = createElement({ widget: 'progress', data: { value: 50, max: 100 } });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-gauge')).not.toBeNull();
  });

  it('routes table to uw-table', async () => {
    const el = createElement({
      widget: 'table',
      data: [{ name: 'A', value: 1 }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-table')).not.toBeNull();
  });

  it('routes list to uw-table', async () => {
    const el = createElement({
      widget: 'list',
      data: [{ name: 'A' }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-table')).not.toBeNull();
  });

  it('routes form to uw-form', async () => {
    const el = createElement({
      widget: 'form',
      fields: [{ field: 'name' }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-form')).not.toBeNull();
  });

  it('routes confirm to uw-form', async () => {
    const el = createElement({
      widget: 'confirm',
      description: 'Are you sure?',
      actions: [{ label: 'Yes', action: 'confirm' }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-form')).not.toBeNull();
  });

  it('routes compose to uw-compose', async () => {
    const el = createElement({
      widget: 'compose',
      children: [{ widget: 'metric', data: { value: 1 } }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-compose')).not.toBeNull();
  });

  // ── Fallback ──

  it('renders fallback for unknown widget type', async () => {
    const el = createElement({ widget: 'unknown-type', data: { foo: 'bar' } });
    const shadow = await render(el);
    expect(shadow.querySelector('[part="fallback"]')).not.toBeNull();
  });

  it('renders JSON in fallback', async () => {
    const el = createElement({ widget: 'unknown-type', data: { foo: 'bar' } });
    const shadow = await render(el);
    const pre = shadow.querySelector('[part="json"]');
    expect(pre).not.toBeNull();
    expect(pre!.textContent).toContain('"foo"');
  });

  it('renders title in fallback when provided', async () => {
    const el = createElement({ widget: 'unknown-type', title: 'My Widget' });
    const shadow = await render(el);
    const label = shadow.querySelector('.fallback-label');
    expect(label).not.toBeNull();
    expect(label!.textContent).toBe('My Widget');
  });

  it('renders widget type in fallback when no title', async () => {
    const el = createElement({ widget: 'unknown-type', data: { foo: 1 } });
    const shadow = await render(el);
    const label = shadow.querySelector('.fallback-label');
    expect(label).not.toBeNull();
    expect(label!.textContent).toContain('unknown-type');
  });

  it('renders "Did you mean" hint for typos', async () => {
    const el = createElement({ widget: 'metrc', data: { value: 42 } });
    const shadow = await render(el);
    const hint = shadow.querySelector('.fallback-hint');
    expect(hint).not.toBeNull();
    expect(hint!.textContent).toContain('metric');
  });

  it('does not render hint for unrecognizable widget names', async () => {
    const el = createElement({ widget: 'xyzxyzxyz', data: { foo: 1 } });
    const shadow = await render(el);
    expect(shadow.querySelector('.fallback-hint')).toBeNull();
  });

  // ── chart.* fallback (uw-chart not loaded in core tests) ──

  it('renders fallback for chart.* when uw-chart is not loaded', async () => {
    const el = createElement({
      widget: 'chart.bar',
      data: [{ x: 'A', y: 1 }],
    });
    const shadow = await render(el);
    // uw-chart is not registered in core-only test env, falls through to fallback
    expect(shadow.querySelector('[part="fallback"]')).not.toBeNull();
  });

  // ── known widget whose entry point is not imported ──

  it('names the missing entry instead of showing the spec title as the label', async () => {
    const el = createElement({
      widget: 'chart.waterfall',
      title: 'Cost Breakdown',
      data: [{ x: 'A', y: 1 }],
    });
    const shadow = await render(el);
    const card = shadow.querySelector('[part="fallback"]')!;
    expect(card.getAttribute('data-missing-entry')).toBe('@iyulab/u-widgets/charts');
    expect(shadow.querySelector('.fallback-label')!.textContent).toBe('Widget module not loaded: chart.waterfall');
    expect(shadow.querySelector('.fallback-hint')!.textContent).toContain("import '@iyulab/u-widgets/charts'");
  });

  it('names the math entry for math', async () => {
    const el = createElement({ widget: 'math', data: { expression: 'E = mc^2' } });
    const shadow = await render(el);
    expect(shadow.querySelector('[part="fallback"]')!.getAttribute('data-missing-entry')).toBe('@iyulab/u-widgets/math');
  });

  it('warns once per widget type about an entry still missing after the grace', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.useFakeTimers();
    try {
      await render(createElement({ widget: 'chart.funnel', data: [{ x: 'A', y: 1 }] }));
      await render(createElement({ widget: 'chart.funnel', data: [{ x: 'B', y: 2 }] }));
      await render(createElement({ widget: 'chart.treemap', data: [{ x: 'A', y: 1 }] }));
      const lines = () => warn.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('needs import'));
      // A lazily imported entry may still be loading — nothing is said yet.
      expect(lines()).toEqual([]);
      vi.advanceTimersByTime(5000);
      expect(lines()).toEqual([
        `[@iyulab/u-widgets] u-widget: "chart.funnel" needs import '@iyulab/u-widgets/charts'`,
        `[@iyulab/u-widgets] u-widget: "chart.treemap" needs import '@iyulab/u-widgets/charts'`,
      ]);
    } finally {
      vi.useRealTimers();
      warn.mockRestore();
    }
  });

  it('keeps the generic fallback for an unknown chart type (a typo is not a missing entry)', async () => {
    const el = createElement({ widget: 'chart.barr', data: [{ x: 'A', y: 1 }] });
    const shadow = await render(el);
    expect(shadow.querySelector('[part="fallback"]')!.hasAttribute('data-missing-entry')).toBe(false);
    expect(shadow.querySelector('.fallback-hint')!.textContent).toContain('chart.bar');
  });

  it('suggests the catalog types the typo list used to miss', async () => {
    const shadow = await render(createElement({ widget: 'chart.histogrm', data: [1, 2, 3] }));
    expect(shadow.querySelector('.fallback-hint')!.textContent).toContain('chart.histogram');
  });

  it('renders the widget once its entry element is registered later (lazy import)', async () => {
    // 이 파일에서 uw-math 를 쓰는 마지막 테스트여야 한다 — 등록은 되돌릴 수 없다.
    const el = createElement({ widget: 'math', data: { expression: 'x' } });
    const shadow = await render(el);
    expect(shadow.querySelector('[part="fallback"]')).not.toBeNull();

    customElements.define('uw-math', class extends HTMLElement {});
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    expect(shadow.querySelector('uw-math')).not.toBeNull();
    expect(shadow.querySelector('[part="fallback"]')).toBeNull();
  });

  // ── JSON Attribute Parsing ──

  it('parses spec from JSON attribute', async () => {
    const el = document.createElement('u-widget') as UWidget;
    el.setAttribute('spec', '{"widget":"metric","data":{"value":99}}');
    document.body.appendChild(el);
    const shadow = await render(el);
    expect(shadow.querySelector('uw-metric')).not.toBeNull();
  });

  it('handles invalid JSON attribute gracefully', async () => {
    const el = document.createElement('u-widget') as UWidget;
    el.setAttribute('spec', 'not-json');
    document.body.appendChild(el);
    const shadow = await render(el);
    // Invalid JSON → null → slot
    expect(shadow.querySelector('slot')).not.toBeNull();
  });

  // ── Event Forwarding ──

  it('forwards u-widget-internal to u-widget-event', async () => {
    const el = createElement({ widget: 'metric', data: { value: 42 } });
    await render(el);

    const received: UWidgetEvent[] = [];
    // No cast: the global event map types `e` as CustomEvent<UWidgetEvent> (typecheck guards it).
    el.addEventListener('u-widget-event', (e) => {
      received.push(e.detail);
    });

    // Simulate internal event from child
    const internal = new CustomEvent('u-widget-internal', {
      detail: { type: 'select', widget: 'metric', data: { value: 42 } },
      bubbles: true,
      composed: true,
    });
    el.shadowRoot!.querySelector('uw-metric')!.dispatchEvent(internal);

    expect(received).toHaveLength(1);
    expect(received[0].type).toBe('select');
    expect(received[0].widget).toBe('metric');
  });

  it('stops propagation of internal events', async () => {
    const el = createElement({ widget: 'metric', data: { value: 42 } });
    await render(el);

    const internalSpy = vi.fn();
    document.body.addEventListener('u-widget-internal', internalSpy);

    const internal = new CustomEvent('u-widget-internal', {
      detail: { type: 'select', widget: 'metric' },
      bubbles: true,
      composed: true,
    });
    el.shadowRoot!.querySelector('uw-metric')!.dispatchEvent(internal);

    // Internal event should not reach document.body
    expect(internalSpy).not.toHaveBeenCalled();
    document.body.removeEventListener('u-widget-internal', internalSpy);
  });

  it('accepts theme="dark" attribute', async () => {
    const el = createElement({
      widget: 'metric',
      data: { value: 42, label: 'Test' },
    });
    el.setAttribute('theme', 'dark');
    await el.updateComplete;
    expect(el.getAttribute('theme')).toBe('dark');
  });

  it('accepts theme="light" attribute', async () => {
    const el = createElement({
      widget: 'metric',
      data: { value: 42, label: 'Test' },
    });
    el.setAttribute('theme', 'light');
    await el.updateComplete;
    expect(el.getAttribute('theme')).toBe('light');
  });

  it("draws the title from the title tokens, plain when a host sets none", () => {
    const css = ((customElements.get('u-widget') as any).styles as Array<{ cssText: string }>).map(s => s.cssText).join('');
    for (const token of ['title-display', 'title-width', 'title-bg', 'title-ink', 'title-pad', 'title-radius']) expect(css).toContain(`--u-widget-${token}`);
    expect(css).toContain('var(--u-widget-title-bg, transparent)');
    expect(css).toContain('var(--u-widget-title-pad, 0)');
  });

  it('has themeStyles in static styles', () => {
    // Verify the styles array includes theme tokens
    const styles = (customElements.get('u-widget') as any).styles;
    expect(Array.isArray(styles)).toBe(true);
    expect(styles.length).toBeGreaterThanOrEqual(2);
  });

  it('propagates locale attribute to sub-component spec', async () => {
    const el = createElement({
      widget: 'metric',
      data: { value: 42, label: 'Test' },
    });
    el.locale = 'ko';
    await el.updateComplete;

    const metric = el.shadowRoot!.querySelector('uw-metric') as any;
    expect(metric.spec.options?.locale).toBe('ko');
  });

  it('does not override spec-level locale with attribute', async () => {
    const el = createElement({
      widget: 'metric',
      data: { value: 42, label: 'Test' },
      options: { locale: 'ja' },
    });
    el.locale = 'ko';
    await el.updateComplete;

    const metric = el.shadowRoot!.querySelector('uw-metric') as any;
    expect(metric.spec.options?.locale).toBe('ja');
  });

  it('reflects locale attribute', async () => {
    const el = createElement({
      widget: 'metric',
      data: { value: 42, label: 'Test' },
    });
    el.locale = 'de';
    await el.updateComplete;
    expect(el.getAttribute('locale')).toBe('de');
  });

  // ── KV Routing ──

  it('routes kv to uw-kv', async () => {
    const el = createElement({
      widget: 'kv',
      data: { status: 'Active', plan: 'Pro' },
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-kv')).not.toBeNull();
  });

  // ── Code Routing ──

  it('routes code to uw-code', async () => {
    const el = createElement({
      widget: 'code',
      data: { content: 'const x = 42;', language: 'javascript' },
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-code')).not.toBeNull();
  });

  // ── Citation Routing ──

  it('routes citation to uw-citation', async () => {
    const el = createElement({
      widget: 'citation',
      data: [{ title: 'Test Source', url: 'https://example.com' }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-citation')).not.toBeNull();
  });

  // ── Status Routing ──

  it('routes status to uw-status', async () => {
    const el = createElement({
      widget: 'status',
      data: [{ label: 'API', value: 'Up', tone: 'ok' }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-status')).not.toBeNull();
  });

  // ── Steps Routing ──

  it('routes steps to uw-steps', async () => {
    const el = createElement({
      widget: 'steps',
      data: [{ label: 'Step 1', status: 'done' }, { label: 'Step 2', status: 'active' }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-steps')).not.toBeNull();
  });

  // ── Rating Routing ──

  it('routes rating to uw-rating', async () => {
    const el = createElement({
      widget: 'rating',
      data: { value: 4.5 },
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-rating')).not.toBeNull();
  });

  it('routes video to uw-video', async () => {
    const el = createElement({
      widget: 'video',
      data: { src: 'https://example.com/video.mp4' },
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-video')).not.toBeNull();
  });

  it('routes gallery to uw-gallery', async () => {
    const el = createElement({
      widget: 'gallery',
      data: [{ src: 'https://example.com/1.jpg' }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('uw-gallery')).not.toBeNull();
  });

  // ── Actions Widget ──

  it('renders actions widget as button group', async () => {
    const el = createElement({
      widget: 'actions',
      actions: [
        { label: 'Analyze', action: 'analyze' },
        { label: 'Export', action: 'export', style: 'primary' },
      ],
    });
    const shadow = await render(el);
    const group = shadow.querySelector('.actions-widget');
    expect(group).not.toBeNull();
    const buttons = shadow.querySelectorAll('.actions-widget button');
    expect(buttons).toHaveLength(2);
    expect(buttons[0].textContent).toBe('Analyze');
    expect(buttons[1].textContent).toBe('Export');
    expect(buttons[1].getAttribute('data-style')).toBe('primary');
  });

  it('actions widget has role="group" and aria-label', async () => {
    const el = createElement({
      widget: 'actions',
      title: 'Quick Actions',
      actions: [{ label: 'Go', action: 'go' }],
    });
    const shadow = await render(el);
    const group = shadow.querySelector('.actions-widget');
    expect(group?.getAttribute('role')).toBe('group');
    expect(group?.getAttribute('aria-label')).toBe('Quick Actions');
  });

  it('actions widget dispatches u-widget-event on click', async () => {
    const el = createElement({
      widget: 'actions',
      actions: [{ label: 'Run', action: 'run_report' }],
    });
    const shadow = await render(el);

    const received: UWidgetEvent[] = [];
    el.addEventListener('u-widget-event', (e) => {
      received.push(e.detail);
    });

    const btn = shadow.querySelector('.actions-widget button') as HTMLButtonElement;
    btn.click();

    expect(received).toHaveLength(1);
    expect(received[0].type).toBe('action');
    expect(received[0].action).toBe('run_report');
    expect(received[0].widget).toBe('actions');
  });

  it('an answered actions widget sends nothing and shows the action taken as pressed', async () => {
    const el = createElement({
      widget: 'actions',
      actions: [{ label: 'Yes', action: 'yes' }, { label: 'No', action: 'no' }],
      options: { interactive: false, chosen: 'no' },
    });
    const shadow = await render(el);
    const received: UWidgetEvent[] = [];
    el.addEventListener('u-widget-event', (e) => received.push(e.detail));
    const buttons = Array.from(shadow.querySelectorAll('.actions-widget button')) as HTMLButtonElement[];
    for (const b of buttons) b.click();
    expect(received).toHaveLength(0);
    expect(buttons.map((b) => [b.disabled, b.getAttribute('aria-pressed')])).toEqual([[true, 'false'], [true, 'true']]);
  });

  it('actions widget renders nothing with empty actions', async () => {
    const el = createElement({
      widget: 'actions',
      actions: [],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('.actions-widget')).toBeNull();
  });

  // ── Divider Widget ──

  it('renders divider with separator role', async () => {
    const el = createElement({ widget: 'divider' });
    const shadow = await render(el);
    const divider = shadow.querySelector('[role="separator"]');
    expect(divider).not.toBeNull();
    expect(divider?.classList.contains('divider')).toBe(true);
  });

  it('renders divider with label', async () => {
    const el = createElement({
      widget: 'divider',
      options: { label: 'Section' },
    });
    const shadow = await render(el);
    const divider = shadow.querySelector('[role="separator"]');
    expect(divider?.textContent?.trim()).toBe('Section');
  });

  it('renders divider with spacing class', async () => {
    const el = createElement({
      widget: 'divider',
      options: { spacing: 'large' },
    });
    const shadow = await render(el);
    const divider = shadow.querySelector('.divider');
    expect(divider?.classList.contains('divider-spacing-large')).toBe(true);
  });

  // ── Header Widget ──

  it('renders header with heading role', async () => {
    const el = createElement({
      widget: 'header',
      data: { text: 'Dashboard' },
    });
    const shadow = await render(el);
    const header = shadow.querySelector('uw-header')?.shadowRoot?.querySelector('[role="heading"]');
    expect(header).not.toBeNull();
    expect(header?.textContent?.trim()).toBe('Dashboard');
  });

  it('renders header with correct level attribute', async () => {
    const el = createElement({
      widget: 'header',
      data: { text: 'Title', level: 1 },
    });
    const shadow = await render(el);
    const header = shadow.querySelector('uw-header')?.shadowRoot?.querySelector('[role="heading"]');
    expect(header?.getAttribute('aria-level')).toBe('1');
    expect(header?.getAttribute('data-level')).toBe('1');
  });

  it('header defaults to level 2', async () => {
    const el = createElement({
      widget: 'header',
      data: { text: 'Subtitle' },
    });
    const shadow = await render(el);
    const header = shadow.querySelector('uw-header')?.shadowRoot?.querySelector('[role="heading"]');
    expect(header?.getAttribute('aria-level')).toBe('2');
  });

  it('header renders nothing when no text', async () => {
    const el = createElement({
      widget: 'header',
      data: {},
    });
    const shadow = await render(el);
    expect(shadow.querySelector('[role="heading"]')).toBeNull();
  });

  it('header falls back to title when no data.text', async () => {
    const el = createElement({
      widget: 'header',
      title: 'From Title',
      data: {},
    });
    const shadow = await render(el);
    const header = shadow.querySelector('uw-header')?.shadowRoot?.querySelector('[role="heading"]');
    expect(header?.textContent?.trim()).toBe('From Title');
  });

  // ── Global Actions ──

  it('renders global actions for non-form widgets', async () => {
    const el = createElement({
      widget: 'metric',
      data: { value: 42 },
      actions: [
        { label: 'Refresh', action: 'refresh' },
        { label: 'Export', action: 'export', style: 'primary' },
      ],
    });
    const shadow = await render(el);
    const actionBar = shadow.querySelector('.global-actions');
    expect(actionBar).not.toBeNull();
    const buttons = shadow.querySelectorAll('.global-actions button');
    expect(buttons).toHaveLength(2);
  });

  it('does not render global actions for form widgets', async () => {
    const el = createElement({
      widget: 'form',
      fields: [{ field: 'name' }],
      actions: [{ label: 'Submit', action: 'submit', style: 'primary' }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('.global-actions')).toBeNull();
  });

  it('does not render global actions for confirm widgets', async () => {
    const el = createElement({
      widget: 'confirm',
      description: 'Sure?',
      actions: [{ label: 'Yes', action: 'submit' }],
    });
    const shadow = await render(el);
    expect(shadow.querySelector('.global-actions')).toBeNull();
  });

  it('global action click dispatches u-widget-event', async () => {
    const el = createElement({
      widget: 'metric',
      data: { value: 42 },
      actions: [{ label: 'Refresh', action: 'refresh' }],
    });
    const shadow = await render(el);

    const received: UWidgetEvent[] = [];
    el.addEventListener('u-widget-event', (e) => {
      received.push(e.detail);
    });

    const btn = shadow.querySelector('.global-actions button') as HTMLButtonElement;
    btn.click();

    expect(received).toHaveLength(1);
    expect(received[0].type).toBe('action');
    expect(received[0].action).toBe('refresh');
    expect(received[0].widget).toBe('metric');
  });

  it('global action with navigate opens new window', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const el = createElement({
      widget: 'metric',
      data: { value: 42 },
      actions: [{ label: 'Docs', action: 'navigate', url: 'https://example.com' }],
    });
    const shadow = await render(el);

    const btn = shadow.querySelector('.global-actions button') as HTMLButtonElement;
    btn.click();

    expect(openSpy).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener');
    openSpy.mockRestore();
  });

  it('a script URL is neither opened by navigate nor handed to the host by another action', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const el = createElement({
      widget: 'metric',
      data: { value: 42 },
      actions: [
        { label: 'Go', action: 'navigate', url: 'javascript:alert(1)' },
        { label: 'Hidden', action: 'navigate', url: '\u0001javascript:alert(1)' },
        { label: 'Other', action: 'preview', url: 'javascript:alert(1)' },
      ],
    });
    const received: { action: string; data?: unknown }[] = [];
    el.addEventListener('u-widget-event', (e) => received.push((e as CustomEvent).detail));
    const shadow = await render(el);
    shadow.querySelectorAll<HTMLButtonElement>('.global-actions button').forEach((b) => b.click());

    expect(openSpy).not.toHaveBeenCalled();
    expect(received.map(({ action, data }) => [action, data])).toEqual([['preview', undefined]]);
    openSpy.mockRestore();
  });

  it('disabled action button has disabled attribute', async () => {
    const el = createElement({
      widget: 'metric',
      data: { value: 42 },
      actions: [{ label: 'Disabled', action: 'noop', disabled: true }],
    });
    const shadow = await render(el);
    const btn = shadow.querySelector('.global-actions button') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });
});

describe('u-widget inside another element\'s shadow root', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('data-theme');
  });

  it('follows the page theme — the page-wide sync cannot reach it by querySelectorAll', async () => {
    installGlobalThemeSync();
    document.documentElement.setAttribute('data-theme', 'dark');
    const host = document.createElement('div');
    document.body.appendChild(host);
    const el = document.createElement('u-widget') as UWidget;
    el.spec = { widget: 'metric', data: { value: 1.8 } } as unknown as UWidget['spec'];
    host.attachShadow({ mode: 'open' }).appendChild(el);

    expect(el.getAttribute('theme')).toBe('dark');

    document.documentElement.setAttribute('data-theme', 'light');
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(el.getAttribute('theme')).toBe('light');

    // a widget that left is no longer written to
    el.remove();
    document.documentElement.setAttribute('data-theme', 'dark');
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(el.getAttribute('theme')).toBe('light');

    document.documentElement.removeAttribute('data-theme');
  });
});

describe('u-widget — the line under the title', () => {
  const draw = async (spec: Record<string, unknown>) => {
    const el = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
    el.spec = spec;
    document.body.appendChild(el);
    await el.updateComplete;
    return el.shadowRoot!;
  };
  const rows = [{ label: 'A', value: 1 }];

  it('draws the description after the title, in the frame when there is one', async () => {
    const root = await draw({ widget: 'bar-list', title: 'Output', description: 'June, tonnes', data: rows, options: { frame: 'well' } });
    const title = root.querySelector('[data-frame] > [part="title"]')!;
    expect(title.nextElementSibling?.getAttribute('part')).toBe('description');
    expect(title.nextElementSibling?.textContent).toBe('June, tonnes');
  });

  it('draws it without a title, and on a compose', async () => {
    expect((await draw({ widget: 'bar-list', description: 'June', data: rows })).querySelector('[part="description"]')?.textContent).toBe('June');
    const compose = (await draw({ widget: 'compose', title: 'Plant', description: 'June', children: [{ widget: 'bar-list', data: rows }] })).querySelector('uw-compose')!;
    await (compose as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    expect(compose.shadowRoot!.querySelectorAll('[part="description"]')).toHaveLength(1);
  });

  it('NEGATIVE: a confirm keeps its own one, and none is drawn when none is given', async () => {
    const confirm = await draw({ widget: 'confirm', title: 'Delete?', description: 'It is gone for good', actions: [] });
    expect(confirm.querySelector(':scope > [part="description"]')).toBeNull();
    expect((await draw({ widget: 'bar-list', title: 'Output', data: rows })).querySelector('[part="description"]')).toBeNull();
  });
});
