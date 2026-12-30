// A table wider than its place is cut through a letter where scrollbars hide at rest, with no sign that it scrolls. The edge
// with more behind it is marked and fades; the mark goes at that end, and a table that fits has none.
import { afterEach, describe, expect, it } from 'vitest';
import '../../src/elements/u-widget.js';

type Up = HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
afterEach(() => { document.body.innerHTML = ''; });

const columns = ['Customer', 'Region', 'Amount', 'Due date', 'Owner', 'Remarks'].map((label) => ({ field: label, label }));
const row = Object.fromEntries(columns.map((c) => [c.field, `${c.label} value`]));

async function mount(width: number, dir = 'ltr', cols = columns) {
  const w = document.createElement('u-widget') as Up;
  w.dir = dir;
  w.style.cssText = `display: block; width: ${width}px`;
  w.spec = { widget: 'table', data: [row], mapping: { columns: cols } };
  document.body.append(w);
  await expect.poll(() => w.shadowRoot?.querySelector('uw-table')?.shadowRoot?.querySelector('.table-wrapper')).toBeTruthy();
  const at = () => w.shadowRoot!.querySelector('uw-table')!.shadowRoot!.querySelector<HTMLElement>('.table-wrapper')!;
  return { w, box: at(), sides: () => ['left', 'right'].filter((s) => at().hasAttribute(`data-more-${s}`)).join('+') };
}

describe('a table that scrolls sideways', () => {
  it('fades the side with more, and only that side', async () => {
    const { box, sides } = await mount(320);
    await expect.poll(sides).toBe('right');
    expect(getComputedStyle(box).maskImage).toContain('gradient');
    box.scrollLeft = 60;
    await expect.poll(sides).toBe('left+right');
    box.scrollLeft = box.scrollWidth;
    await expect.poll(sides).toBe('left');
  });

  it('in a right-to-left page it starts at the right, so there is more on the left', async () => {
    const { box, sides } = await mount(320, 'rtl');
    await expect.poll(sides).toBe('left');
    box.scrollLeft = -box.scrollWidth;
    await expect.poll(sides).toBe('right');
  });

  it('a table that fits has no fade; it comes and goes with the width and with the columns', async () => {
    const { w, box, sides } = await mount(1200);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    expect(sides()).toBe('');
    expect(getComputedStyle(box).maskImage).toBe('none');
    w.style.width = '320px';
    await expect.poll(sides).toBe('right');
    w.spec = { widget: 'table', data: [row], mapping: { columns: columns.slice(0, 1) } };
    await expect.poll(sides).toBe('');
  });
});
