import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { UWidgetSpec, UWidgetAction, UWidgetEvent } from '../core/types.js';
import { safeLinkUrl } from '../core/link.js';
import { validate, specErrorMessage, type ValidationIssue } from '../core/schema.js';
import { normalize } from '../core/normalize.js';
import { infer } from '../core/infer.js';
import { suggestWidget } from '../core/suggest.js';
import { widgetEntry, type WidgetEntry } from '../core/entries.js';
import { resolveLocale, onLocaleChange, getLocaleRevision, getLocaleStrings, localeStringsOf, formatTemplate, splitTemplate } from '../core/locale.js';
import { themeStyles } from '../styles/tokens.js';
import { normalizeFrame } from '../core/frame.js';
import { answeredState, actionButtonState } from '../core/answered.js';
import { isTone, toneStyles } from '../core/tone.js';
import { frameStyles } from '../styles/frames.js';
import { trackShadowWidget, untrackShadowWidget } from '../theme-sync.js';
import './uw-metric.js';
import './uw-gauge.js';
import './uw-table.js';
import './uw-form.js';
import './uw-compose.js';
import './uw-content.js';
import './uw-kv.js';
import './uw-code.js';
import './uw-citation.js';
import './uw-status.js';
import './uw-status-card.js';
import './uw-status-grid.js';
import './uw-bar-list.js';
import './uw-header.js';
import './uw-steps.js';
import './uw-rating.js';
import './uw-video.js';
import './uw-gallery.js';

/** Widget types already checked for a missing entry point — at most one console line per type per page. */
const checkedMissingEntries = new Set<string>();

/** What `options.empty` writes in place of a widget whose data is an empty list; nothing while there is no data at all. */
function emptyWords(spec: UWidgetSpec): string | undefined {
  const empty = (spec.options as Record<string, unknown> | undefined)?.empty;
  if (!Array.isArray(spec.data) || spec.data.length > 0) return undefined;
  if (empty === true) return localeStringsOf(spec).noRows;
  return typeof empty === 'string' && empty !== '' ? empty : undefined;
}

/**
 * How long an entry point may take to register before its absence is reported. A host that imports
 * the entry lazily (`import('@iyulab/u-widgets/charts')`, so it loads beside the app rather than in
 * front of it) renders its first widgets before the entry arrives; that is correct, not a mistake to
 * warn about. Only an entry still missing after this long is one the host never imported.
 */
const MISSING_ENTRY_GRACE_MS = 5000;

/**
 * <u-widget> — Entry point router element.
 * Reads spec.widget and delegates to the appropriate sub-component.
 *
 * Supports theme attribute: theme="dark" | theme="light" | (auto via color-scheme inheritance)
 */
