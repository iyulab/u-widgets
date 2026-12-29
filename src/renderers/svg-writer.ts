import { escapeHtml } from '../core/escape.js';

/** One element of a picture as ECharts' SVG renderer hands it over. */
export interface SvgNode {
  tag: string;
  attrs?: Record<string, unknown>;
  children?: (SvgNode | null | undefined)[];
  text?: string;
}

/**
 * Write a picture so it can be set in any page. ECharts writes one itself, and this differs from it in three ways:
 *
 * - Every value is escaped. ECharts writes attributes as they are, so a quoted font name broke the tag, and a colour taken from
 *   data could add an element.
 * - A strict content security policy drops `style` attributes, and with them the size and face of every word: the text styles
 *   are written as attributes.
 * - ECharts numbers its clip paths and patterns by a counter of the process (`zr12-c0`), so two pictures on one page could take
 *   each other's, and a rebuild changed every file: the ids start with `prefix`.
 */
export function writeSvg(node: SvgNode, prefix: string): string {
  const attributes = Object.entries(node.attrs ?? {}).flatMap(([name, value]) => {
    if (value === false || value == null || name === 'class' || name === 'pointer-events' || name.startsWith('ecmeta_')) return [];
    if (name === 'style') return textStyle(String(value));
    return [[name, String(value).replace(/^(url\(#|#)?zr\d+-/, (_, reference = '') => `${reference}${prefix}-`)]];
  });
  const open = `<${node.tag}${attributes.map(([name, value]) => ` ${name}="${escapeHtml(value)}"`).join('')}>`;
  const children = (node.children ?? []).filter((child) => child != null).map((child) => writeSvg(child, prefix));
  return `${open}${escapeHtml(node.text ?? '')}${children.length > 0 ? `\n${children.join('\n')}\n` : ''}</${node.tag}>`;
}

/** The font of a `style` attribute as attributes of their own. */
function textStyle(css: string): [name: string, value: string][] {
  return (css.match(/(?:"[^"]*"|'[^']*'|[^;"'])+/g) ?? []).flatMap((declaration): [string, string][] => {
    const [, name, value] = /^\s*(font(?:-(?:size|family|style|weight))?)\s*:\s*(.+?)\s*$/.exec(declaration) ?? [];
    if (!name) return [];
    if (name !== 'font') return [[name, value]];
    // `font` is a style only: as an attribute it does nothing.
    const [, before = '', size, family] = /^(.*?)([\d.]+px)\s+(.+)$/.exec(value) ?? [];
    const style = /italic|oblique/.exec(before)?.[0];
    const weight = /bold(?:er)?|lighter|\b\d{3}\b/.exec(before)?.[0];
    return Object.entries({ 'font-style': style, 'font-weight': weight, 'font-size': size, 'font-family': family }).filter((a): a is [string, string] => a[1] !== undefined);
  });
}
