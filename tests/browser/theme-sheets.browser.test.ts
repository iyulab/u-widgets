/// <reference types="@vitest/browser-playwright" />
import { describe, it, expect, afterEach } from 'vitest';
import '../../src/index.js';
import components from '../../src/themes/components.css?raw';
import shadcn from '../../src/themes/shadcn.css?raw';

/**
 * **게시되는 테마 시트 «그 자체» 를 실어 잰다** — 같은 모양으로 새로 쓴 문자열이 아니라 파일의 본문이다.
 *
 * 흉내 낸 시트로는 파일이 깨진 것을 볼 수 없다: `shadcn.css` 의 머리 주석이 중간에서 닫혀 나머지 설명이 첫 선택자에 붙었고,
 * 밝은 테마 블록이 통째로 버려졌는데 캐스케이드 시험은 초록이었다. 태그 목록도 손으로 쓰지 않고 소스의 등록에서 읽는다.
 */
const sources = import.meta.glob('../../src/elements/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const TAGS = [...new Set(Object.values(sources).flatMap((s) => [...s.matchAll(/@customElement\('([^']+)'\)/g)].map((m) => m[1])))].sort();

const sheets: HTMLStyleElement[] = [];
const addSheet = (css: string) => {
  const s = document.createElement('style');
  s.textContent = css;
  document.head.appendChild(s);
  sheets.push(s);
};

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.classList.remove('dark');
  sheets.splice(0).forEach((s) => s.remove());
});

const tokenOn = (tag: string, name: string) => {
  const el = document.createElement(tag);
  document.body.appendChild(el);
  return getComputedStyle(el).getPropertyValue(name).trim();
};

describe('게시되는 테마 시트가 모든 위젯에 닿는다', () => {
  it('태그를 소스에서 읽었다', () => {
    expect(TAGS).toContain('u-widget');
    expect(TAGS.length).toBeGreaterThan(17);
  });

  it('components.css', () => {
    addSheet(components);
    addSheet(':root { --u-primary-color: rgb(1, 2, 3); }');
    expect(TAGS.filter((t) => tokenOn(t, '--u-widget-primary') !== 'rgb(1, 2, 3)')).toEqual([]);
  });

  it('shadcn.css — 밝은 테마', () => {
    addSheet(shadcn);
    addSheet(':root { --primary: oklch(0.5 0.1 120); }');
    expect(TAGS.filter((t) => tokenOn(t, '--u-widget-primary') !== 'oklch(0.5 0.1 120)')).toEqual([]);
  });

  it('shadcn.css — `.dark`', () => {
    addSheet(shadcn);
    addSheet('.dark { --primary: oklch(0.8 0.1 240); }');
    document.documentElement.classList.add('dark');
    expect(TAGS.filter((t) => tokenOn(t, '--u-widget-primary') !== 'oklch(0.8 0.1 240)')).toEqual([]);
  });

  it('shadcn.css — shadcn 에 없는 색은 시스템 설정이 아니라 `.dark` 를 따른다', () => {
    addSheet(shadcn);
    expect(tokenOn('u-widget', '--u-widget-positive')).toBe('#15803d');
    document.documentElement.classList.add('dark');
    expect(tokenOn('u-widget', '--u-widget-positive')).toBe('#4ade80');
  });

  it('shadcn.css — 앱의 `u-widget` 규칙은 `.dark` 안에서도 이긴다', () => {
    addSheet('u-widget { --u-widget-positive: rgb(7, 8, 9); }');
    addSheet(shadcn);
    document.documentElement.classList.add('dark');
    expect(tokenOn('u-widget', '--u-widget-positive')).toBe('rgb(7, 8, 9)');
  });
});