@customElement('u-widget')
export class UWidget extends LitElement {
  static styles = [
    themeStyles,
    frameStyles,
    toneStyles,
    css`
      /* 세로 flex 인 이유: 이 엘리먼트는 라우터라 실제 위젯을 shadow 안에 «위임»하는데,
         display:block 이면 그 자식이 flex item 이 아니어서 호스트 높이가 위젯에 닿지 않는다.
         🔴실측: 자식 위젯이 스스로 수축할 준비를 갖춰도 이 줄이 block 인 동안에는
         자식이 자기 높이(차트 300px)를 유지하며 상자 밖으로 샜고, 픽셀이 1도 움직이지 않았다
         — 제약은 사슬 «최상단»에서 끊긴다. */
      :host {
        display: flex;
        flex-direction: column;
        container: u-widget / inline-size;
      }

      /* 위임된 위젯이 남은 높이를 갖는다. 태그를 열거하지 않는 이유는 그 목록이 곧 낡아
         새 위젯이 조용히 빠지는 자리가 되기 때문이다.
         ⚠[part=widget-container] 는 display:contents 라 자기 박스가 없고 그 자식이 flex
         item 이 된다 — 그래서 둘째 선택자가 필요하다. */
      :host > *,
      [part="widget-container"] > * {
        flex: 1 1 auto;
        min-height: 0;
      }

      .widget-title,
      .widget-description,
      .global-actions {
        flex: none;
      }

      .error-card {
        padding: 10px 14px;
        border-radius: 6px;
        border: 1px solid var(--u-widget-negative, #dc2626);
        background: color-mix(in srgb, var(--u-widget-negative, #dc2626) 8%, var(--u-widget-bg, #fff));
        font-size: var(--u-widget-font-size-label, 0.8125rem);
      }

      .error-header { font-weight: 600; color: var(--u-widget-negative-text, #dc2626); margin-bottom: 4px; }
      .error-list { margin: 0; padding-inline-start: 20px; color: var(--u-widget-text-secondary, #5b6777); }

      .fallback-card {
        padding: 10px 14px;
        border-radius: 6px;
        border: 1px dashed var(--u-widget-border, #e2e8f0);
        font-size: var(--u-widget-font-size-label, 0.8125rem);
      }
      .fallback-label { font-size: var(--u-widget-font-size-overline, 0.6875rem); font-weight: 600; color: var(--u-widget-text-secondary, #5b6777); margin-bottom: 6px; }
      .fallback-hint { font-size: var(--u-widget-font-size-caption, 0.75rem); color: var(--u-widget-primary-text, #4f46e5); margin-bottom: 6px; }
      .fallback-card pre { margin: 0; white-space: pre-wrap; font-size: var(--u-widget-font-size-caption, 0.75rem); color: var(--u-widget-text-secondary, #5b6777); max-height: 200px; overflow-y: auto; }

      /* 틀(frame)은 사슬에 한 겹을 더하므로 그 겹도 제약을 통과시켜야 한다. 모양은 frameStyles(core/frame.ts). */
      .card-container {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
      }

      .card-container > * {
        flex: 1 1 auto;
        min-height: 0;
      }

      /* 위 규칙과 특이성이 같고 뒤에 오므로, 제목은 여기서 다시 고정해야 한다. */
      .card-container > .widget-title,
      .card-container > .widget-description {
        flex: none;
      }

      /* ── shared action button styles ── */
      [part="widget-container"] {
        display: contents;
      }

      [part="action-btn"] {
        padding: 8px 20px;
        border-radius: 6px;
        font-size: var(--u-widget-font-size, 0.875rem);
        font-weight: 500;
        cursor: pointer;
        border: 1px solid var(--u-widget-border, #e2e8f0);
        background: var(--u-widget-bg, #fff);
        color: var(--u-widget-text, #1a1a2e);
        transition: all var(--u-widget-duration-fast, 150ms);
        font-family: inherit;
      }

      [part="action-btn"]:hover {
        background: var(--u-widget-surface, #f1f5f9);
      }

      [part="action-btn"][data-style='primary'] {
        background: var(--u-widget-primary, #4f46e5);
        color: var(--u-widget-on-primary, #fff);
        border-color: transparent;
      }

      [part="action-btn"][data-style='primary']:hover {
        opacity: 0.9;
      }

      [part="action-btn"][data-style='danger'] {
        background: var(--u-widget-negative, #dc2626);
        color: var(--u-widget-on-negative, #fff);
        border-color: transparent;
      }

      [part="action-btn"]:disabled {
        opacity: 0.5;
        cursor: default;
      }

      /* An answered actions widget (options.interactive false with options.chosen): the chosen one keeps its ink. */
      [part="action-btn"][aria-pressed='true']:disabled {
        opacity: 1;
        box-shadow: inset 0 0 0 2px var(--u-widget-text, #1a1a2e);
      }

      /* ── widget title ── */
      .widget-title {
        font-family: var(--u-widget-font-display);
        font-size: var(--u-widget-font-size, 0.875rem);
        font-weight: 600;
        /* A host that sets the title tokens draws the title as a filled strip (a band) or a filled tab; unset, it is plain text. */
        display: var(--u-widget-title-display, block);
        width: var(--u-widget-title-width, auto);
        max-width: 100%;
        box-sizing: border-box;
        background: var(--u-widget-title-bg, transparent);
        color: var(--u-widget-title-ink, var(--u-widget-text, #1a1a2e));
        padding: var(--u-widget-title-pad, 0);
        border-radius: var(--u-widget-title-radius, 0);
        margin: 0 0 8px 0;
      }

      /* On paper a title goes with what it names. */
      @media print {
        .widget-title,
        .widget-description { break-after: avoid; }
      }

      /* ── the line under the title ── */
      .widget-title[data-described] { margin-bottom: 2px; }
      .widget-description {
        font-family: var(--u-widget-font-family);
        margin: 0 0 8px 0;
        font-size: var(--u-widget-font-size-caption, 0.75rem);
        line-height: 1.35;
        color: var(--u-widget-text-secondary, #5b6777);
        overflow-wrap: anywhere;
      }

      /* ── the words in place of a list or a chart without rows ── */
      .empty {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        padding: 16px 8px;
        font-family: var(--u-widget-font-family);
        font-size: var(--u-widget-font-size, 0.875rem);
        line-height: 1.4;
        text-align: center;
        color: var(--u-widget-text-secondary, #5b6777);
        overflow-wrap: anywhere;
      }

      /* ── global action bar ── */
      .global-actions {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        padding-top: 10px;
        flex-wrap: wrap;
      }

      /* ── standalone actions widget ── */
      .actions-widget {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }

      .actions-widget[data-layout='column'] {
        flex-direction: column;
      }

      /* ── divider widget ── */
      .divider {
        display: flex;
        align-items: center;
        gap: 12px;
        color: var(--u-widget-text-secondary, #5b6777);
        font-size: var(--u-widget-font-size-caption, 0.75rem);
      }

      .divider::before,
      .divider::after {
        content: '';
        flex: 1;
        border-top: 1px solid var(--u-widget-border, #e2e8f0);
      }

      .divider:empty::after { display: none; }
      .divider:empty { border-top: 1px solid var(--u-widget-border, #e2e8f0); }
      .divider:empty::before { display: none; }

      .divider-spacing-small { margin: 4px 0; }
      .divider-spacing-default { margin: 12px 0; }
      .divider-spacing-large { margin: 24px 0; }

      /* ── header widget ── */

      /* ── responsive: narrow container ── */
      @container u-widget (max-width: 20rem) {
        .global-actions {
          flex-direction: column;
        }

        .global-actions [part="action-btn"] {
          width: 100%;
          text-align: center;
        }

        .actions-widget:not([data-layout='column']) {
          flex-direction: column;
        }

        .actions-widget [part="action-btn"] {
          width: 100%;
          text-align: center;
        }

        .card-container {
          padding: 12px 14px;
        }

        [part="action-btn"] {
          padding: 8px 14px;
          font-size: var(--u-widget-font-size-label, 0.8125rem);
        }

      }
    `,
  ];

