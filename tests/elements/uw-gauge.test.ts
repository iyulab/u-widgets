import { describe, it, expect, beforeEach } from 'vitest';
import '../../src/elements/uw-gauge.js';
import type { UwGauge } from '../../src/elements/uw-gauge.js';

function createElement(spec: Record<string, unknown>): UwGauge {
  const el = document.createElement('uw-gauge') as UwGauge;
  el.spec = spec as unknown as UwGauge['spec'];
  document.body.appendChild(el);
  return el;
}

async function render(el: UwGauge) {
  await el.updateComplete;
  return el.shadowRoot!;
}

describe('uw-gauge', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  // No reading is not a reading of zero: the scale is drawn, nothing on it, and assistive technology is told no number.
  describe('without a value', () => {
    const missing = [undefined, null, '', 'n/a'];

    it.each(['arc', 'segments', 'vertical', 'tank', 'thermometer'])('draws a %s gauge as an empty scale and writes —', async (form) => {
      for (const value of missing) {
        const shadow = await render(createElement({ widget: 'gauge', title: 'Cold room', data: { value }, options: { form, unit: '°C', thresholds: [{ to: 10, label: 'Cold' }] } }));
        const gauge = shadow.querySelector('.gauge-container')!;
        expect(shadow.querySelector('[part="value"]')!.textContent).toContain('—');
        expect(shadow.querySelector('.gauge-level')).toBeNull();
        const fill = shadow.querySelector('.gauge-fill');
        expect(fill === null || fill.getAttribute('stroke') === 'none').toBe(true);
        expect(gauge.textContent).not.toContain('Cold');
        expect(gauge.getAttribute('role')).toBe('img');
        expect(gauge.hasAttribute('aria-valuenow')).toBe(false);
        expect(gauge.getAttribute('aria-label')).toBe('Cold room: —°C');
      }
    });

    it('draws a progress bar empty, with — and no percentage', async () => {
      for (const value of missing) {
        const shadow = await render(createElement({ widget: 'progress', data: { value }, options: { unit: ' GB' } }));
        const bar = shadow.querySelector('[role="progressbar"]')!;
        expect(bar.hasAttribute('aria-valuenow')).toBe(false);
        expect(bar.getAttribute('aria-valuetext')).toBe('— GB');
        expect(shadow.querySelector('.progress-info')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('— GB');
      }
    });

    it('still draws a zero as a reading', async () => {
      const shadow = await render(createElement({ widget: 'gauge', data: { value: 0 } }));
      expect(shadow.querySelector('[role="meter"]')!.getAttribute('aria-valuenow')).toBe('0');
      expect(shadow.querySelector('.gauge-value')!.textContent).toBe('0');
    });
  });

  describe('gauge widget', () => {
    it('renders gauge container with SVG', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 73 },
        options: { min: 0, max: 100, unit: '%' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.gauge-container')).not.toBeNull();
      expect(shadow.querySelector('svg')).not.toBeNull();
    });

    it('displays the value as SVG text, so it scales with the arc', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 73 },
        options: { min: 0, max: 100 },
      });
      const shadow = await render(el);
      const valueEl = shadow.querySelector('svg .gauge-value');
      expect(valueEl?.textContent).toBe('73');
    });

    it('displays unit', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 42 },
        options: { min: 0, max: 100, unit: '%' },
      });
      const shadow = await render(el);
      const unit = shadow.querySelector('.gauge-unit');
      expect(unit?.textContent).toBe('%');
    });

    it('hides unit when not specified', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 42 },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.gauge-unit')).toBeNull();
    });

    it('renders track path', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 73 },
        options: { min: 0, max: 100 },
      });
      const shadow = await render(el);
      const track = shadow.querySelector('.gauge-track');
      expect(track).not.toBeNull();
      expect(track?.getAttribute('d')).toContain('M');
    });

    it('renders fill path with threshold color', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 73 },
        options: {
          min: 0,
          max: 100,
          thresholds: [
            { to: 60, color: 'green' },
            { to: 80, color: 'yellow' },
            { to: 100, color: 'red' },
          ],
        },
      });
      const shadow = await render(el);
      const fill = shadow.querySelector('.gauge-fill');
      expect(fill).not.toBeNull();
      expect(fill?.getAttribute('stroke')).toBe('#eab308');
    });

    it('uses red for high value', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 95 },
        options: {
          min: 0,
          max: 100,
          thresholds: [
            { to: 60, color: 'green' },
            { to: 80, color: 'yellow' },
            { to: 100, color: 'red' },
          ],
        },
      });
      const shadow = await render(el);
      const fill = shadow.querySelector('.gauge-fill');
      expect(fill?.getAttribute('stroke')).toBe('#dc2626');
    });

    it('handles zero value (fill path has stroke="none")', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 0 },
        options: { min: 0, max: 100 },
      });
      const shadow = await render(el);
      const fill = shadow.querySelector('.gauge-fill');
      expect(fill).not.toBeNull();
      expect(fill?.getAttribute('stroke')).toBe('none');
      expect(shadow.querySelector('.gauge-track')).not.toBeNull();
    });

    it('renders nothing when no data', async () => {
      const el = createElement({ widget: 'gauge' });
      const shadow = await render(el);
      expect(shadow.querySelector('.gauge-container')).toBeNull();
    });

    it('has role="meter" with ARIA attributes', async () => {
      const el = createElement({
        widget: 'gauge',
        title: 'CPU Usage',
        data: { value: 73 },
        options: { min: 0, max: 100, unit: '%' },
      });
      const shadow = await render(el);
      const container = shadow.querySelector('.gauge-container');
      expect(container?.getAttribute('role')).toBe('meter');
      expect(container?.getAttribute('aria-valuenow')).toBe('73');
      expect(container?.getAttribute('aria-valuemin')).toBe('0');
      expect(container?.getAttribute('aria-valuemax')).toBe('100');
      expect(container?.getAttribute('aria-label')).toBe('CPU Usage');
      expect(container?.getAttribute('aria-valuetext')).toBe('73%');
    });

    it('displays active threshold label as subtitle', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 73 },
        options: {
          min: 0, max: 100,
          thresholds: [
            { to: 30, color: '#ef4444', label: 'Poor' },
            { to: 70, color: '#f59e0b', label: 'Fair' },
            { to: 100, color: '#22c55e', label: 'Good' },
          ],
        },
      });
      const shadow = await render(el);
      const subtitle = shadow.querySelector('.gauge-subtitle');
      expect(subtitle?.textContent).toBe('Good');
      expect(subtitle?.getAttribute('fill')).toBe('#22c55e');
    });

    it('displays static subtitle from options', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 50 },
        options: { min: 0, max: 100, subtitle: 'Normal' },
      });
      const shadow = await render(el);
      const subtitle = shadow.querySelector('.gauge-subtitle');
      expect(subtitle?.textContent).toBe('Normal');
    });

    it('static subtitle takes priority over threshold label', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 73 },
        options: {
          min: 0, max: 100,
          subtitle: 'Override',
          thresholds: [
            { to: 50, color: '#ef4444', label: 'Low' },
            { to: 100, color: '#22c55e', label: 'High' },
          ],
        },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.gauge-subtitle')?.textContent).toBe('Override');
    });

    it('hides subtitle when no labels and no subtitle option', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 73 },
        options: {
          min: 0, max: 100,
          thresholds: [
            { to: 50, color: '#ef4444' },
            { to: 100, color: '#22c55e' },
          ],
        },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.gauge-subtitle')).toBeNull();
    });

    it('includes active label in aria-valuetext', async () => {
      const el = createElement({
        widget: 'gauge',
        title: 'Battery',
        data: { value: 85 },
        options: {
          min: 0, max: 100, unit: '%',
          thresholds: [
            { to: 30, color: '#ef4444', label: 'Replace' },
            { to: 70, color: '#f59e0b', label: 'Degraded' },
            { to: 100, color: '#22c55e', label: 'Healthy' },
          ],
        },
      });
      const shadow = await render(el);
      const container = shadow.querySelector('.gauge-container');
      expect(container?.getAttribute('aria-valuetext')).toBe('85% Healthy');
    });

    // The ellipsis needs text measurement, which happy-dom lacks — see tests/browser/gauge-fit.browser.test.ts.
    it('keeps the full label when text cannot be measured', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 85 },
        options: {
          min: 0, max: 100,
          thresholds: [
            { to: 100, color: '#22c55e', label: 'Excellent Working Condition Status' },
          ],
        },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.gauge-subtitle')?.textContent).toBe('Excellent Working Condition Status');
    });

    it('hides SVG from screen readers', async () => {
      const el = createElement({
        widget: 'gauge',
        data: { value: 50 },
        options: { min: 0, max: 100 },
      });
      const shadow = await render(el);
      const svg = shadow.querySelector('svg');
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.getAttribute('role')).toBe('presentation');
    });
  });

  describe('progress widget', () => {
    it('renders progress bar', async () => {
      const el = createElement({
        widget: 'progress',
        data: { value: 65, max: 100 },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.progress-bar-track')).not.toBeNull();
    });

    it('renders correct percentage width', async () => {
      const el = createElement({
        widget: 'progress',
        data: { value: 65, max: 100 },
      });
      const shadow = await render(el);
      const fill = shadow.querySelector('.progress-bar-fill') as HTMLElement;
      expect(fill.style.width).toBe('65%');
    });

    it('shows value and percentage', async () => {
      const el = createElement({
        widget: 'progress',
        data: { value: 65, max: 100 },
      });
      const shadow = await render(el);
      const info = shadow.querySelector('.progress-info');
      expect(info?.textContent).toContain('65');
    });

    it('supports custom label with {value} template', async () => {
      const el = createElement({
        widget: 'progress',
        data: { value: 65, max: 100 },
        options: { label: '{value}%' },
      });
      const shadow = await render(el);
      const info = shadow.querySelector('.progress-info');
      expect(info?.textContent).toContain('65%');
    });

    it('runs the bar from options.min, and says so to a screen reader', async () => {
      const el = createElement({
        widget: 'progress',
        data: { value: 60 },
        options: { min: 20, max: 100 },
      });
      const shadow = await render(el);
      const fill = shadow.querySelector('.progress-bar-fill') as HTMLElement;
      expect(fill.style.width).toBe('50%');
      expect(shadow.querySelector('[role="progressbar"]')?.getAttribute('aria-valuemin')).toBe('20');
    });

    it('writes options.unit after the value, also in a {value} label template', async () => {
      const plain = await render(createElement({ widget: 'progress', data: { value: 65 }, options: { unit: 'kg' } }));
      expect(plain.querySelector('.progress-info span')?.textContent).toBe('65kg');
      const templated = await render(createElement({ widget: 'progress', data: { value: 65 }, options: { unit: 'kg', label: 'now {value}' } }));
      expect(templated.querySelector('.progress-info span')?.textContent).toBe('now 65kg');
    });

    it('clamps percentage to 0-100', async () => {
      const el = createElement({
        widget: 'progress',
        data: { value: 150, max: 100 },
      });
      const shadow = await render(el);
      const fill = shadow.querySelector('.progress-bar-fill') as HTMLElement;
      expect(fill.style.width).toBe('100%');
    });

    it('applies threshold color to progress fill', async () => {
      const el = createElement({
        widget: 'progress',
        data: { value: 90, max: 100 },
        options: {
          thresholds: [
            { to: 50, color: 'green' },
            { to: 80, color: 'yellow' },
            { to: 100, color: 'red' },
          ],
        },
      });
      const shadow = await render(el);
      const fill = shadow.querySelector('.progress-bar-fill') as HTMLElement;
      expect(fill.style.background).toBe('#dc2626');
    });

    it('has role="progressbar" with ARIA attributes', async () => {
      const el = createElement({
        widget: 'progress',
        title: 'Upload',
        data: { value: 65, max: 100 },
      });
      const shadow = await render(el);
      const container = shadow.querySelector('.progress-container');
      expect(container?.getAttribute('role')).toBe('progressbar');
      expect(container?.getAttribute('aria-valuenow')).toBe('65');
      expect(container?.getAttribute('aria-valuemin')).toBe('0');
      expect(container?.getAttribute('aria-valuemax')).toBe('100');
      expect(container?.getAttribute('aria-label')).toBe('Upload');
    });
  });

  describe('container query', () => {
    it('declares container: uw-gauge / inline-size on :host', () => {
      const styles = (customElements.get('uw-gauge') as unknown as { styles: { cssText: string } }).styles;
      const text = typeof styles === 'string' ? styles : Array.isArray(styles) ? styles.map((s: { cssText: string }) => s.cssText).join('') : styles.cssText;
      expect(text).toContain('container:');
      expect(text).toContain('uw-gauge');
      expect(text).toContain('inline-size');
    });
  });
});

