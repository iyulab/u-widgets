import { css } from 'lit';

/**
 * Shared CSS custom property tokens for all u-widget elements.
 *
 * **Token categories:**
 * - Colors: bg, surface, text, text-secondary, border, primary, positive, negative, warning
 * - Tones: tone-ok … tone-next — the eleven state colours of `core/tone.ts`
 * - Spacing: gap, radius
 * - Typography: font-family, font-display (titles · headings · stamps), font-numeric (figures), font-size (body tier) + font-size-label/caption/overline
 *   (a 4-tier rem-based scale — kept local to this package rather than referencing
 *   @iyulab/components' --u-text-* tokens, since u-widgets is designed to be usable
 *   standalone without that package installed)
 * - Figures: figure-scale (a multiplier on the headline figure of `metric` and `stat-group`, 1 when unset) and figure-weight (its
 *   font weight, 700 when unset) — neither is declared here, so a host that sets nothing gets the figure as it was
 * - Values: value-scale (a multiplier on the figures inside a card or a row — a `status-card` reading, a `list` row's trailing value and
 *   time, 1 when unset) and value-weight (their font weight; as drawn when unset). Apart from the figure tokens on purpose: a host that
 *   enlarges the headline figure does not thereby enlarge a row's value.
 * - Header: title-scale (a multiplier on the heading of `header`, 1 when unset) and kicker-color (the line above it; the secondary text
 *   colour when unset)
 * - Title: title-bg and title-ink (the fill and the ink of the title above a widget — transparent and the text colour when unset),
 *   title-pad, title-radius, title-display and title-width (`inline-block` and `max-content` make it a tab rather than a strip) — none is declared here, so a host
 *   that sets nothing gets the plain title it always had
 * - Chart: chart-color-1..10. chart-height (300px when unset), chart-height-narrow and chart-print-width are read with a fallback and
 *   not declared here, so a page can set them on any ancestor
 * - Motion: duration-fast/slow — every transition reads these; they drop to 0ms under
 *   `prefers-reduced-motion: reduce`
 *
 * **Theme modes:**
 * Uses `@media (prefers-color-scheme)` + `[theme]` attribute for dark/light adaptation.
 * 1. Auto mode: `:host` declares `color-scheme: light dark` — inherits from parent
 *    or falls back to `prefers-color-scheme` media query.
 * 2. Manual override: `theme="dark"` or `theme="light"` forces `color-scheme`.
 * 3. Print: the light values, whatever the screen shows.
 *
 * Note: `light-dark()` CSS function is NOT used for color tokens because
 * `getComputedStyle().getPropertyValue()` returns the raw function string
 * instead of the resolved color — breaking imperative consumers like ECharts.
 *
 * Host applications can override any `--u-widget-*` variable by styling the
 * element directly (e.g., `u-widget { --u-widget-text: blue; }`).
 *
 * **Defaults live on the outermost widget only.** `<u-widget>` renders its
 * `uw-*` inside its own shadow root and marks each with a `nested` attribute.
 * A nested element declares no token defaults, so it *inherits* whatever the
 * outer element resolved — including a theme sheet or brand rule applied to
 * the outer element from the page. Without this, every nested element would
 * redeclare the defaults on its own `:host`, and an inherited value never
 * beats an element's own declaration: a theme applied to `<u-widget>` would
 * stop at its shadow boundary. A `uw-*` used on its own (not nested) keeps
 * the defaults, so it still works standalone.
 */
