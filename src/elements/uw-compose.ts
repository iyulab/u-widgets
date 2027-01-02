import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { UWidgetSpec, UWidgetChildSpec } from '../core/types.js';
import { themeStyles } from '../styles/tokens.js';
import { normalizeFrame } from '../core/frame.js';
import { frameStyles } from '../styles/frames.js';

/**
 * <uw-compose> — Composition widget: several widgets combined into one card.
 *
 * The spec's `children` are drawn in a `stack`, a `row` or a `grid` of `columns`, under an optional title.
 */
@customElement('uw-compose')
export class UwCompose extends LitElement {
  static styles = [themeStyles, frameStyles, css`
    /* 세로 flex 인 이유: 아래 렌더 루트가 flex item 이어야 호스트 제약이 그것에 닿는다.
       이 위젯은 제약을 200px 로 줬을 때는 자연 높이가 그보다 작아 «발동조차 하지
       않았고», 120px 로 세게 주자 72px 가 상자 밖으로 샜다 — 미측정은 통과가 아니었다. */
    :host {
      display: flex;
      flex-direction: column;
      container: uw-compose / inline-size;
    }

    .compose-container {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-height: 0;
    }

    .compose-title {
      flex: none;
      font-family: var(--u-widget-font-display);
      font-size: 1.125rem;
      font-weight: 600;
      color: var(--u-widget-text, #1a1a2e);
      margin-bottom: 12px;
    }

    @media print {
      .compose-title,
      .compose-description { break-after: avoid; }
    }

    .compose-title[data-described] { margin-bottom: 2px; }
    .compose-description {
      flex: none;
      font-family: var(--u-widget-font-family);
      margin-bottom: 12px;
      font-size: var(--u-widget-font-size-label, 0.8125rem);
      line-height: 1.35;
      color: var(--u-widget-text-secondary, #5b6777);
      overflow-wrap: anywhere;
    }

    /* 레이아웃 층이 스크롤 주인이다 — 제목은 제자리에 두고 자식들만 넘긴다.
       ⚠layout-row 의 자식 flex 는 «가로» 분배라 그대로 둔다. */
    .layout-stack,
    .layout-row,
    .layout-grid {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
    }

    .layout-stack {
      display: flex;
      flex-direction: column;
      gap: var(--u-widget-gap, 16px);
    }

    .layout-row {
      display: flex;
      flex-direction: row;
      gap: var(--u-widget-gap, 16px);
    }

    .layout-row > * {
      flex: 1;
      min-width: 0;
    }

    .layout-grid {
      display: grid;
      gap: var(--u-widget-gap, 16px);
    }

    .layout-grid > * {
      min-height: 60px;
    }

    /* ── collapsed child (details/summary) ── */
    details.child-collapsed {
      border: 1px solid var(--u-widget-border, #e2e8f0);
      border-radius: 6px;
      overflow: hidden;
    }

    details.child-collapsed > summary {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 12px;
      font-size: var(--u-widget-font-size, 0.875rem);
      font-weight: 500;
      color: var(--u-widget-text, #1a1a2e);
      cursor: pointer;
      user-select: none;
      list-style: none;
      background: var(--u-widget-surface, #f1f5f9);
    }

    details.child-collapsed > summary::-webkit-details-marker { display: none; }

    details.child-collapsed > summary::before {
      content: '\\25B6';
      font-size: 0.625rem;
      transition: transform var(--u-widget-duration-fast, 150ms);
    }

    details.child-collapsed[open] > summary::before {
      transform: rotate(90deg);
    }

    details.child-collapsed > .collapsed-content {
      padding: 12px;
    }

    /* ── container-query responsive ── */
    @container uw-compose (max-width: 30rem) {
      .layout-row {
        flex-direction: column;
      }

      .layout-grid {
        grid-template-columns: 1fr !important;
      }
    }
  `];

  @property({ type: Object })
  spec: UWidgetSpec | null = null;

  @property({ type: String, reflect: true })
  theme: string | null = null;

  render() {
    if (!this.spec) return nothing;

    const layout = this.spec.layout ?? 'stack';
    const columns = Number(this.spec.columns ?? 2) || 2;
    const children = this.spec.children ?? [];
    const title = this.spec.title;
    const items = children.map((c: UWidgetChildSpec) => this._child(c));

    const { description } = this.spec;
    const heading = html`${title ? html`<div class="compose-title" part="title" ?data-described=${!!description}>${title}</div>` : nothing}${description ? html`<div class="compose-description" part="description">${description}</div>` : nothing}`;

    const roleAttr = title ? 'region' : undefined;

    if (layout === 'row') {
      return html`<div class="compose-container" part="compose" role=${roleAttr ?? nothing} aria-label=${title ?? nothing}>${heading}<div class="layout-row" part="layout">${items}</div></div>`;
    }

    if (layout === 'grid') {
      const gridCols = this._gridColumns(columns);
      return html`<div class="compose-container" part="compose" role=${roleAttr ?? nothing} aria-label=${title ?? nothing}>${heading}<div class="layout-grid" part="layout" .style=${`grid-template-columns: ${gridCols}`}>${items}</div></div>`;
    }

    return html`<div class="compose-container" part="compose" role=${roleAttr ?? nothing} aria-label=${title ?? nothing}>${heading}<div class="layout-stack" part="layout">${items}</div></div>`;
  }

  /** Compute grid-template-columns from options.widths or fallback to equal columns. */
  private _gridColumns(columns: number): string {
    const options = (this.spec?.options ?? {}) as Record<string, unknown>;
    const widths = options.widths;

    if (!Array.isArray(widths) || widths.length === 0) {
      return `repeat(${columns}, 1fr)`;
    }

    return widths.map((w: unknown) => {
      if (w === 'auto') return 'auto';
      if (w === 'stretch') return '1fr';
      const n = Number(w);
      if (Number.isFinite(n) && n > 0) return `${n}fr`;
      return '1fr'; // fallback
    }).join(' ');
  }

  private _child(child: UWidgetChildSpec) {
    const t = this.theme;
    const span = child.span ? Math.max(1, Math.floor(Number(child.span) || 1)) : 0;
    const spanStyle = span > 1 ? `grid-column: span ${span}` : '';
    const options = (this.spec?.options ?? {}) as Record<string, unknown>;
    const frame = normalizeFrame(options.frame, 'uw-compose');

    const widgetHtml = html`<u-widget .spec=${child as UWidgetSpec} theme=${t ?? nothing} nested></u-widget>`;

    // Collapsed child: wrap in <details>/<summary>
    if (child.collapsed) {
      const summary = child.title || 'Details';
      return html`
        <details class="child-collapsed" part="child" .style=${spanStyle}>
          <summary part="collapsed-summary">${summary}</summary>
          <div class="collapsed-content">${widgetHtml}</div>
        </details>
      `;
    }

    return html`<div class="child" .style=${spanStyle} part="child" data-frame=${frame ?? nothing}>${widgetHtml}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'uw-compose': UwCompose;
  }
}
