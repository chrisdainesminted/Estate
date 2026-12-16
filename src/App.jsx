import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Briefcase,
  Building2,
  Building,
  Calculator,
  CalendarCheck,
  CircleHelp,
  Cloud,
  CloudOff,
  Columns3,
  Copy,
  Ellipsis,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Home,
  KeyRound,
  LayoutDashboard,
  ListTree,
  Moon,
  Plus,
  Radar,
  Search,
  Share2,
  Sparkles,
  Sprout,
  Sun,
  Trash2,
  Undo2,
  Flag,
  ListChecks,
  Hammer,
  Tag,
  Signpost,
  Repeat,
  Gem,
  UserRound,
  ChevronDown,
  X,
} from 'lucide-react';
import { useDeals } from './hooks/useDeals.js';
import { accountCall, signOut } from './lib/account.js';
import { useTheme } from './hooks/useTheme.js';
import { useExports } from './hooks/useExports.js';
import { useMediaQuery, prefersReducedMotion } from './hooks/useMediaQuery.js';
import { useMarket, useMarketIndex, useTaxSales } from './hooks/useMarket.js';
import { OWN_DOWN_PCT, analyzeDeal, applyAdjustments, isNeutralAdjustment, maxOffer, ownMoney, projectDeal, refiAnalysis, saleAnalysis } from './lib/finance.js';
import { money, percent, ratio } from './lib/format.js';
import { DEFAULT_DEAL, MAX_COMPARE, switchRules } from './lib/presets.js';
import { LISTING_CITIES, homePatch, listingCity, listingTaxes, listingToDeal, localMarket, normalizeMarket, rankListings } from './lib/market.js';
import { quickDeal } from './lib/quick.js';
import { readShared, sameDeal } from './lib/share.js';
import { whatIfSummary } from './lib/explain.js';
import HeroSummary from './components/HeroSummary.jsx';
import InputsPanel from './components/InputsPanel.jsx';
import LenderVsReality from './components/LenderVsReality.jsx';
import SensitivitySliders from './components/SensitivitySliders.jsx';
import ExitCard from './components/ExitCard.jsx';
import MaxOfferCard from './components/MaxOfferCard.jsx';
import RefiCard from './components/RefiCard.jsx';
import StressTestCard from './components/StressTestCard.jsx';
import TaxCard from './components/TaxCard.jsx';
import ProjectionChart from './components/ProjectionChart.jsx';
import SecondOpinion from './components/SecondOpinion.jsx';
import DealPicker from './components/DealPicker.jsx';
import DealMemo from './components/DealMemo.jsx';
import CommandPalette, { shortcutLabel } from './components/CommandPalette.jsx';
import Sheet from './components/Sheet.jsx';
import Welcome, { welcomeSeen } from './components/Welcome.jsx';
import { SectionGroup, SectionsContext, useSectionsState } from './components/Section.jsx';
import Dock from './components/Dock.jsx';
import Logo, { LogoMark } from './components/Logo.jsx';
import { useToast } from './components/toast.jsx';
import { Button, Segmented, SkeletonCard, signedClass } from './components/ui.jsx';
import { normalizeProfile } from './lib/firstHome.js';
import { myPlan, nextStep as nextStepFor } from './lib/journey.js';
import { checkinStatus, monthOf } from './lib/checkin.js';
import { monthName } from './lib/journey.js';
import { sellNextStep } from './lib/selling.js';
import { distressOf } from './lib/distress.js';
import { track } from './lib/track.js';
import { askAgent } from './lib/asks.js';
import { cityByKey } from './lib/canada.js';
import { cityInAddress, moveToCity, placeLabel } from './lib/place.js';
import { isBooksLink } from './lib/gate.js';
import NextStep from './components/NextStep.jsx';
import AskSquarely from './components/AskSquarely.jsx';
import { askContext } from './lib/ask.js';
import { PlusProvider, usePlusState } from './components/Plus.jsx';
import { withTransition } from './components/motion.jsx';
import { guessCity } from './lib/canada.js';

// Views and charts load on demand so the first screen arrives quickly.
const PortfolioView = lazy(() => import('./components/PortfolioView.jsx'));
const Onboarding = lazy(() => import('./components/Onboarding.jsx'));
const OwnedPropertySheet = lazy(() => import('./components/OwnedPropertySheet.jsx'));
const PlanView = lazy(() => import('./components/PlanView.jsx'));
const CompareView = lazy(() => import('./views/CompareView.jsx'));
const ListingsView = lazy(() => import('./views/ListingsView.jsx'));
const CashView = lazy(() => import('./views/CashView.jsx'));
const HomeView = lazy(() => import('./views/HomeView.jsx'));
const CheckinView = lazy(() => import('./views/CheckinView.jsx'));
const HomesForMe = lazy(() => import('./views/HomesForMe.jsx'));
const GetReady = lazy(() => import('./views/GetReady.jsx'));
const BuildView = lazy(() => import('./views/BuildView.jsx'));
const BrrrrView = lazy(() => import('./views/BrrrrView.jsx'));
const ProView = lazy(() => import('./views/ProView.jsx'));
const ProfileView = lazy(() => import('./views/ProfileView.jsx'));
const SellWorth = lazy(() => import('./views/SellView.jsx').then((m) => ({ default: m.SellWorth })));
const SellReady = lazy(() => import('./views/SellView.jsx').then((m) => ({ default: m.SellReady })));
const LandlordView = lazy(() => import('./views/landlord/LandlordView.jsx'));
const HelpSheet = lazy(() => import('./components/HelpSheet.jsx'));
const AccountSheet = lazy(() => import('./components/AccountSheet.jsx'));
import AppMenu from './components/AppMenu.jsx';
const ShareSheet = lazy(() => import('./components/ShareSheet.jsx'));

const NO_ADJ = { rateDelta: 0, downPct: null, rentPct: 0 };
const YEARS = 10;
const VIEW_KEY = 'bedrock-view';
const TABS_KEY = 'bedrock-all-tabs';

