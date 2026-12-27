import { LitElement, html, css, nothing } from 'lit';
import { escapeHtml } from '../core/escape.js';
import { customElement, property } from 'lit/decorators.js';
import type { UWidgetSpec } from '../core/types.js';
import { themeStyles } from '../styles/tokens.js';
import { normalizeTone, toneStyles } from '../core/tone.js';
import { getLocaleStrings } from '../core/locale.js';
import { checkMediaUrl } from '../core/media.js';
import { mediaBlocked, mediaBlockedStyles } from '../styles/media-blocked.js';

/**
 * <uw-content> — Content widget: `markdown`, `image` and `callout`.
 *
 * Markdown is rendered with its HTML escaped; an image address is checked before it is loaded; a callout is a toned notice
 * with an optional title and a body.
 */
@customElement('uw-content')
export class UwContent extends LitElement {
  static styles = [themeStyles, toneStyles, mediaBlockedStyles, css`
    /* 세로 flex 인 이유: 아래 렌더 루트(markdown · image · callout)가 flex item 이어야 호스트
       제약이 그것에 닿는다. display:block 이면 루트의 flex 선언이 무시된다. */
    :host {
      display: flex;
      /* 위치 지정 — 안의 숨김 문구(절대 위치 · 1px)의 포함 블록이 이 요소가 된다. 없으면 포함 블록이 문서 전체라 호스트의
         overflow 감싸개를 건너뛰고 그 정적 위치에서 문서를 늘렸다(위치 지정되지 않은 스크롤 상자 안에서). */
      position: relative;
      flex-direction: column;
      font-family: var(--u-widget-font-family);
      container: uw-content / inline-size;
    }

    /* ── markdown ── */
    /* 이 파일은 세 위젯(markdown · image · callout)을 렌더하고, 셋의 렌더 루트가 각각
       호스트 제약을 받아야 한다. 제약이 없으면 flex-basis 가 auto 라 종전처럼 내용 높이로
       자란다. */
    .markdown {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      font-size: var(--u-widget-font-size, 0.875rem);
      line-height: 1.6;
      color: var(--u-widget-text, #1a1a2e);
    }

    .markdown p {
      margin: 0.5em 0;
    }

    .markdown h1,
    .markdown h2,
    .markdown h3,
    .markdown h4 {
      margin: 0.75em 0 0.25em;
      font-weight: 600;
      color: var(--u-widget-text, #1a1a2e);
    }

    .markdown h1 { font-size: 1.5rem; }
    .markdown h2 { font-size: 1.25rem; }
    .markdown h3 { font-size: 1.1rem; }
    .markdown h4 { font-size: 1rem; }

    .markdown strong { font-weight: 600; }
    .markdown em { font-style: italic; }

    .markdown code {
      background: var(--u-widget-surface, #f1f5f9);
      padding: 0.15em 0.4em;
      border-radius: 3px;
      font-size: var(--u-widget-font-size-label, 0.8125rem);
      font-family: var(--u-widget-font-mono);
    }

    .markdown pre {
      background: var(--u-widget-surface, #f1f5f9);
      padding: 12px;
      border-radius: 6px;
      overflow-x: auto;
      font-size: var(--u-widget-font-size-label, 0.8125rem);
    }

    .markdown pre code {
      background: none;
      padding: 0;
    }

    .markdown ul,
    .markdown ol {
      padding-inline-start: 1.5em;
      margin: 0.5em 0;
    }

    .markdown blockquote {
      border-inline-start: 3px solid var(--u-widget-border, #e2e8f0);
      padding-inline-start: 12px;
      margin: 0.5em 0;
      color: var(--u-widget-text-secondary, #5b6777);
    }

    .markdown a {
      color: var(--u-widget-primary-text, #4f46e5);
      text-decoration: none;
    }

    .markdown a:hover {
      text-decoration: underline;
    }

    .markdown table {
      width: 100%;
      border-collapse: collapse;
      margin: 0.5em 0;
      font-size: var(--u-widget-font-size-label, 0.8125rem);
    }

    .markdown th,
    .markdown td {
      border: 1px solid var(--u-widget-border, #e2e8f0);
      padding: 6px 10px;
    }

    .markdown th {
      background: var(--u-widget-surface, #f1f5f9);
      font-weight: 600;
      text-align: start;
    }

    .markdown [data-align="left"] {
      text-align: left; /* physical-ok: the author wrote :--- for the left side */
    }

    .markdown [data-align="center"] {
      text-align: center;
    }

    .markdown [data-align="right"] {
      text-align: right; /* physical-ok: the author wrote ---: for the right side */
    }

    .markdown hr {
      border: none;
      border-top: 1px solid var(--u-widget-border, #e2e8f0);
      margin: 1em 0;
    }

    /* ── image ── */
    /* 호스트가 높이(height 또는 max-height)를 주면 그림을 종횡비 그대로 줄여 상자 안에 둔다
       (스크롤하지 않는다). 세로는 flex 축소가 맡는다 — 제약이 없으면 줄 일이 없어 종전처럼 가로만
       제약된다. 캡션은 줄지 않고(flex: none) 남은 높이를 그림이 갖는다. 비율은 object-fit 이 지킨다.
       uw-gauge · uw-video 와 같은 규칙이다. */
    .image-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      text-align: center;
    }

    .image-container img {
      flex: 0 1 auto;
      min-height: 0;
      max-width: 100%;
      height: auto;
      object-fit: contain;
      border-radius: 6px;
    }

    .image-caption {
      flex: none;
      margin-top: 6px;
      font-size: var(--u-widget-font-size-label, 0.8125rem);
      color: var(--u-widget-text-secondary, #5b6777);
    }

    /* ── callout ── */
    .callout {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      padding: 12px 16px;
      border-radius: 6px;
      border-inline-start: 4px solid;
      font-size: var(--u-widget-font-size, 0.875rem);
      line-height: 1.5;
    }

    .callout {
      background: color-mix(in srgb, var(--tone) 12%, var(--u-widget-bg, #fff));
      border-inline-start-color: var(--tone);
      color: var(--u-widget-text, #1a1a2e);
    }

    .callout-title {
      font-weight: 600;
      margin-bottom: 4px;
    }

    @container uw-content (max-width: 20rem) {
      .markdown {
        font-size: var(--u-widget-font-size-label, 0.8125rem);
      }

      .markdown h1 { font-size: 1.25rem; }
      .markdown h2 { font-size: 1.1rem; }
      .markdown h3 { font-size: 1rem; }

      .callout {
        padding: 8px 12px;
        font-size: var(--u-widget-font-size-label, 0.8125rem);
      }

      .image-caption {
        font-size: var(--u-widget-font-size-caption, 0.75rem);
      }
    }

    /* 새 창 알림 — 화면에는 없고 링크의 접근성 이름에만 붙는다(KWCAG 7.2.1). */
    .new-tab-hint {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
    }
  `];

