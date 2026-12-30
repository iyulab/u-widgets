import { css, noChange } from 'lit';
import { AsyncDirective, directive, PartType, type ElementPart, type PartInfo } from 'lit/async-directive.js';

/*
 * A box that scrolls sideways says so only by its scrollbar, and phones and macOS hide that at rest: the last column is
 * cut through a letter and reads as broken. The box carries `data-more-left` / `data-more-right` while there is something
 * to scroll to on that side, and `scrollEdgeStyles` fades that edge. A mask, not a shadow of some colour: it needs to know
 * nothing about the ground the widget stands on.
 */

class ScrollEdgesDirective extends AsyncDirective {
  private box?: HTMLElement;
  private observer?: ResizeObserver;

  constructor(info: PartInfo) {
    super(info);
    if (info.type !== PartType.ELEMENT) throw new Error('scrollEdges() goes on an element, not in an attribute');
  }

  render() { return noChange; }

  override update(part: ElementPart) {
    if (this.box !== part.element) {
      this.stop();
      this.box = part.element as HTMLElement;
      if (this.isConnected) this.start();
    }
    return noChange;
  }

  private start() {
    if (!this.box) return;
    this.box.addEventListener('scroll', this.measure, { passive: true });
    // No observer (a test DOM such as jsdom): there is no layout to follow either.
    if (typeof ResizeObserver !== 'function') return;
    this.observer = new ResizeObserver(this.measure);
    this.observer.observe(this.box);
    // What is inside grows without the box growing.
    for (const child of this.box.children) this.observer.observe(child);
  }

  private stop() {
    this.box?.removeEventListener('scroll', this.measure);
    this.observer?.disconnect();
    this.observer = undefined;
  }

  private measure = () => {
    const box = this.box!;
    const hidden = box.scrollWidth - box.clientWidth;
    // From the left edge in either direction of writing: right to left, `scrollLeft` runs from 0 down to minus the hidden width.
    const rtl = getComputedStyle(box).direction === 'rtl';
    const left = rtl ? hidden + box.scrollLeft : box.scrollLeft;
    // A pixel of slack: widths are rounded, the position is not.
    box.toggleAttribute('data-more-left', left > 1);
    box.toggleAttribute('data-more-right', hidden - left > 1);
  };

  protected override disconnected() { this.stop(); }
  protected override reconnected() { this.start(); }
}

/** `<div ${scrollEdges()}>` — marks the sides on which the box has more to scroll to. */
export const scrollEdges = directive(ScrollEdgesDirective);

export const scrollEdgeStyles = css`
  [data-more-left], [data-more-right] {
    --_fade-left: 0px;
    --_fade-right: 0px;
    -webkit-mask-image: linear-gradient(to right, transparent, #000 var(--_fade-left), #000 calc(100% - var(--_fade-right)), transparent);
    mask-image: linear-gradient(to right, transparent, #000 var(--_fade-left), #000 calc(100% - var(--_fade-right)), transparent);
  }
  [data-more-left] { --_fade-left: 28px; }
  [data-more-right] { --_fade-right: 28px; }

  /* Nothing scrolls on paper. */
  @media print {
    [data-more-left], [data-more-right] { -webkit-mask-image: none; mask-image: none; }
  }
`;