  @property({
    type: Object,
    converter: {
      fromAttribute(value: string | null) {
        if (!value) return null;
        try {
          return JSON.parse(value);
        } catch (e) {
          console.warn('[@iyulab/u-widgets] u-widget: invalid JSON in the spec attribute:', (e as Error).message);
          return null;
        }
      },
    },
  })
  spec: UWidgetSpec | null = null;

  /** Theme override: "dark" | "light" | null (auto via color-scheme inheritance). */
  @property({ type: String, reflect: true })
  theme: string | null = null;

  /** Locale tag (e.g. 'ko', 'en-US'). Propagated to sub-components via spec.options.locale. */
  @property({ type: String, reflect: true })
  locale: string | null = null;

  /** Entry-point elements this instance is waiting on, so it re-renders once each is registered. */
  private _awaitedElements = new Set<string>();

  /** This widget's chrome strings — its own `locale`, else the default locale. */
  private get _strings() {
    return getLocaleStrings(resolveLocale(this.locale));
  }

  /** Locale subscription while connected, and the revision seen when detached (to catch up on re-attach). */
  private _unsubscribeLocale?: () => void;
  private _detachedLocaleRevision?: number;

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener('u-widget-internal', this._handleInternalEvent as EventListener);
    // A runtime language switch re-renders what is already on screen; a switch while detached is caught up now.
    this._unsubscribeLocale = onLocaleChange(() => this.requestUpdate());
    if (this._detachedLocaleRevision !== undefined && this._detachedLocaleRevision !== getLocaleRevision()) this.requestUpdate();
    this._detachedLocaleRevision = undefined;
    // Inside another element's shadow root the page-wide theme sync cannot find this widget; it reports itself.
    trackShadowWidget(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    untrackShadowWidget(this);
    this.removeEventListener('u-widget-internal', this._handleInternalEvent as EventListener);
    this._unsubscribeLocale?.();
    this._unsubscribeLocale = undefined;
    this._detachedLocaleRevision = getLocaleRevision();
  }

