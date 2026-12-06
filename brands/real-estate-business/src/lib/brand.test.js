import { describe, expect, it } from 'vitest';
import { MARK, drawMarkPdf, hexRgb, markSvg } from './brand.js';

// NorthKey's mark, in place of the base site's two squares. (rebrand.mjs copies
// this file over src/lib/brand.test.js along with brand.js.)
describe('the mark', () => {
  it('is a key split down the middle, earth on the left and tan on the right', () => {
    const svg = markSvg();
    expect(svg.match(/<path/g)).toHaveLength(2);
    expect(svg).toContain(`fill="${MARK.color}"`);
    expect(svg).toContain(`fill="${MARK.accent}"`);
    expect(svg).toContain(`scale(${MARK.fit.scale})`);
  });

  it('fits the 48-unit square with two units of padding, both halves meeting on the centre line', () => {
    const pts = [...MARK.polys.left, ...MARK.polys.right];
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    expect(Math.min(...xs)).toBeCloseTo(12.17, 1);
    expect(Math.max(...xs)).toBeCloseTo(35.83, 1);
    expect(Math.min(...ys)).toBeCloseTo(2, 1);
    expect(Math.max(...ys)).toBeCloseTo(46, 1);
    // Both halves start at the top point and run down the centre line.
    expect(MARK.polys.left[0]).toEqual([24, 2]);
    expect(MARK.polys.right[0]).toEqual([24, 2]);
  });

  it('draws both halves in a PDF, filled, at the asked-for size', () => {
    const fills = [];
    const paths = [];
    const doc = {
      setFillColor: (...c) => fills.push(c),
      lines: (deltas, x, y, scale, style, closed) => paths.push({ x, y, scale, style, closed }),
    };
    drawMarkPdf(doc, 10, 20, 24);
    expect(fills).toEqual([hexRgb(MARK.color), hexRgb(MARK.accent)]);
    expect(paths).toHaveLength(2);
    for (const p of paths) {
      expect(p.style).toBe('F');
      expect(p.closed).toBe(true);
      expect(p.scale).toEqual([0.5, 0.5]);
      expect(p.x).toBeCloseTo(10 + 24 * 0.5); // the top point, on the centre line
      expect(p.y).toBeCloseTo(20 + 2 * 0.5);
    }
  });
});
