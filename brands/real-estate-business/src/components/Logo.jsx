import { MARK, iconSvg, markSvg } from '../lib/brand.js';

// The dark parts take the text colour: espresso on the light pages, cream on the dark ones.
const INK = 'text-[#2e1c11] dark:text-[#f6f0e4]';

/** One tree with the slider's diamond, for small square places. */
export function LogoMark({ className = 'size-8' }) {
  return <svg viewBox="0 0 96 96" className={`${INK} ${className}`} aria-hidden dangerouslySetInnerHTML={{ __html: iconSvg('currentColor', MARK.accent) }} />;
}

/** The logo: the trees on the slider, on their own. The name is for screen readers only. */
export default function Logo({ className = 'h-9 sm:h-10' }) {
  return (
    <svg viewBox={MARK.viewBox} role="img" aria-label="NorthKey" className={`block w-auto shrink-0 ${INK} ${className}`} dangerouslySetInnerHTML={{ __html: markSvg('currentColor', MARK.accent) }} />
  );
}

/** The small one at the foot of the app. */
export const LogoSmall = () => <Logo className="h-7" />;