  private _handleInternalEvent = (e: CustomEvent<UWidgetEvent>) => {
    e.stopPropagation();
    this.dispatchEvent(
      new CustomEvent('u-widget-event', {
        detail: e.detail,
        bubbles: true,
        composed: true,
      }),
    );
  };

  render() {
    if (!this.spec) {
      return html`<slot></slot>`;
    }

    const result = validate(this.spec);
    if (!result.valid) {
      return this.renderError(result.issues);
    }

    const spec = normalize(this.spec);
    return this.renderWidget(spec);
  }

  private renderWidget(spec: UWidgetSpec) {
    const widget = spec.widget;

    // Auto-infer mapping if missing
    const mapping = spec.mapping ?? infer(widget, spec.data);
    let resolved = mapping ? { ...spec, mapping } : spec;

    // Propagate locale attribute to spec if not already set
    const effectiveLocale = resolveLocale(this.locale);
    if (effectiveLocale && !resolved.options?.locale) {
      resolved = {
        ...resolved,
        options: { ...resolved.options, locale: effectiveLocale },
      };
    }

    const t = this.theme;

    // Determine if actions should be rendered at router level
    // form/confirm handle their own actions; standalone "actions" widget also self-handles
    const selfHandlesActions = widget === 'form' || widget === 'confirm' || widget === 'actions';
    const globalActions = !selfHandlesActions ? (resolved.actions ?? []) : [];

    const words = emptyWords(resolved);
    let widgetHtml;
    if (words) widgetHtml = html`<div class="empty" part="empty">${words}</div>`;
    else switch (widget) {
      case 'metric':
      case 'stat-group':
        widgetHtml = html`<uw-metric .spec=${resolved} theme=${t ?? nothing} nested></uw-metric>`;
        break;
      case 'gauge':
      case 'progress':
        widgetHtml = html`<uw-gauge .spec=${resolved} theme=${t ?? nothing} nested></uw-gauge>`;
        break;
      case 'table':
      case 'list':
        widgetHtml = html`<uw-table .spec=${resolved} theme=${t ?? nothing} nested></uw-table>`;
        break;
      case 'form':
      case 'confirm':
        widgetHtml = html`<uw-form .spec=${resolved} theme=${t ?? nothing} nested></uw-form>`;
        break;
      case 'compose':
        widgetHtml = html`<uw-compose .spec=${resolved} theme=${t ?? nothing} nested></uw-compose>`;
        break;
      case 'markdown':
      case 'image':
      case 'callout':
        widgetHtml = html`<uw-content .spec=${resolved} theme=${t ?? nothing} nested></uw-content>`;
        break;
      case 'kv':
        widgetHtml = html`<uw-kv .spec=${resolved} theme=${t ?? nothing} nested></uw-kv>`;
        break;
      case 'code':
        widgetHtml = html`<uw-code .spec=${resolved} theme=${t ?? nothing} nested></uw-code>`;
        break;
      case 'citation':
        widgetHtml = html`<uw-citation .spec=${resolved} theme=${t ?? nothing} nested></uw-citation>`;
        break;
      case 'status':
        widgetHtml = html`<uw-status .spec=${resolved} theme=${t ?? nothing} nested></uw-status>`;
        break;
      case 'status-card':
        widgetHtml = html`<uw-status-card .spec=${resolved} theme=${t ?? nothing} nested></uw-status-card>`;
        break;
      case 'bar-list':
        widgetHtml = html`<uw-bar-list .spec=${resolved} theme=${t ?? nothing} nested></uw-bar-list>`;
        break;
      case 'status-grid':
        widgetHtml = html`<uw-status-grid .spec=${resolved} theme=${t ?? nothing} nested></uw-status-grid>`;
        break;
      case 'steps':
        widgetHtml = html`<uw-steps .spec=${resolved} theme=${t ?? nothing} nested></uw-steps>`;
        break;
      case 'rating':
        widgetHtml = html`<uw-rating .spec=${resolved} theme=${t ?? nothing} nested></uw-rating>`;
        break;
      case 'video':
        widgetHtml = html`<uw-video .spec=${resolved} theme=${t ?? nothing} nested></uw-video>`;
        break;
      case 'gallery':
        widgetHtml = html`<uw-gallery .spec=${resolved} theme=${t ?? nothing} nested></uw-gallery>`;
        break;
      case 'actions':
        widgetHtml = this.renderActionsWidget(resolved);
        break;
      case 'divider':
        widgetHtml = this.renderDivider(resolved);
        break;
      case 'header':
        widgetHtml = html`<uw-header .spec=${resolved} theme=${t ?? nothing} nested></uw-header>`;
        break;
      default:
        // chart.* types are handled by uw-chart if loaded (separate entry point)
        if (widget.startsWith('chart.') && customElements.get('uw-chart')) {
          widgetHtml = html`<uw-chart .spec=${resolved} theme=${t ?? nothing} nested></uw-chart>`;
          break;
        }
        // math is handled by uw-math if loaded (separate entry point)
        if (widget === 'math' && customElements.get('uw-math')) {
          widgetHtml = html`<uw-math .spec=${resolved} theme=${t ?? nothing} nested></uw-math>`;
          break;
        }
        {
          const needed = widgetEntry(widget);
          if (needed) return this.renderMissingEntry(resolved, needed);
        }
        return this.renderFallback(resolved);
    }

    // Render title above widget (skip for types that consume title themselves)
    const titleExcluded = widget === 'header' || widget === 'actions' || widget === 'divider' || widget === 'compose';
    // A confirm writes its description beside its buttons itself.
    const described = !titleExcluded && widget !== 'confirm' && !!resolved.description;
    const headed = described || (!titleExcluded && !!resolved.title);
    const titleHtml = headed
      ? html`${resolved.title ? html`<div class="widget-title" part="title" ?data-described=${described}>${resolved.title}</div>` : nothing}${described ? html`<div class="widget-description" part="description">${resolved.description}</div>` : nothing}`
      : nothing;

    // Draw the widget in its frame (core/frame.ts) when options.frame names one
    const frame = normalizeFrame((resolved.options as Record<string, unknown>)?.frame, 'u-widget');
    if (frame) {
      const compact = (resolved.options as Record<string, unknown>)?.compact === true;
      // The glow frame takes the widget's tone, but the tone lives inside the widget's own shadow — so the frame is told it here,
      // from the data a single widget names its state in (`tone`), the same word the widget reads it by.
      const data = resolved.data as Record<string, unknown> | unknown[] | null | undefined;
      const tone = data && typeof data === 'object' && !Array.isArray(data) && isTone(data.tone) ? data.tone : undefined;
      widgetHtml = html`<div class="card-container" part="card" data-frame=${frame} data-compact=${compact ? '' : nothing} data-tone=${tone ?? nothing}>${titleHtml}${widgetHtml}</div>`;
    } else if (titleHtml !== nothing) {
      widgetHtml = html`${titleHtml}${widgetHtml}`;
    }

    // Append global action bar if actions are present
    if (globalActions.length > 0) {
      const actionButtons = globalActions.map((a) => html`
        <button
          data-style=${a.style ?? 'default'}
          ?disabled=${a.disabled}
          @click=${() => this._dispatchAction(resolved, a)}
          part="action-btn"
        >${a.label}</button>
      `);
      return html`<div part="widget-container">${widgetHtml}<div class="global-actions" part="actions">${actionButtons}</div></div>`;
    }

    return widgetHtml;
  }