describe('uw-gauge — value in the widget locale (#1426 class)', () => {
  beforeEach(() => { document.body.innerHTML = ''; });
  const valueText = (shadow: ShadowRoot) => shadow.querySelector('.gauge-value')!.textContent;

  it('🔴shows the value in options.locale — a German page reads 79,17', async () => {
    const el = createElement({ widget: 'gauge', data: { value: 79.17 }, options: { locale: 'de' } });
    const shadow = await render(el);
    expect(valueText(shadow)).toBe('79,17');
    expect(shadow.querySelector('[role="meter"]')!.getAttribute('aria-valuetext')).toBe('79,17');
    expect(shadow.querySelector('[role="meter"]')!.getAttribute('aria-valuenow')).toBe('79.17');
  });

  it('🔴takes a format with fixed decimals', async () => {
    const el = createElement({ widget: 'gauge', data: { value: 1.3 }, options: { locale: 'de', format: 'number:2', max: 2 } });
    expect(valueText(await render(el))).toBe('1,30');
  });

  it('🔴a progress label {value} is formatted the same way', async () => {
    const el = createElement({ widget: 'progress', data: { value: 0.5 }, options: { locale: 'de', label: '{value} / 1', max: 1 } });
    const shadow = await render(el);
    expect(shadow.querySelector('.progress-info span')!.textContent).toBe('0,5 / 1');
  });

  it('NEGATIVE — an English page keeps the dot', async () => {
    const el = createElement({ widget: 'gauge', data: { value: 79.17 }, options: { locale: 'en' } });
    expect(valueText(await render(el))).toBe('79.17');
  });
});

