import { MARK, markSvg } from '../lib/brand.js';

/** The mark alone: the key, earth brown with its tan half. */
export function LogoMark({ className = 'size-8' }) {
  return <svg viewBox="0 0 48 48" className={className} aria-hidden dangerouslySetInnerHTML={{ __html: markSvg(MARK.color, MARK.accent) }} />;
}

/** The wordmark: NORTHKEY in tracked Montserrat caps, KEY in the brand brown. */
/** `compact`: on the narrowest phones the name shows on its own, a little smaller, so it fits beside the header buttons. */
export default function Logo({ compact = false }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
      <LogoMark className={`size-8 shrink-0 sm:size-9 ${compact ? 'max-[440px]:hidden' : ''}`} />
      <span className={`${compact ? 'max-[440px]:text-[16px] max-[380px]:text-[14px]' : ''} font-display -mr-[0.12em] whitespace-nowrap text-[17px] font-semibold tracking-[0.12em] text-zinc-900 sm:text-[19px] dark:text-white`}>
        NORTH<span className="text-emerald-600 dark:text-emerald-400">KEY</span>
      </span>
    </div>
  );
}