// `about` is what the help panel says each tab is for. First-time buyers see
// the `buy` tabs; the `invest` tabs sit behind the Investing switch, and of
// those the ones not `basic` wait behind More until they're useful.
const VIEWS = [
  {
    value: 'home',
    label: 'My plan',
    icon: KeyRound,
    group: 'buy',
    basic: true,
    keywords: 'first home buy afford qualify down payment fhsa savings grants rebate suite permit build plan gap gift',
    about: 'What you could buy today, the cash it takes, when you’ll be ready for the home you want, and the shortcuts that get you there sooner.',
  },
  {
    value: 'checkin',
    label: 'Check-in',
    icon: CalendarCheck,
    group: 'buy',
    basic: true,
    keywords: 'monthly check in progress savings update history what changed next steps coach',
    about: 'Two minutes a month: how far your buying power moved, why, and the three steps most worth doing next.',
  },
  {
    value: 'homes',
    label: 'Homes for me',
    short: 'Homes',
    icon: Home,
    group: 'buy',
    basic: true,
    keywords: 'listings for sale afford fits stretch budget first home',
    about: 'Today’s listings you could live in, each with what it would cost you a month and the cash to close, marked fits, stretch or not yet.',
  },
  {
    value: 'build',
    label: 'Build',
    icon: Hammer,
    group: 'buy',
    basic: true,
    keywords: 'blueprint floor plan materials drywall lumber renovate basement addition takeoff store',
    about: 'Upload a floor plan (or type the rooms) and get a materials list with quantities and where to buy each one.',
  },
  {
    value: 'ready',
    label: 'Get ready',
    icon: ListChecks,
    group: 'buy',
    basic: true,
    keywords: 'checklist steps credit pre-approval mortgage broker realtor offer inspection insurance lawyer closing moving',
    about: 'Every step from your credit report to moving day, explained and ticked off as you go, with a mortgage broker one click away.',
  },
  {
    value: 'sell',
    label: 'What it’s worth',
    icon: Tag,
    group: 'sell',
    basic: true,
    keywords: 'sell home value worth price estimate comparables net proceeds commission penalty',
    about: 'What your home is likely worth from similar homes for sale now, and what you’d walk away with after selling.',
  },
  {
    value: 'sellready',
    label: 'Sell-ready',
    icon: ListChecks,
    group: 'sell',
    basic: true,
    keywords: 'sell checklist agent staging repairs offers closing',
    about: 'Every step from deciding to sell to closing day, ticked off as you go.',
  },
  {
    value: 'selllist',
    label: 'List it',
    icon: Signpost,
    group: 'sell',
    basic: true,
    keywords: 'sell privately listing photos for sale by owner',
    about: 'List your home for sale on Squarely: photos, details and messages from buyers.',
  },
  { value: 'analyze', label: 'Analyze', icon: LayoutDashboard, group: 'invest', basic: true, about: 'One deal in detail: what you’d keep each month, what a lender would say, and the most you should pay.' },
  {
    value: 'cash',
    label: 'Cash',
    icon: Banknote,
    group: 'invest',
    basic: true,
    keywords: 'own money cash flow cash on cash 20% down mortgage payment income',
    about: 'Your own money as a 20% down payment: the cash flow after the mortgage payment, and the return on your cash.',
  },
  { value: 'listings', label: 'Listings', icon: Radar, group: 'invest', basic: true, about: 'Properties for sale across Canada, found every morning and checked against your targets.' },
  {
    value: 'brrrr',
    label: 'BRRRR',
    icon: Repeat,
    group: 'invest',
    // A switch on the Listings tab, not a tab of its own.
    parent: 'listings',
    keywords: 'brrrr brrr buy rehab rent refinance repeat fixer under market value arv renovation flip',
    about: 'Homes ranked for buy, rehab, rent, refinance, repeat: priced furthest under the homes like them once the work is paid for.',
  },
  {
    value: 'pro',
    label: 'Pro',
    icon: Gem,
    group: 'invest',
    // Opened from the account menu, not a tab.
    hidden: true,
    keywords: 'pro plus distressed power of sale foreclosure tax sale bank owned estate sale receivership below market deals',
    about: 'Squarely Plus: below-market properties (lender, estate and court sales, and city tax sales) with the numbers run, and every Plus tool.',
  },
  { value: 'portfolio', label: 'Portfolio', icon: Briefcase, group: 'invest', about: 'The properties you own, added up: what they bring in each month and what they’re worth today.' },
  { value: 'compare', label: 'Compare', icon: Columns3, group: 'invest', about: 'Up to three deals side by side, with the best of each row marked.' },
  { value: 'plan', label: 'Plan', icon: Sprout, group: 'invest', about: 'When your savings and rent could buy the next property, and where that leads in 10 years.' },
  {
    value: 'landlord',
    label: 'Landlord',
    icon: Building2,
    group: 'invest',
    // On the back burner: no tab, no command and no link opens it. Delete this line to bring it back.
    shelved: true,
    keywords: 'tenant applicant viewing booking calendar rent payment late repair maintenance expense t776 tax lease notice deposit',
    about: 'Run your rentals: listing pages where people apply and book viewings, rent tracking, repair requests, expenses for tax time, and your province’s rules.',
  },
  {
    value: 'profile',
    label: 'Your profile',
    icon: UserRound,
    // Opened from the menu; belongs to no mode, so the tabs stay as they were.
    hidden: true,
    keywords: 'profile account dashboard equity net worth properties tenants message settings',
    about: 'Your total equity, the properties you own, your tenants with a message to each a tap away, and your settings.',
  },
];
const DEAL_VIEWS = new Set(['analyze', 'cash', 'compare']);
const INVEST_VIEWS = new Set(VIEWS.filter((v) => v.group === 'invest').map((v) => v.value));
const MODES = [
  { value: 'buy', label: 'Buy', first: 'home' },
  { value: 'sell', label: 'Sell', first: 'sell' },
  { value: 'invest', label: 'Invest', first: 'analyze' },
];
const groupOf = (view) => VIEWS.find((v) => v.value === view)?.group ?? 'buy';
const ownGroup = (view) => VIEWS.find((v) => v.value === view)?.group ?? null;
const MODE_KEY = 'bedrock-mode-view:';
// Switches inside a tab, and views opened from menus, never unfold More.
const BASIC_VIEWS = new Set(VIEWS.filter((v) => v.basic || v.parent || v.hidden).map((v) => v.value));

// Analyze sections the command palette can jump to. The detail sections fold
// down to one line; jumping to one opens it.
const SECTIONS = [
  { id: 'sec-summary', label: 'Summary', keywords: 'verdict dscr cash flow' },
  { id: 'sec-inputs', label: 'Deal inputs', keywords: 'edit' },
  { id: 'sec-lender', label: 'Where the rent goes', keywords: 'lender math real world pitia opex dscr gauge cap rate breakeven', folds: true },
  { id: 'sec-offer', label: 'Most you should pay', keywords: 'max offer price targets', folds: true },
  { id: 'sec-whatif', label: 'Try a what-if', keywords: 'sensitivity sliders rate down payment rent', folds: true },
  { id: 'sec-stress', label: 'Stress test', keywords: 'grid rent rate', folds: true },
  { id: 'sec-projection', label: '10-year outlook and loan schedule', keywords: 'projection wealth chart equity', folds: true },
  { id: 'sec-refi', label: 'Cash-out refinance', keywords: 'brrrr', folds: true },
  { id: 'sec-exit', label: 'If you sell in year 10', keywords: 'sale exit profit irr', folds: true },
  { id: 'sec-tax', label: 'Taxes', keywords: 'depreciation cca', folds: true },
  { id: 'sec-opinion', label: 'Second opinion from Claude', keywords: 'review ai', folds: true },
];
const DETAIL_IDS = SECTIONS.filter((x) => x.folds).map((x) => x.id);
// Analyze shows the first three detail rows; these wait behind "More details" until opened.
const DEEP_IDS = ['sec-stress', 'sec-projection', 'sec-refi', 'sec-exit', 'sec-tax', 'sec-opinion'];

function build(deal, targets, adjusted = false) {
  const rows = projectDeal(deal, YEARS);
  return {
    deal,
    a: analyzeDeal(deal),
    rows,
    sale: saleAnalysis(deal, rows),
    refi: refiAnalysis(deal, YEARS),
    offer: maxOffer(deal, targets),
    adjusted,
  };
}

const SYNC_TEXT = {
  cloud: { icon: Cloud, text: 'Synced to your Claude account', cls: 'text-emerald-700 dark:text-emerald-400' },
  account: { icon: Cloud, text: 'Synced to your Squarely account', cls: 'text-emerald-700 dark:text-emerald-400' },
  connecting: { icon: Cloud, text: 'Connecting to your account…', cls: '' },
  error: { icon: CloudOff, text: 'Couldn’t reach your account. Changes are saved in this browser.', cls: 'text-amber-700 dark:text-amber-300' },
  local: { icon: HardDrive, text: 'Saved in this browser', cls: '' },
};

function SyncStatus({ sync, account, onOpen }) {
  const s = SYNC_TEXT[sync === 'cloud' && account ? 'account' : sync] ?? SYNC_TEXT.local;
  return (
    <button type="button" onClick={onOpen} className={`flex items-center gap-1.5 text-left whitespace-nowrap hover:underline ${s.cls}`}>
      <s.icon className="size-3.5 shrink-0" aria-hidden />
      {s.text}
      {sync === 'local' && !HOSTED && <span className="text-emerald-700 dark:text-emerald-400">· Sync</span>}
    </button>
  );
}