  @property({ type: Object })
  spec: UWidgetSpec | null = null;

  @property({ type: String, reflect: true })
  theme: string | null = null;

  render() {
    if (!this.spec) return nothing;

    switch (this.spec.widget) {
      case 'markdown':
        return this.renderMarkdown();
      case 'image':
        return this.renderImage();
      case 'callout':
        return this.renderCallout();
      default:
        return nothing;
    }
  }

  private renderMarkdown() {
    const data = this.spec!.data;
    const content = typeof data === 'string'
      ? data
      : (data as Record<string, unknown>)?.content as string ?? '';

    if (!content) return nothing;

    // html-sink: parseMarkdown escapes the whole text first (quotes too — a link's href is an attribute), then adds its own markup
    return html`<div class="markdown" part="markdown"
      .innerHTML=${this.parseMarkdown(content)}
    ></div>`;
  }

  private renderImage() {
    const data = this.spec!.data as Record<string, unknown>;
    if (!data) return nothing;

    const rawSrc = String(data.src ?? '');
    const alt = String(data.alt ?? '');
    const caption = data.caption as string | undefined;
    const media = checkMediaUrl(rawSrc);

    if (!media.src && !media.blocked) return nothing;

    return html`<div class="image-container" part="image">
      ${media.blocked ? mediaBlocked(alt) : html`<img src=${media.src} alt=${alt} loading="lazy" />`}
      ${caption ? html`<div class="image-caption" part="caption">${caption}</div>` : nothing}
    </div>`;
  }

  private renderCallout() {
    const data = this.spec!.data as Record<string, unknown>;
    if (!data) return nothing;

    const message = String(data.message ?? '');
    const tone = normalizeTone(data.tone, 'uw-content') ?? 'info';
    const title = data.title as string | undefined;

    // A callout is announced as it appears: a warning at once, the rest at the next pause. A host that shows content
    // already written (a saved report, an earlier conversation) is not telling the user anything new, so `options.live: 'off'`
    // draws it as a plain note.
    const live = this.spec!.options?.live !== 'off';
    const isUrgent = live && (tone === 'warn' || tone === 'alarm');
    return html`<div class="callout" part="callout" data-tone=${tone} role=${isUrgent ? 'alert' : 'note'} aria-live=${live ? (isUrgent ? 'assertive' : 'polite') : nothing}>
      ${title ? html`<div class="callout-title" part="callout-title">${title}</div>` : nothing}
      <div part="callout-message">${message}</div>
    </div>`;
  }

