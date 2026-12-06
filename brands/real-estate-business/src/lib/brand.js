// The NorthKey mark: a key whose head is a diamond compass point, split down
// the middle — earth brown on the left with the stem, tan on the right with
// the teeth. Logo.jsx, the city-page headers, the PDFs, public/favicon.svg and
// the app icons all draw this geometry, in COLOR.
// (This file replaces src/lib/brand.js on the NorthKey copy of the site;
// see scripts/rebrand.mjs.)

// The drawing is 90 x 167.4 units, from x 55 and y 16. FIT puts it in the
// 48-unit square with 2 units of padding: 23.66 wide, 44 tall, centred.
const FIT = { scale: 0.262843, dx: -2.284, dy: -2.206 };

export const MARK = {
  color: '#4A2F1F',
  accent: '#BA9160',
  fit: FIT,
  paths: {
    left: 'M100 16L100 41.46L80.46 61L100 80.54L100 183.4L93.5 183.4Q91 183.4 91 180.9L91 97L56.77 62.77Q55 61 56.77 59.23Z',
    right:
      'M100 16L143.23 59.23Q145 61 143.23 62.77L109 97L109 136.6L128.2 136.6Q129.7 136.6 129.7 138.1L129.7 147.7Q129.7 149.2 128.2 149.2L109 149.2L109 158.2L119.2 158.2Q120.7 158.2 120.7 159.7L120.7 169.3Q120.7 170.8 119.2 170.8L109 170.8L109 180.9Q109 183.4 106.5 183.4L100 183.4L100 80.54L119.54 61L100 41.46Z',
  },
  // The same two halves as plain polygons, already in the 48-unit square, for
  // the PDFs: jsPDF has no path parser, and its 2.5-unit corner rounds are
  // below a printed millimetre anyway.
  polys: {
    left: [
      [24, 2],
      [24, 8.692],
      [18.863, 13.828],
      [24, 18.964],
      [24, 46],
      [21.634, 46],
      [21.634, 23.29],
      [12.172, 13.828],
    ],
    right: [
      [24, 2],
      [35.828, 13.828],
      [26.366, 23.29],
      [26.366, 33.699],
      [31.807, 33.699],
      [31.807, 37.011],
      [26.366, 37.011],
      [26.366, 39.376],
      [29.441, 39.376],
      [29.441, 42.688],
      [26.366, 42.688],
      [26.366, 46],
      [24, 46],
      [24, 18.964],
      [29.136, 13.828],
      [24, 8.692],
    ],
  },
};

/** The whole mark as SVG elements (inside a 0 0 48 48 viewBox). */
export function markSvg(color = MARK.color, accent = MARK.accent) {
  const { scale, dx, dy } = MARK.fit;
  return (
    `<g transform="translate(${dx} ${dy}) scale(${scale})">` +
    `<path d="${MARK.paths.left}" fill="${color}"/>` +
    `<path d="${MARK.paths.right}" fill="${accent}"/>` +
    `</g>`
  );
}

/** "#4A2F1F" as [74, 47, 31]. */
export const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** One half, filled, from absolute 48-unit points. */
function fillPoly(doc, points, x, y, k) {
  const deltas = points.slice(1).map((p, i) => [p[0] - points[i][0], p[1] - points[i][1]]);
  doc.lines(deltas, x + points[0][0] * k, y + points[0][1] * k, [k, k], 'F', true);
}

/** Draw the mark in a jsPDF document at (x, y), `size` points wide, on a background of `bg`. */
export function drawMarkPdf(doc, x, y, size, bg = [255, 255, 255]) {
  const k = size / 48;
  void bg;
  doc.setFillColor(...hexRgb(MARK.color));
  fillPoly(doc, MARK.polys.left, x, y, k);
  doc.setFillColor(...hexRgb(MARK.accent));
  fillPoly(doc, MARK.polys.right, x, y, k);
}