describe('uw-gauge — forms, band, marks and tone', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  const gauge = (options: Record<string, unknown>, data: Record<string, unknown> = { value: 60 }) =>
    render(createElement({ widget: 'gauge', data, options }));

  it('draws a level for vertical, tank and thermometer — the same meter, the reading above it', async () => {
    for (const form of ['vertical', 'tank', 'thermometer']) {
      const shadow = await gauge({ form, unit: '%' });
      const container = shadow.querySelector('.gauge-container')!;
      expect(container.getAttribute('data-form')).toBe(form);
      expect(container.getAttribute('role')).toBe('meter');
      expect(container.getAttribute('aria-valuetext')).toBe('60%');
      expect(shadow.querySelector('.gauge-level-value')?.textContent).toContain('60');
      expect(shadow.querySelector('.gauge-level')).not.toBeNull();
      expect(shadow.querySelector('.gauge-track')).toBeNull();
    }
  });

  it('raises a vertical level to its fraction of the scale', async () => {
    const shadow = await gauge({ form: 'vertical', min: 0, max: 200 }, { value: 50 });
    const level = shadow.querySelector('[part="level"]')!;
    // The column runs from y 54 to 194: a quarter of it is 35 high.
    expect(Number(level.getAttribute('height'))).toBeCloseTo(35);
  });

  it('falls back to the arc for an unknown form', async () => {
    const shadow = await gauge({ form: 'dial' });
    expect(shadow.querySelector('.gauge-container')?.getAttribute('data-form')).toBe('arc');
    expect(shadow.querySelector('.gauge-track')).not.toBeNull();
  });

  it('draws the band beside the scale, a lone lo running to the top', async () => {
    const level = await gauge({ form: 'vertical', min: 0, max: 100, band: { lo: 50 } });
    const line = level.querySelector('[part="band"]')!;
    expect([Number(line.getAttribute('y1')), Number(line.getAttribute('y2'))]).toEqual([54, 124]);
    expect((await gauge({ band: { lo: 20, hi: 80 } })).querySelector('path.gauge-band')).not.toBeNull();
    expect((await gauge({ band: { lo: 80, hi: 20 } })).querySelector('[part="band"]')).toBeNull();
    expect((await gauge({ band: {} })).querySelector('[part="band"]')).toBeNull();
  });

  it('draws the marks with their labels, widening the arc to hold them', async () => {
    const arc = await gauge({ marks: [{ at: 90, label: 'Trip' }, { at: 10 }, { label: 'no place' }] });
    expect(arc.querySelectorAll('[part="mark"]')).toHaveLength(2);
    expect([...arc.querySelectorAll('.gauge-mark')].map(t => t.textContent)).toEqual(['Trip']);
    expect(arc.querySelector('svg')?.getAttribute('viewBox')).toBe('-18 -14 236 182');
    const plain = await gauge({});
    expect(plain.querySelector('svg')?.getAttribute('viewBox')).toBe('0 6 200 146');
    const tank = await gauge({ form: 'tank', marks: [{ at: 80, label: 'High' }] });
    expect(tank.querySelector('.gauge-mark')?.textContent).toBe('High');
  });

  it('takes its colour from data.tone over the thresholds, and from a threshold tone', async () => {
    const thresholds = [{ to: 50, color: 'green' }, { to: 100, tone: 'alarm', label: 'Hot' }];
    const byStep = await gauge({ thresholds }, { value: 70 });
    expect(byStep.querySelector('.gauge-fill')?.getAttribute('stroke')).toBe('var(--u-widget-tone-alarm)');
    const byData = await gauge({ thresholds }, { value: 70, tone: 'watch' });
    expect(byData.querySelector('.gauge-fill')?.getAttribute('stroke')).toBe('var(--u-widget-tone-watch)');
    const level = await gauge({ form: 'tank', thresholds }, { value: 20 });
    expect(level.querySelector('[part="level"]')?.getAttribute('fill')).toBe('#16a34a');
  });

  it('takes the scale from the data when the data gives it — in every form, as the progress bar does', async () => {
    const arc = async (options: Record<string, unknown>, data: Record<string, unknown>) =>
      (await gauge(options, data)).querySelector('.gauge-fill')?.getAttribute('stroke-dasharray');
    // A capacity the source gives is the arc's end, as if the options had said so.
    expect(await arc({}, { value: 630, max: 1260 })).toBe(await arc({ max: 1260 }, { value: 630 }));
    expect(await arc({}, { value: 630, max: 1260 })).not.toBe(await arc({}, { value: 630 }));
    // The data wins over the options; the options stand where the data gives nothing.
    const scale = async (options: Record<string, unknown>, data: Record<string, unknown>, form = 'arc') => {
      const meter = (await gauge({ form, ...options }, data)).querySelector('.gauge-container');
      return [meter?.getAttribute('aria-valuemin'), meter?.getAttribute('aria-valuemax')];
    };
    expect(await scale({ min: 0, max: 100 }, { value: 5, min: -20, max: 40 })).toEqual(['-20', '40']);
    expect(await scale({ min: -5, max: 15 }, { value: 5 })).toEqual(['-5', '15']);
    expect(await scale({ min: -5, max: 15 }, { value: 5, max: 30 })).toEqual(['-5', '30']);
    for (const form of ['vertical', 'tank', 'thermometer']) expect(await scale({}, { value: 5, max: 40 }, form)).toEqual(['0', '40']);
    // A text that reads as a number counts; what does not is not a scale.
    expect(await scale({}, { value: 5, max: '1260' })).toEqual(['0', '1260']);
    expect(await scale({ max: 50 }, { value: 5, max: 'many' })).toEqual(['0', '50']);
    expect(await scale({ max: 50 }, { value: 5, max: null })).toEqual(['0', '50']);
    expect(await scale({ max: 50 }, { value: 5, max: '' })).toEqual(['0', '50']);
    expect(await scale({ max: 50 }, { value: 5, max: true })).toEqual(['0', '50']);
  });

  it('gives progress the same scale — the data first, then the options', async () => {
    const fill = async (options: Record<string, unknown>, data: Record<string, unknown>) =>
      ((await render(createElement({ widget: 'progress', data, options }))).querySelector('.progress-bar-fill') as HTMLElement).style.width;
    expect(await fill({ max: 200 }, { value: 50 })).toBe('25%');
    expect(await fill({ max: 200 }, { value: 50, max: 100 })).toBe('50%');
    expect(await fill({}, { value: 50 })).toBe('50%');
  });

  it('gives progress a threshold tone too', async () => {
    const shadow = await render(createElement({ widget: 'progress', data: { value: 90 }, options: { thresholds: [{ to: 100, tone: 'warn' }] } }));
    expect((shadow.querySelector('.progress-bar-fill') as HTMLElement).style.background).toBe('var(--u-widget-tone-warn)');
  });
});
