import type { ChartTheme } from './chart-theme.js';

/**
 * The `--u-widget-*` defaults a chart reads, for drawing where there is no computed style. They repeat `styles/tokens.ts`
 * (a test holds the two together): that sheet is CSS, and pulling it in would bring Lit to a build that has no element.
 */
const SHARED = {
  '--u-widget-primary-text': 'var(--u-widget-primary)',
  '--u-widget-positive-text': 'var(--u-widget-positive)',
  '--u-widget-negative-text': 'var(--u-widget-negative)',
  '--u-widget-tone-ok': 'var(--u-widget-positive-text)',
  '--u-widget-tone-alarm': 'var(--u-widget-negative-text)',
  '--u-widget-tone-accent': 'var(--u-widget-primary-text)',
  '--u-widget-tone-past': 'var(--u-widget-text-secondary)',
  '--u-widget-tone-now': 'var(--u-widget-tone-info)',
  '--u-widget-tone-next': 'var(--u-widget-text)',
  '--u-widget-font-family': 'system-ui, -apple-system, sans-serif',
  '--u-widget-font-size-label': '0.8125rem',
  '--u-widget-font-size-caption': '0.75rem',
};

export const STATIC_TOKENS: Record<'light' | 'dark', Record<string, string>> = {
  light: {
    ...SHARED,
    '--u-widget-bg': '#fff',
    '--u-widget-text': '#1a1a2e',
    '--u-widget-text-secondary': '#5b6777',
    '--u-widget-border': '#e2e8f0',
    '--u-widget-primary': '#4f46e5',
    '--u-widget-positive': '#15803d',
    '--u-widget-negative': '#dc2626',
    '--u-widget-tone-info': '#2563eb',
    '--u-widget-tone-watch': '#a16207',
    '--u-widget-tone-warn': '#b45309',
    '--u-widget-tone-off': '#78716c',
    '--u-widget-tone-idle': '#64748b',
    '--u-widget-chart-color-1': '#4f46e5',
    '--u-widget-chart-color-2': '#0ea5e9',
    '--u-widget-chart-color-3': '#10b981',
    '--u-widget-chart-color-4': '#f59e0b',
    '--u-widget-chart-color-5': '#ef4444',
    '--u-widget-chart-color-6': '#8b5cf6',
    '--u-widget-chart-color-7': '#ec4899',
    '--u-widget-chart-color-8': '#06b6d4',
  },
  dark: {
    ...SHARED,
    '--u-widget-bg': '#1e1e2e',
    '--u-widget-text': '#e2e8f0',
    '--u-widget-text-secondary': '#94a3b8',
    '--u-widget-border': '#374151',
    '--u-widget-primary': '#818cf8',
    '--u-widget-positive': '#4ade80',
    '--u-widget-negative': '#f87171',
    '--u-widget-tone-info': '#60a5fa',
    '--u-widget-tone-watch': '#facc15',
    '--u-widget-tone-warn': '#fbbf24',
    '--u-widget-tone-off': '#a8a29e',
    '--u-widget-tone-idle': '#94a3b8',
    '--u-widget-chart-color-1': '#818cf8',
    '--u-widget-chart-color-2': '#38bdf8',
    '--u-widget-chart-color-3': '#34d399',
    '--u-widget-chart-color-4': '#fbbf24',
    '--u-widget-chart-color-5': '#f87171',
    '--u-widget-chart-color-6': '#a78bfa',
    '--u-widget-chart-color-7': '#f472b6',
    '--u-widget-chart-color-8': '#22d3ee',
  },
};

/** The tokens of a theme with a page's own over them, read as an element's computed style would give them. */
export function tokenTable(theme: 'light' | 'dark', over: Record<string, string> = {}): ChartTheme {
  const table: Record<string, string> = { ...STATIC_TOKENS[theme], ...over };
  const token = (name: string, seen: readonly string[] = []): string => {
    if (seen.includes(name)) return '';
    return (table[name] ?? '')
      .replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\)[^()]*)*))?\)/g, (_, inner: string, fallback = '') => token(inner, [...seen, name]) || fallback)
      .trim();
  };
  return {
    token: (name) => token(name),
    fontPx: (name) => {
      const [, size, unit] = /^([\d.]+)(px|rem|em)$/.exec(token(name)) ?? [];
      return size ? Number(size) * (unit === 'px' ? 1 : 16) : 0;
    },
  };
}
