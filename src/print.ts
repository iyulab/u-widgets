/**
 * A chart is a canvas: it is not laid out again for paper, and it keeps the colours it was drawn with. So charts are drawn
 * for paper when the browser says it is about to print, and for the screen again afterwards.
 */
interface PrintedElement extends Element {
  /** Draw for paper, at once and in the end state — the browser takes the page as it stands when this returns. */
  beginPrint(): void;
  endPrint(): void;
}

const elements = new Set<PrintedElement>();
/** The widgets put in the light theme for paper, and the `theme` each had. */
const lit = new Map<Element, string | null>();
let installed = false;

/** The element whose tokens a nested one inherits. */
function outermost(el: Element): Element {
  const root = el.getRootNode();
  return el.hasAttribute('nested') && root instanceof ShadowRoot ? outermost(root.host) : el;
}

function begin(): void {
  for (const el of elements) {
    const host = outermost(el);
    if (lit.has(host) || host.getAttribute('theme') === 'light') continue;
    lit.set(host, host.getAttribute('theme'));
    host.setAttribute('theme', 'light');
  }
  elements.forEach((el) => el.beginPrint());
}

function end(): void {
  lit.forEach((theme, host) => (theme === null ? host.removeAttribute('theme') : host.setAttribute('theme', theme)));
  lit.clear();
  elements.forEach((el) => el.endPrint());
}

/** Draws `el` for paper whenever the page is printed. Returns the function that stops it. */
export function drawForPrint(el: PrintedElement): () => void {
  if (!installed && typeof window !== 'undefined') {
    installed = true;
    window.addEventListener('beforeprint', begin);
    window.addEventListener('afterprint', end);
  }
  elements.add(el);
  return () => { elements.delete(el); };
}
