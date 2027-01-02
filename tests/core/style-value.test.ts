import { describe, expect, it } from 'vitest';
import { styleValue } from '../../src/core/style-value.js';

describe('styleValue', () => {
  it.each(['#f00', 'red', 'rgb(1 2 3 / 50%)', 'color-mix(in srgb, red 40%, blue)', 'var(--brand, #123)', '12rem', 'calc(100% - 2px)', '16/9', 300])('keeps %s', (value) => {
    expect(styleValue(value)).toBe(String(value));
  });

  it.each([
    'url(https://elsewhere.example/a)', 'URL("//elsewhere.example")', 'var(--x, url(//a))', '-webkit-image-set("//a" 1x)', 'image(//a)',
    '1px; background: url(//a)', 'red} x{', '\\75rl(//a)', 'u/**/rl(//a)', { toString: () => 'url(//a)' }, null, undefined,
  ])('drops %s', (value) => {
    expect(styleValue(value)).toBe('');
  });
});