/** Whether Portfolio, Compare and Plan were brought out from under More in this browser. */
function useAllTabs() {
  const [all, setAll] = useState(() => {
    try {
      return localStorage.getItem(TABS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const showAll = useCallback(() => {
    setAll(true);
    try {
      localStorage.setItem(TABS_KEY, '1');
    } catch {
      // per-viewer convenience only
    }
  }, []);
  return [all, showAll];
}

// The website's home page: the site root when the app runs on the website at /app/; from
// anywhere else (the hosted Claude page) the public site, opened in a new tab.
// The hosted Claude page (not under /app/) syncs to the Claude account; the website uses Squarely accounts.
const HOSTED = typeof window !== 'undefined' && !window.location.pathname.startsWith('/app');
const HOME_PAGE = typeof window !== 'undefined' && window.location.pathname.startsWith('/app') ? '/' : 'https://bedrock.signia83.workers.dev/';

/**
 * Signed out on the website: the account page, to make an account or sign
 * in, coming back to `next` (a view) afterwards.
 */
function goSignIn(next = 'profile') {
  window.location.assign(`/account/?next=${encodeURIComponent(next)}`);
}

/** A view named in the address (?view=listings), as the homepage's links use; read once, then tidied away. */
function viewFromAddress() {
  const v = new URLSearchParams(window.location.search).get('view');
  // A shelved view opens only from a link to a workspace you already have (#landlord=…).
  if (!VIEWS.some((x) => x.value === v && (!x.shelved || window.location.hash.startsWith(`#${v}=`)))) return null;
  const url = new URL(window.location.href);
  url.searchParams.delete('view');
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  return v;
}

/** A listings city named in the address (?city=calgary), from the homepage's link; read once, then tidied away. */
function cityFromAddress() {
  const c = new URLSearchParams(window.location.search).get('city');
  if (!c) return null;
  const url = new URL(window.location.href);
  url.searchParams.delete('city');
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  return LISTING_CITIES.includes(c) ? c : null;
}

function useStoredView() {
  const [view, setView] = useState(() => {
    const linked = viewFromAddress();
    if (linked) return linked;
    try {
      const v = localStorage.getItem(VIEW_KEY);
      return VIEWS.some((x) => x.value === v && !x.shelved) ? v : 'home';
    } catch {
      return 'home';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      // per-viewer convenience only
    }
  }, [view]);
  return [view, setView];
}

const headerIcon =
  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium text-zinc-600 transition hover:bg-well hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:text-zinc-300 dark:hover:text-white';

const tabClass = (current) =>
  `relative flex shrink-0 items-center gap-1.5 px-3 text-sm whitespace-nowrap transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-500 ${
    current ? 'font-semibold text-zinc-950 dark:text-white' : 'font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
  }`;

export default function App() {
  const lib = useDeals();
  const { deals, active, activeId, compare, slotOf } = lib;
  const { dark, toggle } = useTheme();
  const toast = useToast();
  // The "save it free" line, once hidden, stays hidden for this visit.
  const [saveHintClosed, setSaveHintClosed] = useState(() => {
    try {
      return sessionStorage.getItem('squarely-save-hint') === 'closed';
    } catch {
      return false;
    }
  });
  const closeSaveHint = () => {
    setSaveHintClosed(true);
    try {
      sessionStorage.setItem('squarely-save-hint', 'closed');
    } catch {
      // Private browsing: it's hidden for now anyway.
    }
  };
  const [view, setView] = useStoredView();
  const [adj, setAdj] = useState(NO_ADJ);
  const [scope, setScope] = useState('active');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [welcomed, setWelcomed] = useState(welcomeSeen);
  const [moreDetails, setMoreDetails] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Editing a property from Portfolio: its inputs in a side panel, without leaving Portfolio.
  const [portfolioEdit, setPortfolioEdit] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  // The landlord tab to open on, when the profile sends you to rent, repairs or the inbox.
  const [landlordTab, setLandlordTab] = useState(null);
  useEffect(() => {
    if (view !== 'landlord') setLandlordTab(null);
  }, [view]);
  const [shareOpen, setShareOpen] = useState(false);
  const [fromLink, setFromLink] = useState(false);
  // The deal the Home tab tries living in; the open deal until you pick another.
  const [liveDealId, setLiveDealId] = useState(null);
  const [allTabs, showAllTabs] = useAllTabs();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const sections = useSectionsState();
  const { setOpen: openSection } = sections;

  const neutral = isNeutralAdjustment(adj);
  const effectiveScope = compare.length > 1 ? scope : 'active';

  // Saved inputs, untouched by the what-if sliders: the portfolio and deal menu use these.
  const targets = lib.settings.targets;
  const baseItems = useMemo(() => deals.map((d) => build(d, targets)), [deals, targets]);

  // What-if adjustments apply to the open deal, or to every compared deal.
  const effective = useMemo(() => {
    const map = new Map();
    baseItems.forEach((x) => {
      const adjusted = !neutral && (effectiveScope === 'compare' ? compare.some((c) => c.id === x.deal.id) : x.deal.id === activeId);
      map.set(x.deal.id, adjusted ? build(applyAdjustments(x.deal, adj), targets, true) : x);
    });
    return map;
  }, [baseItems, adj, neutral, effectiveScope, compare, activeId, targets]);

  const current = effective.get(activeId);
  const base = baseItems.find((x) => x.deal.id === activeId);
  const a = current.a;

  const compared = compare.map((c) => ({ ...effective.get(c.id), slot: c.slot })).filter((x) => x.deal);
  const owned = useMemo(() => baseItems.filter((x) => x.deal.status === 'owned'), [baseItems]);
  const prospects = useMemo(() => baseItems.filter((x) => x.deal.status !== 'owned'), [baseItems]);
  // Your account: the account sheet when signed in (or on the Claude page); otherwise the sign-in page.
  const openAccount = useCallback((next) => (lib.account || HOSTED ? setAccountOpen(true) : goSignIn(next)), [lib.account]);
  const plus = usePlusState({ account: lib.account, hosted: HOSTED, onNeedAccount: () => openAccount('profile') });
  const rawExports = useExports(current, baseItems);
  // Back from Stripe: say so once, and tidy the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    const back = url.searchParams.get('plus');
    if (!back) return;
    url.searchParams.delete('plus');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    toast({ text: back === 'welcome' ? 'Welcome to Squarely Plus. Thank you for supporting Squarely.' : 'No charge made. Plus is there whenever you want it.' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Deal memos as PDFs are part of Plus; without it, the button says so and offers it.
  const exports = useMemo(
    () => (plus.active ? rawExports : { ...rawExports, exportPdf: () => toast({ text: 'Deal memos as PDFs are part of Squarely Plus.', action: plus.available ? { label: 'Get Plus', onClick: plus.start } : undefined }) }),
    [plus.active, plus.available, plus.start, rawExports, toast],
  );

  // Any change worth taking back: do it, then offer Undo in a toast.
  const withUndo = useCallback(
    (text, change) => {
      const snap = lib.snapshot();
      change();
      toast({ text, action: { label: 'Undo', onClick: () => lib.restore(snap) } });
    },
    [lib, toast],
  );

  const applyWhatIf = () => {
    const commit = (d) => {
      const e = applyAdjustments(d, adj);
      return { rate: Math.round(e.rate * 1000) / 1000, downPct: e.downPct, rentPerUnit: Math.round(e.rentPerUnit) };
    };
    withUndo(effectiveScope === 'compare' ? `Applied the what-if to ${compare.length} deals` : `Applied the what-if to “${active.name}”`, () => {
      if (effectiveScope === 'compare') lib.updateMany(compare.map((c) => c.id), commit);
      else lib.updateDeal(active.id, commit(active));
    });
    setAdj(NO_ADJ);
  };

  const openDeal = useCallback(
    (id) => {
      lib.setActive(id);
      setView('analyze');
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    },
    [lib, setView],
  );

  const pickDeal = useCallback(
    (id) => {
      if (view !== 'cash') return openDeal(id);
      lib.setActive(id);
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    },
    [view, lib, openDeal],
  );

  // New deals follow the open deal's rules; Canadian ones start from your listing financing.
  // New deals and quick checks start on Canadian rules, unless you're working in a US deal of your own,
  // in the city on your Home numbers (or the one your time zone suggests).
  const homeRules = !active.example && active.country === 'us' ? 'us' : 'ca';
  const homeProfile = normalizeProfile(lib.settings.home);
  // A city picked on the profile counts even before the rest of My plan is filled in.
  const homeCity = homeProfile.entered || lib.settings.home?.city ? homeProfile.city : guessCity();

  // "Your next step" atop the first-time buyer's pages.
  const homeRate = normalizeMarket(lib.settings.market).rate;
  const homePlan = useMemo(() => myPlan({ profile: lib.settings.home, ratePct: homeRate }), [lib.settings.home, homeRate]);
  const step = useMemo(() => nextStepFor({ profile: lib.settings.home, ready: lib.settings.ready, plan: homePlan }), [lib.settings.home, lib.settings.ready, homePlan]);
  const goToStep = useCallback(
    (st) => {
      withTransition(() => setView(st.view));
      if (!st.anchor) return window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      // Wait for the view to render, then bring the step into view.
      let tries = 0;
      const find = () => {
        const el = document.getElementById(st.anchor);
        if (el) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
        else if (tries++ < 20) setTimeout(find, 50);
      };
      requestAnimationFrame(find);
    },
    [setView],
  );
  const sellStep = useMemo(() => sellNextStep(lib.settings.sell), [lib.settings.sell]);
  const nextStepCard = <NextStep step={step} onGo={goToStep} />;
  // A new month since the last check-in: it goes first on My plan until it's done.
  const checkinDue = checkinStatus(lib.settings.checkins.log).key === 'due';
  const checkinCard = (
    <NextStep
      eyebrow="Monthly check-in"
      step={{ title: `Your ${monthName(monthOf()).split(' ')[0]} check-in is ready`, text: 'Two minutes to see what moved and what to do next.', view: 'checkin', action: 'Check in' }}
      onGo={goToStep}
    />
  );
  const sellStepCard = <NextStep step={sellStep} onGo={goToStep} />;

  const newDeal = useCallback(() => {
    const m = lib.settings.market;
    lib.insertDeal(homeRules === 'ca' ? { ...switchRules(DEFAULT_DEAL, 'ca'), city: homeCity, downPct: OWN_DOWN_PCT, rate: m.rate, refiRate: m.rate, termYears: m.amortYears } : {});
    setView('analyze');
    if (!isDesktop) setSheetOpen(true);
    toast({ tone: 'info', text: 'New deal started. Fill in the inputs and everything updates as you type.' });
  }, [lib, homeRules, homeCity, setView, isDesktop, toast]);

  // The profile button: your profile when signed in (the Claude page always is); otherwise make an account or sign in.
  // Anyone can use the app without an account. Signing out (or deleting the account) while it's open goes back
  // to the account page, since what was on screen was the account's. A co-owner's view-only books link opens as before.
  const [booksLink] = useState(() => isBooksLink(window.location.hash));
  const hadAccount = useRef(Boolean(lib.account));
  useEffect(() => {
    if (!HOSTED && hadAccount.current && !lib.account && !booksLink) window.location.replace('/account/');
    hadAccount.current = Boolean(lib.account);
  }, [lib.account, booksLink]);
  // A new account's first visit: what they're here for and their numbers, once (it waits for the account's
  // saved settings, so someone who already answered on another device isn't asked again).
  const [setupOpen, setSetupOpen] = useState(false);
  const needSetup = !HOSTED && Boolean(lib.account) && lib.sync === 'cloud' && !lib.settings.onboarding?.done && !booksLink && !fromLink;
  const finishSetup = (r) => {
    for (const k of ['onboarding', 'home', 'market', 'sell']) if (r[k]) lib.updateSettings(k, r[k]);
    setSetupOpen(false);
    setView(r.mode === 'invest' ? 'listings' : MODES.find((m) => m.value === r.mode)?.first ?? 'home');
    window.scrollTo(0, 0);
  };
  const skipSetup = () => {
    if (!lib.settings.onboarding?.done) lib.updateSettings('onboarding', { done: true, skipped: true, at: new Date().toISOString().slice(0, 10) });
    setSetupOpen(false);
  };

  const openProfile = useCallback(() => (lib.account || HOSTED ? setView('profile') : goSignIn('profile')), [lib.account, setView]);

  // A property you already own: a new deal marked owned, opened to fill in.
  // A property you already own: a form for what you know about it; the rest is worked out (see OwnedPropertySheet).
  const [ownedOpen, setOwnedOpen] = useState(false);
  const addOwned = useCallback(() => setOwnedOpen(true), []);
  const saveOwned = useCallback(
    (deal) => {
      withUndo(`Added “${deal.name}” to your portfolio`, () => lib.insertDeal(deal));
      setView('portfolio');
    },
    [lib, withUndo, setView],
  );

  // The quick check: a new deal from a price, a type and a rent, with everything else typical.
  const quickCheck = useCallback(
    (fields) => {
      lib.insertDeal(quickDeal(fields, lib.settings.market));
      setHelpOpen(false);
      setView('analyze');
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      toast({
        tone: 'info',
        text: `Here’s your property. Taxes, insurance and running costs are typical estimates: ${isDesktop ? 'change them in the inputs on the left' : 'tap Edit deal to change them'}.`,
      });
    },
    [lib, setView, isDesktop, toast],
  );

  // A shared link (#deal=…) opens that deal: saved once, then the address bar is tidied.
  const linkRead = useRef(false);
  useEffect(() => {
    if (linkRead.current) return;
    linkRead.current = true;
    const shared = readShared(window.location.hash);
    if (!shared) return;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    setFromLink(true);
    setView('analyze');
    const saved = deals.find((d) => shared.sharedId && d.sharedId === shared.sharedId && sameDeal(d, shared.fields));
    if (saved) {
      lib.setActive(saved.id);
      toast({ tone: 'info', text: `Opened “${saved.name}”, saved from this link before.` });
      return;
    }
    withUndo(`Added “${shared.fields.name}” from a shared link`, () => lib.insertDeal({ ...shared.fields, ...(shared.sharedId ? { sharedId: shared.sharedId } : {}) }));
  }, [deals, lib, setView, toast, withUndo]);

  const deleteDeal = useCallback(
    (deal) => {
      if (deals.length <= 1) return;
      setSheetOpen(false);
      withUndo(`Deleted “${deal.name}”`, () => lib.removeDeal(deal.id));
    },
    [deals.length, withUndo, lib],
  );

  const duplicateDeal = useCallback(
    (deal) => withUndo(`Duplicated “${deal.name}”`, () => lib.duplicateDeal(deal.id)),
    [withUndo, lib],
  );

  // The account's copy of your alerts drives the daily email; keep it in step with the library.
  const alertsKey = JSON.stringify(lib.settings.alerts.map(({ seen, ...a }) => a)); // eslint-disable-line no-unused-vars
  useEffect(() => {
    if (!lib.account || lib.sync !== 'cloud') return undefined;
    const t = setTimeout(() => accountCall(lib.account, '/alerts', { method: 'PUT', body: { alerts: JSON.parse(alertsKey) } }).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [lib.account, lib.sync, alertsKey]);

  // Listings: open one as a deal (once), or hide it from the list.
  const baseMarket = lib.settings.market;
  const rents = useMemo(() => normalizeMarket(baseMarket).rents, [baseMarket]);
  // Listings for one city at a time: the one picked on the Listings tab, else where you're buying.
  const marketIndex = useMarketIndex();
  // The homepage links to a city's listings; open on that city and remember it as the one picked.
  const [linkedCity] = useState(cityFromAddress);
  useEffect(() => {
    if (linkedCity) lib.updateSettings('market', { listingCity: linkedCity });
  }, [linkedCity]); // eslint-disable-line react-hooks/exhaustive-deps
  const listCity = listingCity(baseMarket?.listingCity ?? linkedCity, homeCity, marketIndex.feed);
  const market = useMemo(() => localMarket(baseMarket, listCity), [baseMarket, listCity]);
  const marketFeed = useMarket(listCity);
  const taxSales = useTaxSales();
  // For the Pro section of the account menu: what's below market in the listings city now.
  const proCounts = useMemo(
    () => ({
      distressed: (marketFeed.feed?.listings ?? []).filter((l) => (l.status ?? 'active') === 'active' && distressOf(l)).length,
      taxSales: taxSales.feed?.cities?.[listCity]?.sales?.length ?? 0,
    }),
    [marketFeed.feed, taxSales.feed, listCity],
  );

  // Portfolio, Compare and Plan wait behind More until you have two deals of your own or own a property.
  const ownDeals = deals.filter((d) => !d.example);
  const tabsUnlocked = allTabs || ownDeals.length >= 2 || ownDeals.some((d) => d.status === 'owned');
  // Buying, selling or investing: each mode has its own tabs, and remembers the last one open.
  // A view in no mode (your profile) keeps the mode you came from.
  const lastMode = useRef(ownGroup(view) ?? 'buy');
  const viewGroup = ownGroup(view);
  if (viewGroup) lastMode.current = viewGroup;
  const mode = viewGroup ?? lastMode.current;
  const investing = mode === 'invest';
  const groupViews = VIEWS.filter((v) => v.group === mode && !v.parent && !v.hidden && !v.shelved);
  const tabs = investing && !tabsUnlocked ? groupViews.filter((v) => v.basic) : groupViews;
  // A view shown as a switch inside another tab lights up that tab.
  const tabView = VIEWS.find((v) => v.value === view)?.parent ?? view;
  useEffect(() => {
    if (!ownGroup(view)) return;
    try {
      localStorage.setItem(MODE_KEY + mode, view);
    } catch {
      // per-viewer convenience only
    }
  }, [view, mode]);
  // A tab: the page cross-fades to the new view, from its top.
  const openView = (v) => {
    if (v === view) return;
    withTransition(() => setView(v), () => window.scrollTo(0, 0));
  };
  const switchMode = (m) => {
    if (m === mode && viewGroup) return;
    let back = MODES.find((x) => x.value === m).first;
    try {
      const saved = localStorage.getItem(MODE_KEY + m);
      if (groupOf(saved) === m && VIEWS.some((v) => v.value === saved)) back = saved;
    } catch {
      // per-viewer convenience only
    }
    setView(back);
  };
  // Going to one of them any other way (search, a saved view) brings them all out.
  useEffect(() => {
    if (!BASIC_VIEWS.has(view)) showAllTabs();
  }, [view, showAllTabs]);
  const revealTabs = () => {
    showAllTabs();
    // The More button goes away: hand focus to the first tab it brought out.
    requestAnimationFrame(() => document.querySelector(`header nav[aria-label="Views"] button:nth-child(${groupViews.filter((v) => v.basic).length + 1})`)?.focus());
  };
  const importedIds = useMemo(() => new Set(deals.map((d) => d.listingId).filter(Boolean)), [deals]);
  // A listing opens as a deal with the loan its view counts: a DSCR loan on
  // Analyze, or your own 20% down on Cash.
  // The Offer Pack PDF for a listing: with Plus, any home; without it, one on the house.
  const openOfferPack = useCallback(
    async (s, at) => {
      const FREE_KEY = 'squarely-offer-pack-free';
      let usedFree = false;
      if (!plus.active) {
        try {
          usedFree = Boolean(localStorage.getItem(FREE_KEY));
        } catch {
          usedFree = false;
        }
        if (usedFree) {
          toast({ text: 'Offer Packs for any home are part of Plus. Try it free for 7 days.', action: plus.available ? { label: 'Try Plus', onClick: () => setView('pro') } : undefined });
          return;
        }
      }
      const { offerPackData, downloadOfferPack } = await import('./lib/offerPack.js');
      const place = cityByKey(listCity);
      await downloadOfferPack(offerPackData({ s, at, listings: marketFeed.feed?.listings ?? [], province: place.province }), place);
      track('offer_pack');
      if (!plus.active) {
        try {
          localStorage.setItem(FREE_KEY, new Date().toISOString());
        } catch {
          // Private browsing: the free one just isn't remembered.
        }
        toast({ text: 'Your free Offer Pack is downloading. Plus makes one for any home.', action: plus.available ? { label: 'Try Plus', onClick: () => setView('pro') } : undefined });
      }
    },
    [plus.active, plus.available, toast, listCity, marketFeed.feed, setView],
  );

  const analyzeListing = useCallback(
    // `overrides`: an offer tried on the listing's page (price, down payment, rate), carried into the deal.
    (listing, overrides) => {
      const tab = normalizeMarket(market).lens === 'own' ? 'cash' : 'analyze';
      const offer = overrides && typeof overrides === 'object' && !overrides.nativeEvent ? overrides : null;
      const existing = deals.find((d) => d.listingId === listing.id);
      if (existing) {
        // Saved before Squarely stopped guessing taxes: once the real bill is known, it replaces an untouched guess.
        const real = listingTaxes(listing, market);
        const guess = Math.round(((Number(existing.price) || 0) * normalizeMarket(market).taxPct) / 100);
        if (real != null && real !== existing.taxesAnnual && [guess, guess * 2].includes(existing.taxesAnnual)) lib.updateDeal(existing.id, { taxesAnnual: real });
        if (offer) lib.updateDeal(existing.id, offer);
        lib.setActive(existing.id);
      }
      else withUndo(`Added “${listing.address}” to your deals`, () => lib.insertDeal({ ...listingToDeal(listing, market), ...(offer ?? {}) }));
      setView(tab);
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    },
    [deals, market, withUndo, lib, setView],
  );
  // From BRRRR: save the listing as a deal with the rehab, the value once fixed and the refinance filled in.
  const openBrrrr = useCallback(
    (r) => {
      const plan = lib.settings.brrrr;
      const deal = {
        ...listingToDeal(r.listing, market, 'own'),
        downPct: plan.downPct,
        rehabCost: r.rehab,
        arv: r.arv.value,
        refiEnabled: true,
        refiYear: 1,
        refiLtv: plan.refiPct,
        refiRate: market.rate,
        refiCostPct: plan.refiCostPct,
      };
      withUndo(`Added “${r.listing.address}” as a BRRRR deal`, () => lib.insertDeal(deal));
      setView('analyze');
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    },
    [lib, market, withUndo, setView],
  );

  // From Homes for me: save the listing as a deal and show what living in it would cost, on My plan.
  const liveInListing = useCallback(
    (listing) => {
      const existing = deals.find((d) => d.listingId === listing.id);
      if (existing) lib.setActive(existing.id);
      else withUndo(`Added “${listing.address}” to your deals`, () => lib.insertDeal(listingToDeal(listing, market, 'own')));
      setLiveDealId(existing?.id ?? null);
      setView('home');
      openSection('home-live', true);
      requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('home-live')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })));
    },
    [deals, market, withUndo, lib, setView, openSection],
  );
  const hideListing = useCallback(
    (listing) => withUndo(`Hid “${listing.address}”`, () => lib.updateSettings('market', { hidden: [...market.hidden, listing.id] })),
    [withUndo, lib, market.hidden],
  );
  const unhideListing = useCallback(
    (listing) => lib.updateSettings('market', { hidden: market.hidden.filter((id) => id !== listing.id) }),
    [lib, market.hidden],
  );
  const topListings = useMemo(
    () => (marketFeed.status === 'ready' ? rankListings(marketFeed.feed?.listings, market, targets).filter((s) => !s.needsTax).slice(0, 8) : []),
    [marketFeed, market, targets],
  );

  // Jump to an Analyze section, opening it first; on phones the inputs open in their sheet.
  const jump = useCallback(
    (id) => {
      if (DETAIL_IDS.includes(id)) openSection(id, true);
      const go = (tries = 0) => {
        if (id === 'sec-inputs' && !isDesktop) {
          setSheetOpen(true);
          return;
        }
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
        else if (tries < 12) setTimeout(() => go(tries + 1), 100); // lazy sections may still be loading
      };
      // Scroll once the view (or the newly opened section) has rendered: a page
      // that's still folded may be too short to bring the section to the top.
      if (view !== 'analyze') setView('analyze');
      if (view !== 'analyze' || DETAIL_IDS.includes(id)) setTimeout(() => go(), 50);
      else go();
    },
    [view, setView, isDesktop, openSection],
  );

  // Ctrl/⌘ K opens the command palette from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const inCompare = compare.some((c) => c.id === activeId);
  const commands = useMemo(() => {
    const list = [
      ...VIEWS.filter((v) => !v.shelved).map((v) => ({ id: `view-${v.value}`, group: 'Go to', label: v.label, icon: v.icon, keywords: `view tab page ${v.keywords ?? ''}`, run: () => setView(v.value) })),
      ...baseItems.map((x) => ({
        id: `deal-${x.deal.id}`,
        group: 'Deals',
        label: x.deal.name,
        hint: `DSCR ${ratio(x.a.dscr)} · ${money(x.a.netCashFlow, { signed: true })}/mo`,
        icon: x.deal.status === 'owned' ? Building : Home,
        keywords: `${x.deal.address ?? ''} ${x.deal.status} open deal`,
        run: () => pickDeal(x.deal.id),
      })),
      ...topListings.map((x) => ({
        id: `listing-${x.listing.id}`,
        group: 'Listings',
        label: x.listing.address,
        hint: `${money(x.perDoor, { signed: true })}/door · ${money(x.a.price)}`,
        icon: Radar,
        keywords: 'thunder bay listing for sale analyze',
        run: () => analyzeListing(x.listing),
      })),
      { id: 'act-new', group: 'Actions', label: 'New deal', icon: Plus, keywords: 'add create', run: newDeal },
      { id: 'act-quick', group: 'Actions', label: 'Quick check a property', icon: Calculator, keywords: 'price rent simple fast beginner try', run: () => setHelpOpen(true) },
      { id: 'act-help', group: 'Actions', label: 'How Squarely works', icon: CircleHelp, keywords: 'help guide words terms glossary meaning tabs start beginner', run: () => setHelpOpen(true) },
      {
        id: 'act-rules',
        group: 'Actions',
        label: active.country === 'ca' ? `Use US rules for “${active.name}”` : `Use Canadian rules for “${active.name}”`,
        icon: Flag,
        keywords: 'canada ontario us united states rules mortgage tax land transfer',
        run: () => {
          const to = active.country === 'ca' ? 'us' : 'ca';
          withUndo(`“${active.name}” now uses ${to === 'ca' ? 'Canadian' : 'US'} rules`, () => lib.updateDeal(active.id, switchRules(active, to)));
        },
      },
      { id: 'act-share', group: 'Actions', label: `Share “${active.name}” as a link`, icon: Share2, keywords: 'send url copy partner lender friend', run: () => setShareOpen(true) },
      { id: 'act-dup', group: 'Actions', label: `Duplicate “${active.name}”`, icon: Copy, keywords: 'copy clone', run: () => duplicateDeal(active) },
      {
        id: 'act-compare',
        group: 'Actions',
        label: inCompare ? `Remove “${active.name}” from comparison` : `Add “${active.name}” to comparison`,
        icon: Columns3,
        keywords: 'compare side by side',
        run: () => {
          if (!inCompare && compare.length >= MAX_COMPARE) {
            toast({ tone: 'error', text: `Compare holds ${MAX_COMPARE} deals. Remove one first.` });
            return;
          }
          lib.toggleCompare(active.id);
          toast({ text: inCompare ? 'Removed from comparison' : 'Added to comparison' });
        },
      },
      { id: 'act-pdf', group: 'Actions', label: 'Export deal memo (PDF)', icon: FileText, keywords: 'download print memo', run: exports.exportPdf },
      { id: 'act-csv', group: 'Actions', label: 'Export all deals (CSV)', icon: FileSpreadsheet, keywords: 'download spreadsheet excel sheets', run: exports.exportCsv },
      { id: 'act-theme', group: 'Actions', label: dark ? 'Switch to light mode' : 'Switch to dark mode', icon: dark ? Sun : Moon, keywords: 'theme dark light', run: toggle },
      ...(neutral ? [] : [{ id: 'act-clear', group: 'Actions', label: 'Clear the what-if', icon: Undo2, keywords: 'reset sliders', run: () => setAdj(NO_ADJ) }]),
      ...(deals.length > 1 ? [{ id: 'act-delete', group: 'Actions', label: `Delete “${active.name}”`, icon: Trash2, keywords: 'remove', run: () => deleteDeal(active) }] : []),
      ...SECTIONS.map((s) => ({ id: `jump-${s.id}`, group: 'Jump to section', label: s.label, icon: s.id === 'sec-opinion' ? Sparkles : ListTree, keywords: `section scroll analyze ${s.keywords}`, run: () => jump(s.id) })),
    ];
    return list;
  }, [baseItems, topListings, analyzeListing, active, inCompare, compare.length, exports, dark, toggle, neutral, deals.length, newDeal, duplicateDeal, deleteDeal, jump, pickDeal, lib, toast, setView, withUndo]);

  // "Open all" ignores the second opinion, which only shows inside Claude.
  const allOpen = DETAIL_IDS.filter((id) => id !== 'sec-opinion' && (id !== 'sec-refi' || current.refi)).every((id) => sections.isOpen(id));

  const sliders = (
    <SensitivitySliders
      deal={active}
      adj={adj}
      setAdj={setAdj}
      scope={effectiveScope}
      setScope={setScope}
      base={base.a}
      what={a}
      onApply={applyWhatIf}
      compareCount={compare.length}
    />
  );

  // On a phone, the bar above the tabs keeps the deal's result in view: the
  // DSCR loan on Analyze (with any what-if), your own 20% down on Cash.
  const own = useMemo(() => analyzeDeal(ownMoney(active)), [active]);
  const dockResult =
    view === 'analyze'
      ? { a, value: money(a.netCashFlow, { signed: true }), valueClass: signedClass(a.netCashFlow), sub: `${percent(a.coc, 1)} return · DSCR ${ratio(a.dscr)}` }
      : view === 'cash'
        ? { value: money(own.netCashFlow, { signed: true }), valueClass: signedClass(own.netCashFlow), sub: `${percent(own.coc, 1)} return · ${money(own.pi)} mortgage` }
        : null;

  // Changing a Canadian deal's city (picked, or named in its address) moves the figures estimated for the old city to the new one's.
  const editActive = useCallback(
    (patch) => {
      let next = patch;
      if (active.country === 'ca') {
        const named = typeof patch.address === 'string' ? cityInAddress(patch.address) : null;
        const to = patch.city ?? (named && named !== active.city ? named : null);
        if (to && to !== active.city) {
          const { patch: moved, changed } = moveToCity({ ...active, ...patch, city: active.city }, to, lib.settings.market);
          next = { ...patch, ...moved };
          toast({ tone: 'info', text: `Now in ${placeLabel(next)}${changed.length ? `. Its ${changed.join(' and ')} moved to this city’s` : ''}.` });
        }
      }
      lib.updateDeal(active.id, next);
    },
    [lib, active, toast],
  );

  const inputs = (bare = false) => (
    <InputsPanel
      bare={bare}
      deal={active}
      a={base.a}
      rents={rents}
      onShare={() => setShareOpen(true)}
      onChange={editActive}
      onDuplicate={() => duplicateDeal(active)}
      onDelete={deals.length > 1 ? () => deleteDeal(active) : null}
    />
  );

  return (
    <PlusProvider value={plus}>
    <SectionsContext.Provider value={sections}>
      <div className="hud relative min-h-screen bg-(--page) print:hidden">
        <a
          href="#main"
          className="sr-only z-[100] rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>

        <header className="vt-header relative z-30 border-b border-hairline bg-(--page) lg:sticky lg:top-[env(safe-area-inset-top,0px)]">
          <div className="gutter mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-5 gap-y-2 py-2 lg:flex-nowrap lg:py-0">
            <h1 className="shrink-0 lg:py-3">
              <a
                href={HOME_PAGE}
                {...(HOME_PAGE.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                aria-label="Squarely home page"
                title="Squarely home page"
                style={{ viewTransitionName: 'site-logo' }}
                className="block rounded-sm transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-500"
              >
                <Logo compact />
              </a>
            </h1>

            {/* From lg up the views are text tabs here; phones and tablets get them along the bottom (Dock). */}
            <nav aria-label="Views" className="thin-scroll hidden min-w-0 flex-1 self-stretch overflow-x-auto lg:flex">
              {tabs.map((v) => (
                <button key={v.value} type="button" aria-current={v.value === tabView ? 'page' : undefined} onClick={() => openView(v.value)} className={tabClass(v.value === tabView)}>
                  {v.label}
                  {v.value === tabView && <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-(--accent)" style={{ viewTransitionName: 'tab-line' }} />}
                </button>
              ))}
              {investing && !tabsUnlocked && (
                <button type="button" onClick={revealTabs} className={tabClass(false)} aria-label="More tabs: Portfolio, Compare and Plan" title="More tabs">
                  <Ellipsis className="size-4" aria-hidden /> More
                </button>
              )}
            </nav>

            {/* The deal picker only where a single deal is on screen; elsewhere it's one less thing in the header. */}
            {investing && DEAL_VIEWS.has(tabView) && (
              <div className="order-4 w-full pb-1 lg:order-none lg:w-auto lg:pb-0">
                <DealPicker items={baseItems} activeId={activeId} onSelect={pickDeal} onNew={newDeal} />
              </div>
            )}

            <div className="ml-auto flex items-center gap-2 lg:ml-0">
              <div role="radiogroup" aria-label="I’m" className="inline-flex h-9 items-center rounded-full bg-well p-0.5 ring-1 ring-(--line-strong) ring-inset">
                {MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={mode === m.value}
                    onClick={() => withTransition(() => switchMode(m.value))}
                    className={`h-8 rounded-full px-2.5 max-[380px]:px-2 text-[13px] font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-emerald-500 sm:px-3 ${mode === m.value ? 'bg-(--panel) text-zinc-950 shadow-sm dark:text-white' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Search deals and commands"
                title={`Search (${shortcutLabel})`}
                className="inline-flex h-9 items-center gap-2 rounded-full bg-well px-2.5 text-sm whitespace-nowrap text-zinc-500 xl:px-3 ring-1 ring-(--line-strong) transition ring-inset hover:text-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:text-zinc-400 dark:hover:text-zinc-200 xl:w-52"
              >
                <Search className="size-4" aria-hidden />
                <span className="max-xl:sr-only">Search…</span>
                <kbd className="ml-auto hidden rounded-md px-1.5 py-0.5 font-sans text-[11px] ring-1 ring-(--line-strong) ring-inset xl:inline">{shortcutLabel}</kbd>
              </button>
              <AppMenu signedIn={Boolean(lib.account) || HOSTED} synced={lib.sync === 'cloud'} onClick={openProfile} />
            </div>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="gutter mx-auto max-w-[1500px] space-y-6 pt-6 pb-24 outline-none sm:pt-8">
          {/* Signed out, everything works and stays in this browser; one line offers to keep it. */}
          {!lib.account && !HOSTED && !saveHintClosed && (
            <div className="flex items-center gap-3 rounded-lg bg-emerald-500/[0.07] py-2 pr-2 pl-4 text-sm ring-1 ring-emerald-600/20 ring-inset">
              <span className="min-w-0 flex-1 text-zinc-700 dark:text-zinc-300">
                <span className="sm:hidden">Saved in this browser only.</span>
                <span className="max-sm:hidden">You’re trying Squarely without an account: your numbers stay in this browser.</span>
              </span>
              <Button variant="primary" className="shrink-0 px-3 py-1.5 text-sm" onClick={() => goSignIn(view)}>
                Save it free
              </Button>
              <button type="button" aria-label="Hide this" onClick={closeSaveHint} className="grid size-8 shrink-0 place-items-center rounded-md text-zinc-500 hover:bg-well">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          )}
          {/* Portal target for glossary tips; display: contents keeps it out of the layout. */}
          <div id="tip-layer" className="contents" />
          <Suspense fallback={<SkeletonCard className="h-[32rem]" />}>
            {view === 'portfolio' && (
              <PortfolioView
                owned={owned}
                prospects={prospects}
                dark={dark}
                onOpen={openDeal}
                onEdit={(id) => {
                  // Its numbers in a panel over Portfolio; the totals behind it update as you type.
                  lib.setActive(id);
                  setPortfolioEdit(true);
                }}
                onAddOwned={addOwned}
                onMarkOwned={(id) => {
                  const d = deals.find((x) => x.id === id);
                  withUndo(`Moved “${d?.name}” to your portfolio`, () => lib.updateDeal(id, { status: 'owned', yearsOwned: 0 }));
                }}
              />
            )}

            {view === 'landlord' && <LandlordView key={landlordTab ?? 'inbox'} homeCity={homeCity} initialTab={landlordTab ?? undefined} ownedDeals={owned.map((x) => x.deal)} />}

            {view === 'profile' && (
              <ProfileView
                owned={owned}
                prospects={prospects.filter((x) => !x.deal.example).length}
                hosted={HOSTED}
                account={lib.account}
                syncText={lib.sync === 'cloud' ? (lib.account || HOSTED ? `Synced to your ${lib.account ? 'Squarely' : 'Claude'} account` : 'Synced') : 'Saved in this browser only'}
                dark={dark}
                onToggleTheme={toggle}
                onOpen={openDeal}
                onView={setView}
                onLandlord={(tab) => (setLandlordTab(tab), setView('landlord'))}
                onAccount={() => openAccount('profile')}
                onAddOwned={addOwned}
                settings={lib.settings}
                onSettings={lib.updateSettings}
                homeCity={homeCity}
                exports={exports}
                dealName={current?.deal?.name}
                onHelp={() => setHelpOpen(true)}
                onSetup={() => setSetupOpen(true)}
                onSignOut={async () => {
                  await signOut();
                  lib.setAccount(null);
                  setView('home');
                  toast({ tone: 'info', text: 'Signed out on this device. Your account and everything in it stay saved.' });
                }}
              />
            )}

            {view === 'plan' && (
              <PlanView owned={owned} deals={baseItems} plan={lib.settings.plan} onPlan={(patch) => lib.updateSettings('plan', patch)} dark={dark} onOpen={openDeal} />
            )}

            {view === 'home' && (
              <HomeView
                profile={lib.settings.home}
                suite={lib.settings.suite}
                market={normalizeMarket(baseMarket)}
                items={baseItems}
                liveDealId={liveDealId ?? activeId}
                account={lib.account}
                onHome={(patch) => lib.updateSettings('home', patch)}
                onSuite={(patch) => lib.updateSettings('suite', patch)}
                rvb={lib.settings.rvb}
                onRvb={(patch) => lib.updateSettings('rvb', patch)}
                onPickDeal={setLiveDealId}
                onOpen={openDeal}
                onAccount={() => openAccount('profile')}
                onView={setView}
                ready={lib.settings.ready}
                nextStep={checkinDue ? checkinCard : step?.view === 'home' && step.id !== 'start' && step.anchor === 'plan-gap' ? null : nextStepCard}
              />
            )}

            {view === 'checkin' && (
              <CheckinView
                profile={lib.settings.home}
                ready={lib.settings.ready}
                log={lib.settings.checkins.log}
                ratePct={homeRate}
                onSave={({ home, ready, log }) => {
                  if (home) lib.updateSettings('home', home);
                  if (Object.keys(ready).length) lib.updateSettings('ready', ready);
                  lib.updateSettings('checkins', { log });
                }}
                onStep={goToStep}
                onView={openView}
              />
            )}

            {view === 'homes' && (
              <HomesForMe
                feedState={marketFeed}
                indexState={marketIndex}
                city={listCity}
                onCity={(listingCity) => lib.updateSettings('market', { listingCity })}
                market={market}
                profile={normalizeProfile(lib.settings.home)}
                alerts={lib.settings.alerts}
                onAlerts={lib.replaceAlerts}
                onAnalyze={liveInListing}
                onView={setView}
                nextStep={step?.view === 'homes' ? null : nextStepCard}
              />
            )}

            {(view === 'listings' || view === 'brrrr') && (
              <Segmented
                stretch
                label="Listings or BRRRR ranking"
                value={view}
                onChange={setView}
                options={[
                  { value: 'listings', label: 'All listings' },
                  { value: 'brrrr', label: 'BRRRR ranking' },
                ]}
              />
            )}

            {view === 'brrrr' && (
              <BrrrrView
                feedState={marketFeed}
                indexState={marketIndex}
                city={listCity}
                onCity={(listingCity) => lib.updateSettings('market', { listingCity })}
                market={market}
                plan={lib.settings.brrrr}
                onPlan={(patch) => lib.updateSettings('brrrr', patch)}
                onOpen={openBrrrr}
                onTax={(id, value) => {
                  const taxes = { ...market.taxes };
                  if (value > 0) taxes[id] = value;
                  else delete taxes[id];
                  lib.updateSettings('market', homePatch({ taxes }, market));
                }}
              />
            )}

            {view === 'pro' && (
              <ProView
                feedState={marketFeed}
                indexState={marketIndex}
                city={listCity}
                onCity={(listingCity) => lib.updateSettings('market', { listingCity })}
                market={market}
                plan={lib.settings.brrrr}
                taxSales={taxSales}
                onView={setView}
                onAnalyze={openBrrrr}
                savings={Number(lib.settings.home?.savings) || 0}
                onAnalyzeListing={analyzeListing}
              />
            )}

            {view === 'build' && <BuildView build={lib.settings.build} onBuild={(patch) => lib.updateSettings('build', patch)} account={lib.account} />}

            {view === 'sell' && (
              <SellWorth
                sell={lib.settings.sell}
                onSell={(patch) => lib.updateSettings('sell', patch)}
                feedState={marketFeed}
                indexState={marketIndex}
                city={listCity}
                onCity={(listingCity) => lib.updateSettings('market', { listingCity })}
                nextStep={sellStep.view === 'sell' ? null : sellStepCard}
              />
            )}

            {view === 'sellready' && <SellReady sell={lib.settings.sell} onSell={(patch) => lib.updateSettings('sell', patch)} onView={setView} nextStep={sellStepCard} />}

            {view === 'selllist' && (
              <>
                <div className="space-y-2 px-1">
                  <h2 className="text-[22px] font-semibold tracking-tight text-zinc-950 dark:text-white">List it on Squarely</h2>
                  <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
                    Sell privately with your own listing page: photos, the details buyers ask about, and messages straight to you. It lives in a free Squarely workspace: open Listings
                    and choose For sale. No commission to Squarely.{' '}
                    <a href={`${HOME_PAGE.replace(/\/$/, '')}/sell/`} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                      How selling yourself works
                    </a>
                  </p>
                </div>
                <LandlordView homeCity={homeCity} initialTab="listings" />
              </>
            )}

            {view === 'ready' && (
              <GetReady
                profile={lib.settings.home}
                ready={lib.settings.ready}
                market={normalizeMarket(baseMarket)}
                onReady={(patch) => lib.updateSettings('ready', patch)}
                onView={setView}
                nextStep={nextStepCard}
              />
            )}

            {view === 'listings' && (
              <ListingsView
                feedState={marketFeed}
                indexState={marketIndex}
                city={listCity}
                onCity={(listingCity) => lib.updateSettings('market', { listingCity })}
                market={market}
                baseMarket={baseMarket}
                alerts={lib.settings.alerts}
                onAlerts={lib.replaceAlerts}
                targets={targets}
                profile={lib.settings.home}
                importedIds={importedIds}
                onMarket={(patch) => lib.updateSettings('market', homePatch(patch, market))}
                onAnalyze={analyzeListing}
                onHide={hideListing}
                onUnhide={unhideListing}
                proCount={proCounts.distressed + proCounts.taxSales}
                onView={setView}
                onOfferPack={openOfferPack}
                onAgent={(l, terms) => {
                  askAgent({ address: `${l.address}, ${cityByKey(listCity).name}`, city: cityByKey(listCity).name, url: l.url || '', price: terms?.offer || l.price });
                  setView('ready');
                }}
              />
            )}

            {view === 'compare' && (
              <CompareView
                items={baseItems}
                compare={compare}
                slotOf={slotOf}
                compared={compared}
                sliders={sliders}
                activeId={activeId}
                adjusted={!neutral}
                dark={dark}
                lib={{ ...lib, addDeal: newDeal, duplicateDeal: (id) => duplicateDeal(deals.find((d) => d.id === id)) }}
                onOpen={openDeal}
              />
            )}
          </Suspense>

          {view === 'analyze' && (
            <>
              {!fromLink && <Welcome country={homeRules} city={homeCity} rents={rents} onQuickCheck={quickCheck} onDone={() => setWelcomed(true)} />}
              {/* First visit: the one question on its own. The full analysis follows once it's answered or skipped. */}
              {(fromLink || welcomed) && (
              <>
              <HeroSummary
                deal={current.deal}
                a={a}
                base={neutral ? null : base.a}
                onShare={() => setShareOpen(true)}
                onChange={editActive}
                whatIf={neutral ? null : { text: whatIfSummary(active, adj) ?? 'Testing new numbers.', onReset: () => setAdj(NO_ADJ), onApply: applyWhatIf }}
              />

              <div className="grid gap-6 lg:grid-cols-12">
                {isDesktop && (
                  <aside className="lg:col-span-4 xl:col-span-3" aria-label="Deal inputs">
                    <div className="thin-scroll lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto lg:rounded-md">{inputs()}</div>
                  </aside>
                )}

                <div className="min-w-0 space-y-3 lg:col-span-8 xl:col-span-9">
                  <div className="flex items-end justify-between gap-3 px-1 pt-1">
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      <span className="block text-sm font-semibold text-zinc-900 dark:text-white">The details</span>
                      Each line sums up one part of the deal. Open it to see how the number adds up.
                    </p>
                    <Button variant="ghost" className="shrink-0 px-2.5 py-1.5 text-xs" onClick={() => sections.setMany(DETAIL_IDS, !allOpen)}>
                      {allOpen ? 'Close all' : 'Open all'}
                    </Button>
                  </div>
                  <SectionGroup>
                    <LenderVsReality a={a} />
                    <MaxOfferCard
                      deal={current.deal}
                      targets={targets}
                      onTargets={(patch) => lib.updateSettings('targets', patch)}
                      onUsePrice={(price) => withUndo(`Price set to ${money(price)}`, () => lib.updateDeal(active.id, { price }))}
                    />
                    {sliders}
                    {/* The three most people need; the deeper ones wait behind "More details". */}
                    {(moreDetails || allOpen || DEEP_IDS.some((id) => sections.isOpen(id))) && (
                      <>
                        <StressTestCard deal={active} adj={adj} onPick={(p) => setAdj((x) => ({ ...x, ...p }))} />
                        <ProjectionChart rows={current.rows} a={a} deal={current.deal} dark={dark} appreciationPct={Number(current.deal.appreciationPct)} />
                        {current.refi && <RefiCard refi={current.refi} a={a} deal={current.deal} />}
                        <ExitCard sale={current.sale} deal={current.deal} />
                        <TaxCard deal={current.deal} tax={lib.settings.tax} onTax={(patch) => lib.updateSettings('tax', patch)} />
                        <SecondOpinion item={current} targets={targets} />
                      </>
                    )}
                  </SectionGroup>
                  {!(moreDetails || allOpen || DEEP_IDS.some((id) => sections.isOpen(id))) && (
                    <Button variant="ghost" className="w-full text-sm" onClick={() => setMoreDetails(true)}>
                      More details: stress test, 10 years, selling, taxes <ChevronDown className="size-4" aria-hidden />
                    </Button>
                  )}
                </div>
              </div>
              </>
              )}
            </>
          )}

          {view === 'cash' && (
            <div className="grid gap-6 lg:grid-cols-12">
              {isDesktop && (
                <aside className="lg:col-span-4 xl:col-span-3" aria-label="Deal inputs">
                  <div className="thin-scroll lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto lg:rounded-md">{inputs()}</div>
                </aside>
              )}
              <div className="min-w-0 lg:col-span-8 xl:col-span-9">
                <Suspense fallback={<SkeletonCard className="h-[28rem]" />}>
                  <CashView
                    deal={active}
                    items={baseItems}
                    targets={targets}
                    onTargets={(patch) => lib.updateSettings('targets', patch)}
                    tax={lib.settings.tax}
                    onTax={(patch) => lib.updateSettings('tax', patch)}
                    onSelect={pickDeal}
                    onUsePrice={(price) => withUndo(`Price set to ${money(price)}`, () => lib.updateDeal(active.id, { price }))}
                    onChange={editActive}
                  />
                </Suspense>
              </div>
            </div>
          )}

          {view === 'portfolio' && portfolioEdit && (
            <div className="contents">
              <Sheet open desktop onClose={() => setPortfolioEdit(false)} title={`Edit “${active.name}”`}>
                {inputs(true)}
              </Sheet>
            </div>
          )}

          {(view === 'analyze' || view === 'cash') && !isDesktop && (
            // display: contents keeps main's space-y margin off the fixed sheet, which would shorten it.
            <div className="contents">
              <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={`Edit “${active.name}”`}>
                {inputs(true)}
              </Sheet>
            </div>
          )}

          <footer className="dock-space mt-4 flex flex-col gap-4 border-t border-hairline pt-6 text-xs leading-relaxed text-zinc-500 sm:flex-row sm:items-start dark:text-zinc-400">
            <div className="flex shrink-0 flex-col gap-2">
              <a href={HOME_PAGE} {...(HOME_PAGE.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})} className="flex items-center gap-2 hover:opacity-80">
                <LogoMark className="size-6" />
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">Squarely</span>
              </a>
              <SyncStatus sync={lib.sync} account={lib.account} onOpen={() => openAccount(view)} />
            </div>
            <p className="max-w-4xl sm:ml-auto sm:text-right">
              Estimates, not lending, tax or investment advice.{' '}
              <a href={`${HOME_PAGE.replace(/\/$/, '')}/lenders/`} {...(HOME_PAGE.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                Find a lender
              </a>
              {' · '}
              <a href={`${HOME_PAGE.replace(/\/$/, '')}/methods/`} {...(HOME_PAGE.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                How we calculate
              </a>
              <span className="pointer-coarse:hidden"> · Press {shortcutLabel} to search</span>
            </p>
          </footer>
        </main>
        <AskSquarely
          mode={mode}
          account={lib.account}
          context={askContext({
            mode: MODES.find((m) => m.value === mode)?.label ?? mode,
            view: VIEWS.find((v) => v.value === view)?.label ?? view,
            profile: homeProfile,
            plan: homePlan,
            deal: mode === 'invest' ? active : null,
            analysis: mode === 'invest' ? base?.a : null,
            sell: lib.settings.sell,
          })}
        />
        {!isDesktop && <Dock views={groupViews} view={tabView} onView={openView} result={dockResult} onEdit={() => setSheetOpen(true)} />}
      </div>

      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} commands={commands} />}
      {helpOpen && (
        <Suspense fallback={null}>
          <HelpSheet
            onClose={() => setHelpOpen(false)}
            views={VIEWS}
            country={homeRules}
            city={homeCity}
            rents={rents}
            onQuickCheck={quickCheck}
            moreHidden={isDesktop && investing && !tabsUnlocked}
            onShowAll={showAllTabs}
          />
        </Suspense>
      )}
      {ownedOpen && (
        <Suspense fallback={null}>
          <OwnedPropertySheet open onClose={() => setOwnedOpen(false)} onSave={saveOwned} market={lib.settings.market} homeCity={homeCity} />
        </Suspense>
      )}
      {(needSetup || setupOpen) && (
        <Suspense fallback={null}>
          <Onboarding settings={lib.settings} onFinish={finishSetup} onSkip={skipSetup} />
        </Suspense>
      )}
      {accountOpen && (
        <Suspense fallback={null}>
          <AccountSheet
            open
            onClose={() => setAccountOpen(false)}
            hosted={HOSTED}
            account={lib.account}
            onAccount={(link) => {
              lib.setAccount(link);
              // Just signed in or made an account: on to your profile.
              if (link && !lib.account) {
                setAccountOpen(false);
                setView('profile');
              }
            }}
            alerts={lib.settings.alerts}
            onRemoveAlert={(id) => lib.replaceAlerts(lib.settings.alerts.filter((a) => a.id !== id))}
            pro={{ distressed: proCounts.distressed, taxSales: proCounts.taxSales, city: cityByKey(listCity).name }}
            onView={(v) => (setAccountOpen(false), setView(v))}
          />
        </Suspense>
      )}
      {shareOpen && (
        <Suspense fallback={null}>
          <ShareSheet deal={active} item={current} targets={targets} hosted={HOSTED} onClose={() => setShareOpen(false)} />
        </Suspense>
      )}
      <DealMemo item={current} />
    </SectionsContext.Provider>
    </PlusProvider>
  );
}