  /** Render standalone "actions" widget — a group of action buttons. */
  private renderActionsWidget(spec: UWidgetSpec) {
    const actions = spec.actions ?? [];
    if (actions.length === 0) return nothing;

    const options = (spec.options ?? {}) as Record<string, unknown>;
    const layout = String(options.layout ?? 'wrap');
    const state = answeredState(spec);

    return html`
      <div class="actions-widget" data-layout=${layout} part="actions" role="group" aria-label=${spec.title ?? this._strings.actions}>
        ${actions.map((a) => {
          const button = actionButtonState(a, state);
          return html`
          <button
            data-style=${a.style ?? 'default'}
            ?disabled=${button.disabled}
            aria-pressed=${button.pressed ?? nothing}
            @click=${() => this._dispatchAction(spec, a)}
            part="action-btn"
          >${a.label}</button>
        `;
        })}
      </div>
    `;
  }

  /** Render inline divider widget. */
  private renderDivider(spec: UWidgetSpec) {
    const options = (spec.options ?? {}) as Record<string, unknown>;
    const label = options.label as string | undefined;
    const spacing = String(options.spacing ?? 'default');

    return html`
      <div class="divider divider-spacing-${spacing}" part="divider" role="separator">
        ${label ?? nothing}
      </div>
    `;
  }

