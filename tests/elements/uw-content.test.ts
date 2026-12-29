import { describe, it, expect, beforeEach } from 'vitest';
import '../../src/elements/uw-content.js';
import type { UwContent } from '../../src/elements/uw-content.js';

function createElement(spec: Record<string, unknown>): UwContent {
  const el = document.createElement('uw-content') as UwContent;
  el.spec = spec as unknown as UwContent['spec'];
  document.body.appendChild(el);
  return el;
}

async function render(el: UwContent) {
  await el.updateComplete;
  return el.shadowRoot!;
}

describe('uw-content', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('is defined as a custom element', () => {
    expect(customElements.get('uw-content')).toBeDefined();
  });

  it('renders nothing when spec is null', async () => {
    const el = document.createElement('uw-content') as UwContent;
    document.body.appendChild(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector('.markdown')).toBeNull();
    expect(el.shadowRoot!.querySelector('.image-container')).toBeNull();
    expect(el.shadowRoot!.querySelector('.callout')).toBeNull();
  });

  describe('markdown widget', () => {
    it('renders markdown from string data', async () => {
      const el = createElement({
        widget: 'markdown',
        data: 'Hello **world**',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown');
      expect(md).not.toBeNull();
      expect(md?.innerHTML).toContain('<strong>world</strong>');
    });

    it('renders markdown from data.content object', async () => {
      const el = createElement({
        widget: 'markdown',
        data: { content: '## Title' },
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown');
      expect(md?.innerHTML).toContain('<h2>');
      expect(md?.innerHTML).toContain('Title');
    });

    it('renders nothing for empty markdown', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '',
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.markdown')).toBeNull();
    });

    it('parses bold and italic', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '**bold** and *italic*',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('<strong>bold</strong>');
      expect(md.innerHTML).toContain('<em>italic</em>');
    });

    it('parses inline code', async () => {
      const el = createElement({
        widget: 'markdown',
        data: 'Use `console.log`',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('<code>console.log</code>');
    });

    it('parses links', async () => {
      const el = createElement({
        widget: 'markdown',
        data: 'Visit [Example](https://example.com)',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('href="https://example.com"');
      expect(md.innerHTML).toContain('Example');
    });

    it('escapes HTML', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '<script>alert("xss")</script>',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).not.toContain('<script>');
      expect(md.innerHTML).toContain('&lt;script&gt;');
    });

    it('sanitizes javascript: URLs in links', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '[click](javascript:alert(1))',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).not.toContain('javascript:');
      expect(md.innerHTML).not.toContain('href');
    });

    it('sanitizes data: URLs in links', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '[click](data:text/html,<script>alert(1)</script>)',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).not.toContain('data:text');
    });

    it('sanitizes vbscript: URLs in links', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '[click](vbscript:MsgBox("xss"))',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).not.toContain('vbscript:');
    });

    it('sanitizes URLs with zero-width characters', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '[click](java\u200Bscript:alert(1))',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).not.toContain('javascript:');
    });

    it('allows safe http/https links', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '[safe](https://example.com)',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('href="https://example.com"');
    });

    it('preserves newlines in code blocks (no <br> corruption)', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '```\nline1\nline2\n```',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      const pre = md.querySelector('pre');
      expect(pre).not.toBeNull();
      // Should NOT contain <br> inside <pre>
      expect(pre!.innerHTML).not.toContain('<br>');
      expect(pre!.innerHTML).toContain('line1\nline2');
    });

    it('renders ordered lists', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '1. First\n2. Second\n3. Third',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('<ol>');
      expect(md.innerHTML).toContain('<li>First</li>');
      expect(md.innerHTML).toContain('<li>Third</li>');
    });

    it('renders markdown table', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '| Name | Score |\n|------|-------|\n| Alice | 90 |\n| Bob | 85 |',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('<table>');
      expect(md.innerHTML).toContain('<th');
      expect(md.innerHTML).toContain('Name');
      expect(md.innerHTML).toContain('Score');
      expect(md.innerHTML).toContain('<td');
      expect(md.innerHTML).toContain('Alice');
      expect(md.innerHTML).toContain('90');
    });

    it('markdown table th has scope="col" for accessibility', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '| Name | Score |\n|------|-------|\n| Alice | 90 |',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      const ths = md.querySelectorAll('th');
      ths.forEach((th) => {
        expect(th.getAttribute('scope')).toBe('col');
      });
    });

    it('renders markdown table with alignment', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '| Left | Center | Right |\n|:-----|:------:|------:|\n| A | B | C |',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      // The computed alignment is measured in tests/browser/csp-inline-style.browser.test.ts.
      const aligns = (row: string) => [...md.querySelectorAll(`${row} > *`)].map((c) => c.getAttribute('data-align'));
      expect(aligns('thead tr')).toEqual(['left', 'center', 'right']);
      expect(aligns('tbody tr')).toEqual(['left', 'center', 'right']);
    });

    it('has part="markdown" attribute', async () => {
      const el = createElement({
        widget: 'markdown',
        data: 'Hello',
      });
      const shadow = await render(el);
      expect(shadow.querySelector('[part="markdown"]')).not.toBeNull();
    });
  });

  describe('image widget', () => {
    it('renders image with src and alt', async () => {
      const el = createElement({
        widget: 'image',
        data: { src: 'https://example.com/img.png', alt: 'Test image' },
      });
      const shadow = await render(el);
      const img = shadow.querySelector('img') as HTMLImageElement;
      expect(img).not.toBeNull();
      expect(img.src).toContain('img.png');
      expect(img.alt).toBe('Test image');
    });

    it('has loading="lazy" attribute for performance', async () => {
      const el = createElement({
        widget: 'image',
        data: { src: 'https://example.com/img.png', alt: 'Lazy test' },
      });
      const shadow = await render(el);
      const img = shadow.querySelector('img') as HTMLImageElement;
      expect(img.getAttribute('loading')).toBe('lazy');
    });

    it('renders caption when provided', async () => {
      const el = createElement({
        widget: 'image',
        data: { src: 'https://example.com/img.png', alt: 'Test', caption: 'Figure 1' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.image-caption')?.textContent).toBe('Figure 1');
    });

    it('does not render caption when not provided', async () => {
      const el = createElement({
        widget: 'image',
        data: { src: 'https://example.com/img.png', alt: 'Test' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.image-caption')).toBeNull();
    });

    it('sanitizes javascript: in image src', async () => {
      const el = createElement({
        widget: 'image',
        data: { src: 'javascript:alert(1)', alt: 'xss' },
      });
      const shadow = await render(el);
      // src is sanitized to empty → nothing rendered
      expect(shadow.querySelector('.image-container')).toBeNull();
    });

    it('sanitizes data: in image src', async () => {
      const el = createElement({
        widget: 'image',
        data: { src: 'data:text/html,<script>alert(1)</script>', alt: 'xss' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.image-container')).toBeNull();
    });

    it('renders nothing when src is empty', async () => {
      const el = createElement({
        widget: 'image',
        data: { alt: 'No source' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.image-container')).toBeNull();
    });

    it('has part="image" attribute', async () => {
      const el = createElement({
        widget: 'image',
        data: { src: 'https://example.com/img.png', alt: 'Test' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('[part="image"]')).not.toBeNull();
    });
  });

  describe('callout widget', () => {
    it('renders info callout by default', async () => {
      const el = createElement({
        widget: 'callout',
        data: { message: 'This is info' },
      });
      const shadow = await render(el);
      const callout = shadow.querySelector('.callout');
      expect(callout).not.toBeNull();
      expect(callout?.getAttribute('data-tone')).toBe('info');
      expect(callout?.textContent).toContain('This is info');
    });

    it('renders warning callout', async () => {
      const el = createElement({
        widget: 'callout',
        data: { message: 'Warning!', tone: 'warn' },
      });
      const shadow = await render(el);
      const callout = shadow.querySelector('.callout');
      expect(callout?.getAttribute('data-tone')).toBe('warn');
    });

    it('renders error callout', async () => {
      const el = createElement({
        widget: 'callout',
        data: { message: 'Error occurred', tone: 'alarm' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.callout')?.getAttribute('data-tone')).toBe('alarm');
    });

    it('announces a warning at once and the other tones at the next pause', async () => {
      for (const [tone, role, live] of [['warn', 'alert', 'assertive'], ['alarm', 'alert', 'assertive'], ['info', 'note', 'polite'], ['ok', 'note', 'polite']]) {
        const shadow = await render(createElement({ widget: 'callout', data: { message: 'm', tone } }));
        const callout = shadow.querySelector('.callout')!;
        expect([tone, callout.getAttribute('role'), callout.getAttribute('aria-live')]).toEqual([tone, role, live]);
      }
    });

    it('options.live "off" draws content already written as a plain note, for every tone', async () => {
      for (const tone of ['warn', 'alarm', 'info']) {
        const shadow = await render(createElement({ widget: 'callout', data: { message: 'm', tone }, options: { live: 'off' } }));
        const callout = shadow.querySelector('.callout')!;
        expect([tone, callout.getAttribute('role'), callout.hasAttribute('aria-live')]).toEqual([tone, 'note', false]);
        expect(callout.getAttribute('data-tone')).toBe(tone); // only the announcement is off — the look is the tone's
      }
    });

    it('options.live "auto" is the default behaviour', async () => {
      const shadow = await render(createElement({ widget: 'callout', data: { message: 'm', tone: 'warn' }, options: { live: 'auto' } }));
      expect(shadow.querySelector('.callout')?.getAttribute('role')).toBe('alert');
    });

    it('renders success callout', async () => {
      const el = createElement({
        widget: 'callout',
        data: { message: 'All done', tone: 'ok' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.callout')?.getAttribute('data-tone')).toBe('ok');
    });

    it('falls back to info for an unknown tone', async () => {
      const el = createElement({
        widget: 'callout',
        data: { message: 'test', tone: 'unknown' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.callout')?.getAttribute('data-tone')).toBe('info');
    });

    it('renders title when provided', async () => {
      const el = createElement({
        widget: 'callout',
        data: { message: 'Details here', title: 'Important', tone: 'warn' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.callout-title')?.textContent).toBe('Important');
    });

    it('has role="alert" for error/warning and role="note" for info/success', async () => {
      // Default level (info) → role="note"
      const elInfo = createElement({
        widget: 'callout',
        data: { message: 'Info' },
      });
      const shadowInfo = await render(elInfo);
      expect(shadowInfo.querySelector('.callout')?.getAttribute('role')).toBe('note');

      // Error level → role="alert"
      const elError = createElement({
        widget: 'callout',
        data: { message: 'Error', tone: 'alarm' },
      });
      const shadowError = await render(elError);
      expect(shadowError.querySelector('.callout')?.getAttribute('role')).toBe('alert');
    });

    it('has aria-live="polite" for screen reader announcements', async () => {
      const el = createElement({
        widget: 'callout',
        data: { message: 'Dynamic alert' },
      });
      const shadow = await render(el);
      expect(shadow.querySelector('.callout')?.getAttribute('aria-live')).toBe('polite');
    });
  });

  describe('markdown edge cases', () => {
    it('renders blockquote', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '> This is a quote',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('<blockquote>');
      expect(md.innerHTML).toContain('This is a quote');
    });

    it('renders horizontal rule', async () => {
      const el = createElement({
        widget: 'markdown',
        data: 'Before\n\n---\n\nAfter',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('<hr>');
    });

    it('renders unordered list', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '- Apple\n- Banana\n- Cherry',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('<ul>');
      expect(md.innerHTML).toContain('<li>Apple</li>');
      expect(md.innerHTML).toContain('<li>Cherry</li>');
    });

    it('renders bold+italic combined', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '***bold and italic***',
      });
      const shadow = await render(el);
      const md = shadow.querySelector('.markdown')!;
      expect(md.innerHTML).toContain('<strong><em>bold and italic</em></strong>');
    });

    it('handles empty input gracefully', async () => {
      const el = createElement({
        widget: 'markdown',
        data: '   ',
      });
      const shadow = await render(el);
      // Whitespace-only should still render (not empty)
      const md = shadow.querySelector('.markdown');
      // It renders because '   ' is truthy
      expect(md).not.toBeNull();
    });
  });

  describe('container query', () => {
    it('declares container: uw-content / inline-size on :host', () => {
      const styles = (customElements.get('uw-content') as unknown as { styles: { cssText: string } }).styles;
      const text = typeof styles === 'string' ? styles : Array.isArray(styles) ? styles.map((s: { cssText: string }) => s.cssText).join('') : styles.cssText;
      expect(text).toContain('container:');
      expect(text).toContain('uw-content');
      expect(text).toContain('inline-size');
    });
  });
});
