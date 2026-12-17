// The NorthKey mark: spruces standing on the homepage's income slider, with its
// diamond handle and its marks. Dark trees are within reach, tan ones still
// ahead. It stands on its own, without the name beside it. Small square places
// (browser tabs, app icons, the PDFs) use one tree with the diamond in tan.
// Logo.jsx, the city-page headers, the PDFs, the 404 page and the icons
// (icons.cjs) all draw this geometry.
// (This file replaces src/lib/brand.js on the NorthKey copy of the site;
// see scripts/rebrand.mjs.)

export const MARK = {
  color: '#2E1C11',
  accent: '#BA9160',
  light: '#F6F0E4', // the dark parts, on a dark background
  viewBox: '3 3 154 87',
  paths: {
    dark: 'M64 33.6L68.6 31.3L58.4 47.7L66.1 46.3L56.4 61L49.9 50.5L54.1 51.5L47.6 37.3L50.1 38.8L45 25.6L40.2 38.2L42.4 37.3L35.4 52.1L40.1 50.5L31.7 64.7L37.8 63.8L30 73.9L24.8 65.5L29.4 66.2L22.6 53.5L24.7 54.6L20 42.6L15 54.2L17.4 53.5L11.1 66.6L15.2 65.5L7.2 76.8L3 76.8L3 80.4L91.8 80.4L90 78.6L94.5 74.1L84.4 61.3L94.5 62.7L81.9 46.3L88.7 48.6L79.4 31.3L84.6 32.7L76.9 16.3L79.4 18.6L74 3.6L68.3 17.7L71.1 16.3ZM52.2 63.8L59.1 65.3L57.6 62.9L63.6 61.3L56.2 69.4ZM157 80.4L157 76.8L110.2 76.8L112 78.6L110.2 80.4ZM101 70L109.6 78.6L101 87.2L92.4 78.6Z',
    tan: 'M119.7 40.4L114 54.1L117.7 52.6L109.5 65.8L115.6 64.9L108.7 75.3L110.2 76.8L153.6 76.8L147.1 66.2L150.5 66.9L145.2 54.9L147.3 55.9L143 44.6L139 55.5L140.8 54.9L135 67.3L138.9 66.2L134.8 73.3L128.4 64.9L133.8 66.3L126.3 52.6L130.5 53.5L124.3 40.4L126.3 41.8L122 29.6L117.4 41.3Z',
    darkMarks: 'M20 84.6V89.4M45 84.6V89.4M59 84.6V89.4M74 84.6V89.4',
    tanMarks: 'M122 84.6V89.4M132 84.6V89.4M143 84.6V89.4',
  },
};

// One tree on the line, the diamond in tan, in a 96-unit square. Plain points,
// so jsPDF, which has no path parser, can draw it too.
export const ICON = {
  dark: [
    [[41, 18.6], [33.6, 34.2], [38.4, 32.2], [27.8, 47], [35.7, 45.8], [23.9, 61.4], [33.1, 59.4], [17.7, 74], [8, 74], [8, 79], [56.5, 79], [54, 76.5], [62.6, 67.9], [54.9, 59.4], [65.4, 60.6], [52.3, 45.8], [59.3, 47.8], [49.6, 32.2], [55.1, 33.4], [47, 18.6], [49.6, 20.6], [44, 7], [38.1, 19.8]],
    [[88, 79], [88, 74], [79.5, 74], [82, 76.5], [79.5, 79]],
  ],
  tan: [[[68, 65.9], [78.6, 76.5], [68, 87.1], [57.4, 76.5]]],
  // What the drawing covers, for centring it: x, y, width, height.
  bounds: [8, 7, 80, 80.1],
};

/** The whole mark as SVG elements, inside MARK.viewBox. */
export function markSvg(color = MARK.color, accent = MARK.accent) {
  const { dark, tan, darkMarks, tanMarks } = MARK.paths;
  return (
    `<path d="${tan}" fill="${accent}"/>` +
    `<path d="${dark}" fill="${color}" fill-rule="evenodd"/>` +
    `<path d="${darkMarks}" stroke="${color}" stroke-width="2"/>` +
    `<path d="${tanMarks}" stroke="${accent}" stroke-width="2"/>`
  );
}

const d = (polys) => polys.map((p) => `M${p.map((q) => q.join(' ')).join('L')}Z`).join('');

/** The single tree as SVG elements, inside a 0 0 96 96 viewBox. */
export const iconSvg = (color = MARK.color, accent = MARK.accent) => `<path d="${d(ICON.dark)}" fill="${color}"/><path d="${d(ICON.tan)}" fill="${accent}"/>`;

/** The mark for a plain-HTML page header: on its own, the name only for screen readers (the link around it carries it). */
export const headerMark = () => `<svg viewBox="${MARK.viewBox}" style="width:68px;height:auto" aria-hidden="true">${markSvg()}</svg>`;

/** "#2E1C11" as [46, 28, 17]. */
export const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** One shape, filled, from points in the 96-unit square. */
function fillPoly(doc, points, x, y, k) {
  const deltas = points.slice(1).map((p, i) => [p[0] - points[i][0], p[1] - points[i][1]]);
  doc.lines(deltas, x + points[0][0] * k, y + points[0][1] * k, [k, k], 'F', true);
}

/** Draw the single tree in a jsPDF document at (x, y), `size` points wide. */
export function drawMarkPdf(doc, x, y, size) {
  const [bx, by, w] = ICON.bounds;
  const k = size / w;
  doc.setFillColor(...hexRgb(MARK.color));
  for (const p of ICON.dark) fillPoly(doc, p, x - bx * k, y - by * k, k);
  doc.setFillColor(...hexRgb(MARK.accent));
  for (const p of ICON.tan) fillPoly(doc, p, x - bx * k, y - by * k, k);
}
