import { describe, it, expect, beforeEach } from 'vitest';
import '../../src/elements/u-widget.js';
import { axTree, axProp } from './ax.js';

/**
 * An answered input widget (`options.interactive: false` + `options.chosen`) as a screen reader gets it: the buttons
 * are unavailable, and the one taken reads as pressed — measured in Chromium's accessibility tree, not from attributes.
 */

async function mount(spec: Record<string, unknown>): Promise<void> {
  document.body.innerHTML = '';
  const el = document.createElement('u-widget') as HTMLElement & { spec: unknown; updateComplete: Promise<unknown> };
  el.spec = spec;
  document.body.appendChild(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 50));
}

async function buttons(): Promise<{ name: string; disabled: unknown; pressed: unknown }[]> {
  return (await axTree())
    .filter((n) => !n.ignored && n.role?.value === 'button')
    .map((n) => ({ name: n.name?.value ?? '', disabled: axProp(n, 'disabled'), pressed: axProp(n, 'pressed') }));
}

describe('answered input widgets in the accessibility tree', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('actions: every button unavailable, the chosen one pressed', async () => {
    await mount({
      widget: 'actions',
      actions: [{ label: 'Approve', action: 'approve' }, { label: 'Reject', action: 'reject' }],
      options: { interactive: false, chosen: 'reject' },
    });
    expect(await buttons()).toEqual([
      { name: 'Approve', disabled: true, pressed: 'false' },
      { name: 'Reject', disabled: true, pressed: 'true' },
    ]);
  });

  it('confirm: the same', async () => {
    await mount({
      widget: 'confirm',
      description: 'Delete this item?',
      actions: [{ label: 'Delete', action: 'submit' }, { label: 'Cancel', action: 'cancel' }],
      options: { interactive: false, chosen: 'submit' },
    });
    expect(await buttons()).toEqual([
      { name: 'Delete', disabled: true, pressed: 'true' },
      { name: 'Cancel', disabled: true, pressed: 'false' },
    ]);
  });
});
