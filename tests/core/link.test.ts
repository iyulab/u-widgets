import { describe, expect, it } from 'vitest';
import { checkSpec } from '../../src/core/check-spec.js';
import { safeLinkUrl } from '../../src/core/link.js';
import { checkMediaUrl } from '../../src/core/media.js';

/** Every character a browser drops from around a URL before it reads the scheme: C0 controls and the space. */
const DROPPED = Array.from({ length: 0x21 }, (_, code) => String.fromCharCode(code));

describe('safeLinkUrl', () => {
  it('refuses a script behind any character a browser drops, in front of it and between its letters', () => {
    for (const c of DROPPED) {
      expect(safeLinkUrl(`${c}javascript:alert(1)`), `U+${c.charCodeAt(0).toString(16)} in front`).toBeUndefined();
      expect(safeLinkUrl(`java${c}script:alert(1)`), `U+${c.charCodeAt(0).toString(16)} inside`).toBeUndefined();
    }
    for (const url of ['\u200Bjavascript:alert(1)', 'java\u00ADscript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', 'blob:https://x.test/1', 'file:///etc/passwd']) {
      expect(safeLinkUrl(url), url).toBeUndefined();
    }
  });

  it('reads a URL as the browser does: what it calls a script, this never passes', () => {
    for (const c of DROPPED) for (const raw of [`${c}javascript:1`, `${c}${c}java\tscript:1`, `java\n${c}script:1`]) {
      if (new URL(raw, 'https://x.test/').protocol === 'javascript:') expect(safeLinkUrl(raw)).toBeUndefined();
    }
  });

  it('passes web, mail and phone addresses and relative ones, without what stands around them', () => {
    for (const url of ['https://x.test/a b?q=1#c:d', 'http://x.test', 'mailto:a@x.test', 'tel:+8221234567', 'sms:+8210', '/reports/1', '../a', '#part', '?q=a:b', 'not-a-url']) expect(safeLinkUrl(url)).toBe(url);
    expect(safeLinkUrl(' \u0001https://x.test/ \n')).toBe('https://x.test/');
    for (const nothing of ['', ' ', undefined, null, 3]) expect(safeLinkUrl(nothing)).toBeUndefined();
  });
});

describe('a refused address elsewhere', () => {
  it('is dropped by the media check behind a control character too', () => {
    for (const c of DROPPED) expect(checkMediaUrl(`${c}javascript:alert(1)`)).toEqual({ src: '', blocked: false });
  });

  it('is said by checkSpec where the spec holds it', () => {
    const { warnings } = checkSpec({
      widget: 'citation',
      data: [{ title: 'a', url: 'https://x.test' }, { title: 'b', url: '\u0001javascript:alert(1)' }, { title: 'c' }],
      actions: [{ label: 'Go', action: 'navigate', url: 'javascript:alert(1)' }],
    });
    expect(warnings.filter((w) => w.includes('is not linked to')).map((w) => w.split(' ')[0])).toEqual(['data[1].url', 'actions[0].url']);
  });
});