export const themeStyles = css`
  :host {
    color-scheme: light dark;
  }

  /* Every element sets its own host display, which outranks the browser's [hidden] rule — without this a hidden
     widget kept drawing. */
  :host([hidden]) {
    display: none !important;
  }

  :host(:not([nested])) {
    /* ── Colors (light defaults) ── */
    --u-widget-bg: #fff;
    --u-widget-surface: #f1f5f9;
    --u-widget-text: #1a1a2e;
    --u-widget-text-secondary: #5b6777; /* 5.25 on surface (was #64748b = 4.34) */
    --u-widget-border: #e2e8f0;
    --u-widget-primary: #4f46e5;
    --u-widget-positive: #15803d; /* 5.02 on bg (was #16a34a = 3.30) */
    --u-widget-negative: #dc2626;

    /* The same three as text or an icon on the background. A fill has to carry on-* text, which can leave it too dark to
       be read as text on a dark ground — a theme whose fills are such sets these apart. */
    --u-widget-primary-text: var(--u-widget-primary);
    --u-widget-positive-text: var(--u-widget-positive);
    --u-widget-negative-text: var(--u-widget-negative);

    /* on-color for filled surfaces; flips per theme (see CHANGELOG 0.14.0) */
    --u-widget-on-primary: #ffffff;
    --u-widget-on-negative: #ffffff;
    --u-widget-on-positive: #ffffff;

    /* ── Tones (core/tone.ts) — a state's colour; the four with a semantic colour already follow it ── */
    --u-widget-tone-ok: var(--u-widget-positive-text);
    --u-widget-tone-info: #2563eb; /* 5.17 on bg — its own blue, not the accent */
    --u-widget-tone-watch: #a16207; /* 4.92 */
    /* 5.02 on bg — darker than the warning colour (a fill, a chart's series): a tone is read as text and as a mark, and
       #d97706 was 3.19 on bg and 2.75 on its own badge. */
    --u-widget-tone-warn: #b45309;
    --u-widget-tone-alarm: var(--u-widget-negative-text);
    --u-widget-tone-off: #78716c; /* 4.80 — a warm grey, apart from idle */
    --u-widget-tone-idle: #64748b; /* 4.76 — a cool grey */
    --u-widget-tone-accent: var(--u-widget-primary-text);
    --u-widget-tone-past: var(--u-widget-text-secondary);
    --u-widget-tone-now: var(--u-widget-tone-info);
    --u-widget-tone-next: var(--u-widget-text);

    /* ── Chart palette (light) ── */
    --u-widget-chart-color-1: #4f46e5;
    --u-widget-chart-color-2: #0ea5e9;
    --u-widget-chart-color-3: #10b981;
    --u-widget-chart-color-4: #f59e0b;
    --u-widget-chart-color-5: #ef4444;
    --u-widget-chart-color-6: #8b5cf6;
    --u-widget-chart-color-7: #ec4899;
    --u-widget-chart-color-8: #06b6d4;

    /* ── Spacing ── */
    --u-widget-gap: 16px;
    --u-widget-radius: 6px;

    /* ── Typography ── */
    --u-widget-font-family: system-ui, -apple-system, sans-serif;
    --u-widget-font-mono: ui-monospace, 'Cascadia Code', 'Fira Code', 'JetBrains Mono', 'SF Mono', Consolas, monospace;
    /* A page's display face (titles, headings, stamps) and the face its figures are set in — the body face unless set. */
    --u-widget-font-display: var(--u-widget-font-family);
    --u-widget-font-numeric: var(--u-widget-font-family);
    --u-widget-font-size: 0.875rem;
    --u-widget-font-size-label: 0.8125rem;
    --u-widget-font-size-caption: 0.75rem;
    --u-widget-font-size-overline: 0.6875rem;

    /* ── Motion — transition durations; zero under prefers-reduced-motion (below) ── */
    --u-widget-duration-fast: 150ms;
    --u-widget-duration-slow: 300ms;

    /* ── Shadow ── */
    --u-widget-shadow:
      0 1px 3px rgba(0,0,0,0.08),
      0 1px 2px rgba(0,0,0,0.06);
  }

  /* ── Dark mode (auto via prefers-color-scheme) — on a screen only: paper is white, and its fills are not printed ── */
  @media screen and (prefers-color-scheme: dark) {
    :host(:not([theme="light"]):not([nested])) {
      --u-widget-bg: #1e1e2e;
      --u-widget-surface: #2a2a3e;
      --u-widget-text: #e2e8f0;
      --u-widget-text-secondary: #94a3b8;
      --u-widget-border: #374151;
      --u-widget-primary: #818cf8;
      --u-widget-positive: #4ade80;
      --u-widget-negative: #f87171;
      --u-widget-on-primary: #1e1e2e;
      --u-widget-on-negative: #1e1e2e;
      --u-widget-on-positive: #1e1e2e;
      --u-widget-tone-info: #60a5fa;
      --u-widget-tone-watch: #facc15;
      --u-widget-tone-warn: #fbbf24;
      --u-widget-tone-off: #a8a29e;
      --u-widget-tone-idle: #94a3b8;

      --u-widget-chart-color-1: #818cf8;
      --u-widget-chart-color-2: #38bdf8;
      --u-widget-chart-color-3: #34d399;
      --u-widget-chart-color-4: #fbbf24;
      --u-widget-chart-color-5: #f87171;
      --u-widget-chart-color-6: #a78bfa;
      --u-widget-chart-color-7: #f472b6;
      --u-widget-chart-color-8: #22d3ee;

      --u-widget-shadow:
        0 1px 3px rgba(0,0,0,0.3),
        0 1px 2px rgba(0,0,0,0.2);
    }
  }

  /* ── Dark mode (manual via theme attribute) ── */
  @media screen {
    :host([theme="dark"]) {
      color-scheme: dark;
    }

    :host([theme="dark"]:not([nested])) {
      --u-widget-bg: #1e1e2e;
      --u-widget-surface: #2a2a3e;
      --u-widget-text: #e2e8f0;
      --u-widget-text-secondary: #94a3b8;
      --u-widget-border: #374151;
      --u-widget-primary: #818cf8;
      --u-widget-positive: #4ade80;
      --u-widget-negative: #f87171;
      --u-widget-on-primary: #1e1e2e;
      --u-widget-on-negative: #1e1e2e;
      --u-widget-on-positive: #1e1e2e;
      --u-widget-tone-info: #60a5fa;
      --u-widget-tone-watch: #facc15;
      --u-widget-tone-warn: #fbbf24;
      --u-widget-tone-off: #a8a29e;
      --u-widget-tone-idle: #94a3b8;

      --u-widget-chart-color-1: #818cf8;
      --u-widget-chart-color-2: #38bdf8;
      --u-widget-chart-color-3: #34d399;
      --u-widget-chart-color-4: #fbbf24;
      --u-widget-chart-color-5: #f87171;
      --u-widget-chart-color-6: #a78bfa;
      --u-widget-chart-color-7: #f472b6;
      --u-widget-chart-color-8: #22d3ee;

      --u-widget-shadow:
        0 1px 3px rgba(0,0,0,0.3),
        0 1px 2px rgba(0,0,0,0.2);
    }
  }

  :host([theme="light"]) {
    color-scheme: light;
  }

  /* ── Reduced motion — every transition reads the duration tokens, so zeroing them stops it ── */
  @media (prefers-reduced-motion: reduce) {
    :host(:not([nested])) {
      --u-widget-duration-fast: 0ms;
      --u-widget-duration-slow: 0ms;
    }
  }
`;