  /**
   * Minimal markdown parser — handles the most common patterns.
   * Intentionally lightweight; does NOT pull in a full markdown library.
   */
  private parseMarkdown(text: string): string {
    // Code and links are cut out into placeholders before inline formatting runs, so `*` inside
    // them stays literal and a link's href is never rewritten by a later rule.
    const held: string[] = [];
    const hold = (markup: string) => `${held.push(markup) - 1}`;
    let result = escapeHtml(text.replace(/[]/g, ''));

    // Headers (must be at start of line)
    result = result.replace(/^#### (.+)$/gm, '<h4>$1</h4>');
    result = result.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    result = result.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    result = result.replace(/^# (.+)$/gm, '<h1>$1</h1>');

    // Horizontal rule
    result = result.replace(/^---$/gm, '<hr>');

    // Code blocks (``` ... ```)
    result = result.replace(/```[\s\S]*?```/g, (match) => {
      const inner = match.slice(3, -3).replace(/^\w*\n/, ''); // Remove language hint
      return hold(`<pre><code>${inner}</code></pre>`);
    });

    // Tables (must be before inline formatting)
    result = result.replace(
      /^(\|.+\|)\n(\|[\s:|-]+\|)\n((?:\|.+\|\n?)+)/gm,
      (_match, headerLine: string, sepLine: string, bodyBlock: string) => {
        const parseCells = (line: string) =>
          line.split('|').slice(1, -1).map(c => c.trim());
        const headers = parseCells(headerLine);
        const aligns = parseCells(sepLine).map(s => {
          if (s.startsWith(':') && s.endsWith(':')) return 'center';
          if (s.endsWith(':')) return 'right';
          return s.startsWith(':') ? 'left' : null; // no colon: the reading direction decides
        });
        const alignAttr = (i: number) => aligns[i] ? ` data-align="${aligns[i]}"` : '';
        const rows = bodyBlock.trim().split('\n').map(parseCells);

        // html-sink: attr — the alignment is one of three fixed literals (a `style` attribute here is refused by a strict CSP); header and cell text was escaped above
        const ths = headers.map((h, i) =>
          `<th scope="col"${alignAttr(i)}>${h}</th>`).join('');
        // html-sink: attr — same fixed alignment literals as the header cells
        const trs = rows.map(row =>
          '<tr>' + row.map((c, i) =>
            `<td${alignAttr(i)}>${c}</td>`).join('') + '</tr>').join('');

        return `<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
      },
    );

    // Inline code
    result = result.replace(/`([^`]+)`/g, (_m, code: string) => hold(`<code>${code}</code>`));

    // Links (sanitize href to block javascript:/data:/vbscript: XSS). The text was escaped above,
    // quotes included, so the href cannot close its attribute.
    result = result.replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      (_match, text: string, href: string) => {
        const safe = this.sanitizeUrl(href);
        const hint = escapeHtml(this._locale.opensInNewTab);
        // html-sink: attr url — the href text was escaped above (quotes included) and the protocol is checked by sanitizeUrl
        return hold(`<a href="${safe}" target="_blank" rel="noopener">${this.inlineFormat(text)}<span class="new-tab-hint">${hint}</span></a>`);
      },
    );

    // Bold and italic
    result = this.inlineFormat(result);

    // Placeholders back — a held link's text may itself hold inline code.
    while (/\d+/.test(result)) {
      result = result.replace(/(\d+)/g, (_m, i: string) => held[Number(i)]);
    }

    // Blockquotes
    result = result.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');

    // Ordered lists
    result = result.replace(/^\d+\. (.+)$/gm, '<li data-ol>$1</li>');
    result = result.replace(/(<li data-ol>.*<\/li>\n?)+/g, (m) =>
      `<ol>${m.replace(/ data-ol/g, '')}</ol>`);

    // Unordered lists
    result = result.replace(/^- (.+)$/gm, '<li>$1</li>');
    result = result.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

    // Paragraphs (double newlines)
    result = result.replace(/\n\n+/g, '</p><p>');
    if (!result.startsWith('<h') && !result.startsWith('<ul') && !result.startsWith('<ol') && !result.startsWith('<pre') && !result.startsWith('<blockquote') && !result.startsWith('<hr')) {
      result = `<p>${result}</p>`;
    }

    // Single newlines → <br> (protect content inside <pre> blocks)
    result = result.replace(/<pre>[\s\S]*?<\/pre>/g, (m) =>
      m.replace(/\n/g, '\x00NL\x00'));
    result = result.replace(/\n/g, '<br>');
    result = result.replace(/\x00NL\x00/g, '\n');

    return result;
  }

  private inlineFormat(text: string): string {
    return text
      .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  private sanitizeUrl(url: string): string {
    // Strip all whitespace + zero-width/invisible Unicode characters
    const stripped = url.replace(/[\s\u200B\u200C\u200D\uFEFF\u00AD\u200E\u200F]/g, '');
    if (/^(javascript|data|vbscript):/i.test(stripped)) return '';
    return url;
  }

  private get _locale() {
    const locale = this.spec?.options?.locale;
    return getLocaleStrings(typeof locale === 'string' ? locale : undefined);
  }

}

declare global {
  interface HTMLElementTagNameMap {
    'uw-content': UwContent;
  }
}
