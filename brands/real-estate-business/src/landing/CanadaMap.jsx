import { MAP_CITIES } from '../lib/reach.js';

/**
 * Canada, with a diamond for every city: the key's head, filled once a
 * typical house there is within reach, split earth and tan when it's a
 * suite's rent that gets them there.
 *
 * The land is public/landing/canada.svg (Natural Earth's outline, public
 * domain, on an equal-area projection). Positions below are in that
 * drawing's units; theme.css sets how big a unit is on each screen.
 * city: [x, y, which side its name goes on wide screens (top, right, bottom, left), or '' where names would crowd]
 */
export const PLACES = {
  vancouver: [103, 593, ''],
  victoria: [90, 613, ''],
  kelowna: [169, 598, ''],
  calgary: [268, 593, 't'],
  edmonton: [294, 528, 't'],
  regina: [426, 639, 'b'],
  saskatoon: [397, 588, 't'],
  winnipeg: [555, 662, 't'],
  toronto: [903, 798, 'r'],
  ottawa: [961, 733, ''],
  hamilton: [896, 811, ''],
  kitchener: [883, 808, ''],
  london: [871, 824, ''],
  windsor: [838, 849, 'l'],
  sudbury: [856, 728, 't'],
  'thunder-bay': [698, 699, 't'],
  montreal: [1000, 720, 'r low'],
  'quebec-city': [1031, 671, 'l'],
  gatineau: [956, 730, 'b'],
  halifax: [1189, 672, 'r'],
  moncton: [1151, 645, 'l'],
  'saint-john': [1138, 676, 'b'],
  fredericton: [1120, 662, ''],
  charlottetown: [1178, 628, 'r'],
  'st-johns': [1330, 501, 't'],
  whitehorse: [69, 228, 'r'],
  yellowknife: [340, 288, 'r'],
};

/** The city nearest a tap, if one is close enough to have been meant. */
export function nearestCity(map, e, within) {
  const box = map.getBoundingClientRect();
  const unit = box.width / 1440;
  const x = (e.clientX - box.left) / unit;
  const y = (e.clientY - box.top) / unit;
  let best = null;
  let least = within / unit;
  for (const [key, [cx, cy]] of Object.entries(PLACES)) {
    const d = Math.hypot(cx - x, cy - y);
    if (d < least) [best, least] = [key, d];
  }
  return best;
}

const at = (key) => ({ '--x': PLACES[key][0], '--y': PLACES[key][1] });

/** `reach` is { city: 'own' | 'suite' | null }; `wave` lights a batch of cities up from west to east. `children` is the note beside `noted`. */
export default function CanadaMap({ ref, reach, wave, noted, children }) {
  return (
    <div ref={ref} className={`mp ${wave ? 'mp-wave' : ''}`}>
      <div className="mp-land" />
      {MAP_CITIES.map((c) => (
        <span key={c.key} className="mp-city" data-reach={reach[c.key] ?? undefined} data-noted={noted === c.key || undefined} style={at(c.key)} aria-hidden>
          <i />
          {PLACES[c.key][2] && <b data-side={PLACES[c.key][2]}>{c.name}</b>}
        </span>
      ))}
      {noted && (
        <div key={noted} className="mp-note" data-named={PLACES[noted][2] ? true : undefined} data-below={PLACES[noted][1] < 400 || undefined} data-edge={PLACES[noted][0] < 420 ? 'left' : PLACES[noted][0] > 1000 ? 'right' : undefined} style={at(noted)}>
          {children}
        </div>
      )}
    </div>
  );
}
