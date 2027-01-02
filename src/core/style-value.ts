/** What ends a declaration, escapes a name, or is a function that loads something. */
const UNSAFE = /[;{}\\]|\/\*|\b(?:url|src|image|image-set|cross-fade|element)\(/i;

/**
 * A value of a spec that is written into a `style`. One that could start another declaration or make the browser load
 * an address is dropped (`''`) — a spec may come from a model or a document, and neither may reach past its widget.
 */
export function styleValue(value: unknown): string {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  return UNSAFE.test(text) ? '' : text;
}
