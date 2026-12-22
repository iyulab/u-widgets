import { describe, it, expect, beforeEach, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { whenFormdownLoaded } from '../../src/elements/uw-form.js';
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

describe('an answered form', () => {
  const FORM = {
    widget: 'form',
    fields: [
      { field: 'title', label: 'Title', type: 'text' },
      { field: 'kind', label: 'Kind', type: 'select', options: ['A', 'B'] },
      { field: 'urgent', label: 'Urgent', type: 'checkbox' },
    ],
    data: { title: 'Pump 1', kind: 'B', urgent: true },
    actions: [{ label: 'Send', action: 'submit' }],
  };

  async function fields(): Promise<ShadowRoot> {
    await whenFormdownLoaded();
    const form = document.querySelector('u-widget')!.shadowRoot!.querySelector('uw-form')!;
    const root = () => form.shadowRoot!.querySelector('formdown-ui')?.shadowRoot;
    await vi.waitFor(() => expect(root()?.querySelector('input[name="title"]')).toBeTruthy(), { timeout: 5000 });
    return root()!;
  }

  it('shows its values, keeps its fields focusable and takes no typing or click', async () => {
    await mount({ ...FORM, options: { interactive: false, chosen: 'submit' } });
    const root = await fields();
    const title = root.querySelector<HTMLInputElement>('input[name="title"]')!;
    const urgent = root.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    await userEvent.click(title);
    await userEvent.keyboard('x');
    expect(root.activeElement).toBe(title);
    expect(title.value).toBe('Pump 1');
    urgent.focus();
    await userEvent.keyboard(' ');
    expect(root.activeElement).toBe(urgent);
    expect(urgent.checked).toBe(true);
    expect(root.querySelector<HTMLSelectElement>('select')!.value).toBe('B');

    const nodes = (await axTree()).filter((n) => !n.ignored);
    expect(axProp(nodes.find((n) => n.role?.value === 'textbox')!, 'readonly')).toBe(true);
    expect(axProp(nodes.find((n) => n.role?.value === 'checkbox')!, 'disabled')).toBe(true);
  });

  it('takes typing while it is open, and stops when the host marks the same spec answered', async () => {
    await mount(FORM);
    const root = await fields();
    const title = root.querySelector<HTMLInputElement>('input[name="title"]')!;
    await userEvent.click(title);
    await userEvent.keyboard('{End}0');
    expect(title.value).toBe('Pump 10');

    const el = document.querySelector('u-widget') as HTMLElement & { spec: unknown };
    el.spec = { ...FORM, data: { ...FORM.data, title: 'Pump 10' }, options: { interactive: false, chosen: 'submit' } };
    await vi.waitFor(() => expect(root.querySelector<HTMLInputElement>('input[name="title"]')!.readOnly).toBe(true));
    const now = root.querySelector<HTMLInputElement>('input[name="title"]')!;
    await userEvent.click(now);
    await userEvent.keyboard('x');
    expect(now.value).toBe('Pump 10');
  });
});
