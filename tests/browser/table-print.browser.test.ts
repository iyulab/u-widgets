import { afterEach, describe, expect, it } from 'vitest';
import '../../src/index.js';

const rows = Array.from({ length: 31 }, (_, i) => ({ no: i + 1, name: `row ${i + 1}` }));

async function mount(data: object[], options: object) {
  const host = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<boolean> };
  host.spec = { widget: 'table', data, options };
  document.body.append(host);
  await host.updateComplete;
  await expect.poll(() => host.shadowRoot!.querySelector('uw-table')?.shadowRoot?.querySelector('tbody tr')).toBeTruthy();
  const root = host.shadowRoot!.querySelector('uw-table')!.shadowRoot!;
  return { host, root, numbers: () => [...root.querySelectorAll('tbody tr')].map((tr) => Number(tr.querySelector('td')!.textContent!.replace(/\D/g, ''))) };
}

/** The browser takes the page right after `beforeprint`: nothing may wait for a frame or a promise. */
describe('a paged table on paper', () => {
  afterEach(() => { window.dispatchEvent(new Event('afterprint')); document.body.innerHTML = ''; });

  it('has every row, sorted as on screen, and no page buttons — then the page that was on screen again', async () => {
    const { root, numbers } = await mount(rows, { pageSize: 20 });
    const head = root.querySelector('th')!;
    head.click();
    await expect.poll(() => head.getAttribute('aria-sort')).toBe('ascending');
    head.click();
    await expect.poll(() => numbers()[0]).toBe(31);
    window.dispatchEvent(new Event('beforeprint'));
    expect(numbers()).toEqual(rows.map((r) => r.no).reverse());
    expect(root.querySelector('[part=pagination]')).toBeNull();
    expect(root.querySelector('[part=more]')).toBeNull();
    window.dispatchEvent(new Event('afterprint'));
    await expect.poll(() => numbers().length).toBe(20);
    expect(root.querySelector('[part=pagination]')).not.toBeNull();
  });

  it('says how many rows are left out of a very long one', async () => {
    const { root, numbers } = await mount(Array.from({ length: 2100 }, (_, i) => ({ no: i })), {});
    window.dispatchEvent(new Event('beforeprint'));
    expect(numbers()).toHaveLength(2000);
    expect(root.querySelector('[part=more]')!.textContent).toContain('100');
  });

  it('leaves a table without pages as it is', async () => {
    const { root, numbers } = await mount(rows, { maxItems: 5 });
    window.dispatchEvent(new Event('beforeprint'));
    expect(numbers()).toHaveLength(5);
    expect(root.querySelector('[part=more]')!.textContent).toContain('26');
  });
});
