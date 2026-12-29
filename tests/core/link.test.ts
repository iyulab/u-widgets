import { describe, it, expect } from 'vitest';
import { isScriptUrl, safeLink } from '../../src/core/link.js';
import { checkMediaUrl } from '../../src/core/media.js';
import { checkSpec } from '../../src/core/check-spec.js';

const SCHEMES = ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x'];
const controls = Array.from({ length: 0x21 }, (_, i) => String.fromCharCode(i));

describe('a link from a spec', () => {
  it('is refused whatever the URL parser would drop before its scheme', () => {
    for (const url of SCHEMES) {
      for (const c of ['', ...controls]) {
        const hidden = c + url;
        expect(safeLink(hidden), JSON.stringify(hidden)).toBe('');
        expect(checkMediaUrl(hidden), JSON.stringify(hidden)).toEqual({ src: '', blocked: false });
      }
      for (const c of ['\t', '\n', '\r']) expect(safeLink(url.slice(0, 4) + c + url.slice(4))).toBe('');
    }
  });

  it('is read as the browser reads it: every URL it lets through leads where `new URL` says, and never to a script', () => {
    for (const c of controls) {
      for (const url of ['https://example.com/a b?q=1#h', 'mailto:a@example.com', '/path', 'app://open/1']) {
        const link = safeLink(c + url);
        expect(new URL(link, 'https://page.test/').href).toBe(new URL(c + url, 'https://page.test/').href);
        expect(isScriptUrl(link)).toBe(false);
      }
    }
  });

  it('a word that only begins like a scheme is an ordinary address', () => {
    for (const url of ['/javascript:x', 'https://example.com/javascript:x', 'javascript-guide.html']) expect(safeLink(url)).toBe(url);
    expect(safeLink(undefined)).toBe('');
    expect(safeLink(42)).toBe('');
  });

  it('checkSpec names the one no link is made of', () => {
    const { warnings } = checkSpec({ widget: 'citation', data: [{ title: 'a', url: 'https://example.com' }, { title: 'b', url: '\u0001javascript:x' }] });
    expect(warnings).toEqual([expect.stringMatching(/^data\[1\]\.url is not an address/)]);
    expect(checkSpec({ widget: 'actions', actions: [{ label: 'a', action: 'navigate', url: 'javascript:x' }] }).warnings).toEqual([expect.stringMatching(/^actions\[0\]\.url/)]);
  });
});