  /** Render inline header widget. */

  /** Dispatch an action event from the global action bar or actions widget. */
  private _dispatchAction(spec: UWidgetSpec, action: UWidgetAction) {
    if (action.action === 'navigate' && action.url) {
      const url = safeLinkUrl(action.url);
      if (url !== undefined) window.open(url, '_blank', 'noopener');
      return;
    }

    this.dispatchEvent(
      new CustomEvent('u-widget-event', {
        detail: {
          type: 'action',
          widget: spec.widget,
          id: spec.id,
          action: action.action,
          data: action.url ? { url: action.url } : undefined,
        } satisfies UWidgetEvent,
        bubbles: true,
        composed: true,
      }),
    );
  }

  /**
   * A known widget whose element lives in an entry point that has not been imported. Says which
   * entry is missing — in the card, and once per type in the console if it is still missing after a
   * short grace (a lazily imported entry is on its way, not forgotten) — instead of a generic fallback
   * whose label (the spec title) reads like a rendered widget. Re-renders when the element is
   * registered later, so a lazily imported entry takes over without the host doing anything.
   */
  private renderMissingEntry(spec: UWidgetSpec, needed: WidgetEntry) {
    if (!checkedMissingEntries.has(spec.widget)) {
      checkedMissingEntries.add(spec.widget);
      const widget = spec.widget;
      setTimeout(() => {
        if (!customElements.get(needed.element)) console.warn(`[@iyulab/u-widgets] u-widget: "${widget}" needs import '${needed.entry}'`);
      }, MISSING_ENTRY_GRACE_MS);
    }
    if (!this._awaitedElements.has(needed.element)) {
      this._awaitedElements.add(needed.element);
      void customElements.whenDefined(needed.element).then(() => this.requestUpdate());
    }
    const [addBefore, addAfter] = splitTemplate(this._strings.addImportHint, 'import');
    const importLine = `import '${needed.entry}'`; // code, not prose — it stays as written in every locale
    return html`
      <div class="fallback-card" part="fallback" data-missing-entry=${needed.entry}>
        <div class="fallback-label">${formatTemplate(this._strings.moduleNotLoaded, { widget: spec.widget })}</div>
        <div class="fallback-hint">${addBefore}<code>${importLine}</code>${addAfter}</div>
        <pre part="json"><code>${JSON.stringify(spec, null, 2)}</code></pre>
      </div>
    `;
  }

  private renderFallback(spec: UWidgetSpec) {
    const suggestion = suggestWidget(spec.widget);
    const [meanBefore, meanAfter] = splitTemplate(this._strings.didYouMean, 'suggestion');
    return html`
      <div class="fallback-card" part="fallback">
        <div class="fallback-label">${spec.title ?? formatTemplate(this._strings.unknownWidget, { widget: spec.widget })}</div>
        ${suggestion ? html`<div class="fallback-hint">${meanBefore}<strong>${suggestion}</strong>${meanAfter}</div>` : ''}
        <pre part="json"><code>${JSON.stringify(spec, null, 2)}</code></pre>
      </div>
    `;
  }

  private renderError(issues: ValidationIssue[]) {
    return html`
      <div class="error-card" part="error">
        <div class="error-header">
          <span aria-hidden="true">&#x26A0;</span>
          <span>${this._strings.invalidSpec}</span>
        </div>
        <ul class="error-list">
          ${issues.map((issue) => html`<li>${specErrorMessage(issue, this._strings)}</li>`)}
        </ul>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-widget': UWidget;
  }
  // Bubbles and is composed, so a listener on `document` or any ancestor sees it typed too.
  interface GlobalEventHandlersEventMap {
    'u-widget-event': CustomEvent<UWidgetEvent>;
  }
}
