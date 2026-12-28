/** What laying words out over a drawn chart reads of it. */
export interface DrawnChart {
  convertToPixel(finder: never, value: never): unknown;
  containPixel(finder: never, value: never): boolean;
  getOption(): unknown;
  getWidth(): number;
  getHeight(): number;
}

/** The width of a text in a CSS font, in pixels. */
export type MeasureText = (text: string, font: string) => number;

/** Where a chart puts a value, in pixels. */
export function pixelOf(chart: DrawnChart, finder: object, value: unknown): unknown {
  return chart.convertToPixel(finder as never, value as never);
}

/** The area between a drawn chart's axes, in pixels from its top left corner; `null` for one without axes. */
export function plotAreaOf(chart: DrawnChart): { x: number; y: number; width: number; height: number } | null {
  const [w, h] = [chart.getWidth(), chart.getHeight()];
  if (!(chart.getOption() as { grid?: unknown } | undefined)?.grid) return null;
  const holds = (x: number, y: number) => chart.containPixel({ gridIndex: 0 } as never, [x, y] as never);
  for (let y = 0; y <= h; y++) {
    for (let x = 0; x <= w; x += 4) {
      if (!holds(x, y)) continue;
      let [left, right, bottom] = [x, x, y];
      while (left > 0 && holds(left - 1, y)) left--;
      while (right < w && holds(right + 1, y)) right++;
      while (bottom < h && holds(x, bottom + 1)) bottom++;
      return { x: left, y, width: right - left, height: bottom - y };
    }
  }
  return null;
}
