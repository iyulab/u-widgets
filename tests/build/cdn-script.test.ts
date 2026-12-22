import { describe, it, expect, vi } from 'vitest';
import { build } from 'vite';

// The built script itself, run as a page runs it: what it needs from the page is decided by the bundler's
// `globals`, which no source test reads.
async function cdnScript(): Promise<string> {
  const built = await build({ configFile: 'vite.cdn.config.ts', logLevel: 'error', build: { write: false, sourcemap: false } });
  const [{ output }] = built as { output: { fileName: string; code?: string }[] }[];
  return output.find((f) => f.fileName === 'u-widgets.global.js')!.code!;
}

type Widget = HTMLElement & { spec: unknown };

describe('u-widgets.global.js on a page without echarts', () => {
  it('draws the other widgets; a chart names the missing script', async () => {
    expect('echarts' in globalThis).toBe(false);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    new Function(await cdnScript())();

    const metric = document.createElement('u-widget') as Widget;
    metric.spec = { widget: 'metric', data: { value: 42 } };
    const chart = document.createElement('u-widget') as Widget;
    chart.spec = { widget: 'chart.bar', data: [{ name: 'A', value: 1 }] };
    document.body.append(metric, chart);
    await vi.waitFor(() => expect(metric.shadowRoot?.querySelector('uw-metric')?.shadowRoot?.textContent).toContain('42'));
    await vi.waitFor(() => expect(warn.mock.calls.flat().join('\n')).toContain('load the echarts script before'));
  }, 60_000);
});
