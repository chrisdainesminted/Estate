import { describe, expect, it } from 'vitest';
import { ICON, MARK, drawMarkPdf, headerMark, hexRgb, iconSvg, markSvg } from './brand.js';

// NorthKey's mark, in place of the base site's two squares. (rebrand.mjs copies
// this file over src/lib/brand.test.js along with brand.js.)
describe('the mark', () => {
  it('draws the trees and the slider in two colours', () => {
    const svg = markSvg('currentColor', '#123456');
    expect(svg).toContain(MARK.paths.dark);
    expect(svg).toContain(MARK.paths.tan);
    expect(svg.match(/currentColor/g)).toHaveLength(2);
    expect(svg.match(/#123456/g)).toHaveLength(2);
  });

  it('stays inside its viewBox', () => {
    const [x, y, w, h] = MARK.viewBox.split(' ').map(Number);
    for (const path of [MARK.paths.dark, MARK.paths.tan]) {
      for (const [, px, py] of path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
        expect(Number(px)).toBeGreaterThanOrEqual(x);
        expect(Number(px)).toBeLessThanOrEqual(x + w);
        expect(Number(py)).toBeGreaterThanOrEqual(y);
        expect(Number(py)).toBeLessThanOrEqual(y + h);
      }
    }
  });

  it('stands alone in page headers, without the name', () => {
    expect(headerMark('NorthKey')).not.toContain('NorthKey');
  });

  it('keeps the single tree inside the bounds it gives', () => {
    const pts = [...ICON.dark, ...ICON.tan].flat();
    const [x, y, w, h] = ICON.bounds;
    expect(Math.min(...pts.map((p) => p[0]))).toBeCloseTo(x, 1);
    expect(Math.max(...pts.map((p) => p[0]))).toBeCloseTo(x + w, 1);
    expect(Math.min(...pts.map((p) => p[1]))).toBeCloseTo(y, 1);
    expect(Math.max(...pts.map((p) => p[1]))).toBeCloseTo(y + h, 1);
    expect(iconSvg()).toContain(MARK.accent);
  });

  it('draws the single tree in a PDF, filled, at the asked-for size', () => {
    const fills = [];
    const paths = [];
    const doc = { setFillColor: (...c) => fills.push(c), lines: (deltas, x, y, scale, style, closed) => paths.push({ x, y, scale, style, closed }) };
    drawMarkPdf(doc, 10, 20, 16);
    expect(fills).toEqual([hexRgb(MARK.color), hexRgb(MARK.accent)]);
    expect(paths).toHaveLength(ICON.dark.length + ICON.tan.length);
    for (const p of paths) {
      expect(p.style).toBe('F');
      expect(p.closed).toBe(true);
      expect(p.scale).toEqual([0.2, 0.2]);
      expect(p.x).toBeGreaterThanOrEqual(10);
      expect(p.x).toBeLessThanOrEqual(26);
    }
  });
});
