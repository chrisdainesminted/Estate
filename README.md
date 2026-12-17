<p align="center"><img src="public/favicon.svg" width="72" alt="Squarely logo" /></p>

# Squarely

**Cash flow you can build on.**

Squarely helps young adults anywhere in Canada get into their first home. Pick a city and it uses that province's land transfer tax and first-buyer programs, with local rent and property tax you can change. It shows what you could buy on your own or by renting out part of a duplex, the government money you can claim, when your savings will be ready, what living in a real listing would cost you each month, and how to get a rental suite through the permits. Underneath, it separates **lender DSCR math (PITIA)** from **real-world cash flow (PITIA + OpEx)**, so a deal a lender approves can't quietly lose money every month. The mark is three layers of rock stepping up like a rising chart.

- Website: https://bedrock.signia83.workers.dev/ (public): the homepage at `/`, the app at `/app/` (deals are saved in each visitor's browser)
- Claude page: https://claude.ai/artifact/5KH4ZZHoZ8CvCKF5CXutGJ (private to the owner; deals sync to their Claude account, Second opinion, and the morning listings run saves here)

The website is a homepage plus the same app, served by Cloudflare as a static-assets Worker. The homepage (`index.html`, `src/landing/`) works out its numbers with the app's own engine and today's listings feed; its buttons open the app on a tab with `/app/?view=home` (or `listings`, `analyze`), and old `/#deal=` share links forward to `/app/`. Cloudflare builds it from the default branch on every push with `npm test && npm run build`, then `npx wrangler deploy` publishes `dist/` as set in `wrangler.jsonc`, so a failing test stops a deploy and the last good version stays up. Outside Claude it reads Thunder Bay listings from `public/data/thunderbay.json`, which is published with the site.

## Listings platform

Anyone can list a home for rent or for sale by owner from the Landlord tab, with up to 10 photos. Listings marked public show on [/homes/](https://bedrock.signia83.workers.dev/homes/), searchable by kind, city or province, price, bedrooms and type; each has its own page at `/listing/` where people apply or ask to see it, pick a time, and then message the owner from their own status page (the owner replies from the Inbox). A Directory Durable Object (`worker/directory.js`) indexes public listings; a listing drops out after 60 days unless renewed.

Safety: listing and status pages carry scam warnings; anyone can report a listing, and three reports from different addresses hide it until reviewed at `/homes/#admin`.

Optional settings in Cloudflare (Workers → bedrock → Settings → Variables and secrets):
- `ADMIN_KEY`: turns on the review page for reported listings.
- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`: turn on landlord billing (see Pricing below). In Stripe, add a webhook endpoint for `https://<site>/api/stripe/webhook` with the events `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted` (the last three keep Squarely Plus in step). For Plus's "Card, receipts or cancel" button, turn on Stripe's customer portal in the Stripe dashboard.
- `ANTHROPIC_API_KEY`: lets Plus members upload a blueprint and have Claude read the rooms (`worker/blueprint.js`, up to 20 plans an account a day), and use Ask Squarely on the website (`worker/ask.js`, up to 40 questions an account a day). Without it, people type their rooms in, and Ask Squarely works only on the Claude page, through the viewer's own Claude account.
- `RESEND_API_KEY` and `EMAIL_FROM` (an address on a domain verified in Resend): turns on email: password reset links, listing-alert digests, and email confirmation; once set, a listing shows in public search only after its owner confirms their email with a code. Until then listings publish straight away.
- `SITE_URL` (optional): the address used in email links, if not the workers.dev one.
- `GOOGLE_MAPS_KEY` (optional): a Google Maps browser key with the Street View Static API and Maps Static API turned on, restricted to the site's address in Google Cloud. Listing cards and pages then show a Street View photo of each house and a satellite view of the lot; without it they show a drawn placeholder. Photos from listing sites aren't copied (they belong to the brokerages); each listing links to them.
- `PLUS_EMAILS` (optional, a secret): login emails, comma-separated, that have Squarely Plus for good without paying, such as the owner's own account. Plus turns on the next time that account loads; there's no subscription to manage.
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` (the last as a secret): accounts in Supabase. People sign up and sign in with Supabase Auth, and everything saved to an account (deals, saved homes, applications, workspaces, alerts, Plus) lives in the project's Postgres database with row level security. Setup steps, and how older accounts move over, are in `supabase/README.md`. Without them the site uses its older accounts.
- `OWNER_EMAIL`: where broker-introduction requests and contact-form messages are emailed (needs the two email settings above). Each email's reply-to is the person who wrote, and every request is also kept at `/homes/#admin`.
  For local development, add `EMAIL_DEV=log` to `.dev.vars` (with any values for the two above) and emails are printed to the wrangler log instead of sent.

Pricing (`worker/pricing.js`): renters, buyers, sellers, listings and the calculators are free. Squarely Plus ($12 a month, `worker/stripe.js`, sold through Stripe Checkout as a subscription) adds blueprint reading, listing-alert emails, the seller's pricing report and PDF exports; the savings-month reminder email stays free. Landlords who track rent pay 2% of each tenanted unit's rent a month, capped at $30 a unit, with their first unit (the one with the biggest fee) and all vacant units free. With `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` set, a landlord saves a card through Stripe Checkout, a daily job charges each one once a month (20 a day, to stay within Cloudflare's per-run limits; a failed one is retried after a new card), and the webhook at `/api/stripe/webhook` records saved cards and settled charges. Without a card, tracking a second tenanted unit asks for one. Without the keys, billing is off and everything is free. Squarely is software the landlord uses; it doesn't collect rent or manage tenancies.

Messages show in the app only: people see new ones when they open their inbox or status page (both check every 30 to 60 seconds while open).

## Landlord tools

The Landlord tab (under More) runs rentals from one place: a public page for each listing where people apply and pick a viewing time (held until the landlord confirms), a calendar of viewing times, an inbox with reply templates the landlord sends from their own email or phone, tenants and rent (paid, due or late, with reminders), repair requests through a link for each unit, expenses by the CRA's T776 lines with a year-end summary and CSV, and each province's rules on rent increases, notice, deposits and leases.

These need a server, so they live on the website, not the Claude page. `worker/index.js` serves `/api/*`; everything else is the static site. Each landlord workspace is a Durable Object with its own SQLite database (`worker/store.js`), created on first use with nothing to set up in Cloudflare. There are no accounts: making a workspace returns a private link carrying its key, and only the key's hash is stored. Applicants' and tenants' links carry their own tokens in the `#fragment`. Public forms are rate-limited per address and drop bots through a hidden field; closed applications are deleted after 180 days.

Run it locally with `npm run build && npx wrangler dev`; `npx vitest run worker` tests the store.

## Run it

```bash
npm install
npm run dev             # http://localhost:5173
npm test                # finance engine unit tests
npm run build           # static site in dist/, then the city pages (scripts/city-pages.mjs)
npm run build:artifact  # page fragment + assets in dist-artifact/ for the Claude artifact host
```

Deals are always saved in the browser. On the hosted page they also sync to the viewer's private space in their Claude account, so the same deals show up on every device (newest edit wins). The ↺ button in the header starts over with the example deals, after an in-page confirmation, and you can undo it.

## What it calculates

| Metric | Formula |
|---|---|
| P&I | `P · r(1+r)^n / ((1+r)^n − 1)`, r = rate/12, n = years × 12 |
| Interest-only | interest only for the IO period, then the balance amortizes over the remaining term |
| PITIA | debt service + taxes/12 + insurance/12 + HOA (the IO payment during an IO period) |
| Lender DSCR | (gross rent × (1 − lender haircut)) ÷ PITIA |
| OpEx | gross rent × (management + maintenance + vacancy + CapEx %) |
| Real net cash flow | gross rent − PITIA − OpEx |
| Cash invested | down payment + closing costs (3% default) + rehab |
| Lender reserves | months of PITIA held in the bank (6 by default); shown separately, not spent |
| Cash-on-cash | annual net cash flow ÷ cash invested |
| Cash view | 20% down; the rest a fully amortizing mortgage at the deal's rate and term (no interest-only period, reserves, rent haircut or refinance); cash invested = 20% down + closing costs + rehab |
| Bought outright | the same deal with 100% down: no loan, payment, lender reserves or DSCR, so cash invested = price + closing costs + rehab |
| Money back | cash invested ÷ annual cash flow (no rent growth or sale) |
| Cost of borrowing | a year of loan payments ÷ the loan; a mortgage raises cash-on-cash only when this is below the bought-outright return |
| 10-year total return | cumulative cash flow + principal paydown + appreciation, before selling costs |
| Profit if sold | cash flow + sale price − selling costs (7% default) − loan payoff − cash invested |
| IRR | rate that zeroes the NPV of −cash invested, each year's cash flow, and net sale proceeds in year 10 |
| Equity multiple | (cash flow + net sale proceeds) ÷ cash invested |
| Global DSCR | total lender rent ÷ total PITIA across owned properties |
| Max offer | the lowest of each target's price ceiling, solved exactly: DSCR, cash flow per door, cash-on-cash (rent, taxes, insurance, rehab held as entered) |
| Prepayment penalty | step-down % of the balance repaid (none, 3-2-1, 5-4-3-2-1), charged on a refinance or sale inside the window |
| Cash-out refinance | new loan = value × LTV; cash out = new loan − old balance − penalty − fees; the new loan's payment carries through cash flow, sale and IRR |
| Growth plan | monthly: savings + reinvested cash flow + refinance cash; buy the chosen deal whenever cash covers cash invested plus reserves for every property |
| Today's figures (owned) | value and loan balance rolled forward by years owned; the payment due now (after an IO period ends or a refinance) drives today's PITIA, DSCR and cash flow |
| Depreciation | ((price + closing costs) × (1 − land share) + rehab) ÷ 27.5 years, residential straight-line |
| Taxable rental income | rent collected − management, maintenance, taxes, insurance, HOA − mortgage interest − depreciation (CapEx reserves aren't deducted in the year they're saved) |
| After-tax cash flow | cash flow − taxable income × your rate; a loss lowers tax only if you can use rental losses, otherwise it carries forward |
| Stress test | the deal re-run for rent −15% to +15% against rate −1 to +2 points; break-even rate solved by bisection |
| Canadian mortgage | the quoted rate compounds semi-annually: monthly rate = (1 + r/2)^(1/6) − 1 |
| Ontario land transfer tax | 0.5% to $55k, 1% to $250k, 1.5% to $400k, 2% above (2.5% over $2M for one or two homes), added to closing costs |
| Capital cost allowance (Canada) | 4% of the Class 1 cost (building share of price + closing, plus rehab), capped so it never creates or deepens a rental loss |

DSCR bands: **< 1.00** red (negative), **1.00–1.19** yellow (tight), **1.20–1.25** green (sweet spot), **> 1.25** blue (strong). DSCR is banded on the 2-decimal value shown on screen.

Additional figures: cap rate (NOI ÷ price), breakeven rent per unit, rent needed for a 1.20 DSCR, and "rent cushion" (how far rent can drop before cash flow hits $0).

## Features

- **Home (first-time buyers, the first tab)**: your income, savings, monthly savings, debts and rent (saved with your deals, never in share links). From those:
  - **What you could buy**: the most a lender would approve and your savings cover, for a house on your own and for a duplex where you rent the other unit, each as a ledger down to what it costs you each month against your rent today.
  - **Money you can get**: the FHSA tax refund, Ontario's land transfer tax refund, the $1,500 home buyers' tax credit, the GST rebate on new homes, the RRSP Home Buyers' Plan and the insured refinance for suites, each with its amount for you and a link to the official page.
  - **When you'll be ready**: the cash a target home needs (down payment, closing costs, insurance PST) and the month your savings get there, with FHSA refunds added back each spring.
  - **Live in one of your deals**: whether you could buy it and what it would cost to live there once the other units' rent comes in.
  - **Add a suite or backyard home**: what Thunder Bay's zoning allows, the permit steps as a checklist that remembers your progress, the grants and financing, and whether the rent pays the build back. Every rule links to its source.
  - The lending rules (5% down on the first $500,000 and 10% above, 10% on 3–4 units, CMHC premiums with the 30-year surcharge, the 5.25% stress test, 39%/44% debt limits, rent counted in full for a second unit and half on 3–4) live in `src/lib/firstHome.js` with the date they were last checked, shown in the app. Estimates, not advice.
- **Motion**: numbers roll (`Rolling`), tabs and pages cross-fade (`withTransition`, and the page rule in `vite.config.js`), results land a line at a time, all off under reduced motion. NorthKey's homepage opens on a map of Canada: the visitor's income moves along a slider, and cities light up as a typical house there comes within reach (the reach, the gaps and the slider's marks are worked out in `src/lib/reach.js` with the app's own rules; the cities' places are in `brands/real-estate-business/src/landing/CanadaMap.jsx`, the words and sliders in `Hero.jsx`). Numbers typed there carry into the app's first questions (`src/lib/handover.js`).
- **Check-in (monthly)**: four numbers once a month (savings, monthly savings, debt payments, income), then how far buying power moved, what moved it line by line, the ready month against last time's pace, three next steps with what each is worth, a savings chart and the tax dates coming up (`src/lib/checkin.js`, `src/views/CheckinView.jsx`). Saved with the library, one a month. The first is free in full; after that the headline stays free and the why, the steps and the history are Plus.
- **Listings for first-time buyers**: a "To live in" column and a "Cheapest to live in" sort show each listing's monthly cost if you live in one unit, and "You qualify" where your numbers would get the mortgage.

- **Portfolio view**: owned properties rolled up into today's net cash flow, global DSCR, cash-on-cash and equity (value, loan balance and payment rolled forward by years owned), what you'd net if you sold everything in 10 years, a cash-flow-by-property chart, and "What if you buy it?", which shows how a prospect changes the whole portfolio.
- **Quick check (for beginners)**: on the welcome card, or any time from the help panel, type a price, the type of property, the rent and whether it's in Canada (the default) or the US. Don't know the rent? Pick the bedrooms in each unit and it fills in the typical Thunder Bay rent from the listing assumptions' rent table (also under the rent in a Canadian deal's inputs). Squarely fills in typical taxes, insurance and running costs (your listing assumptions in Canada; scaled from the price in the US), opens the result, and says the taxes and insurance are estimates until you type real ones.
- **Four tabs to start**: Home, Analyze, Cash and Listings, opening on Home. On a phone they sit along the bottom with More, which holds Portfolio, Compare and Plan. On a computer, Portfolio, Compare and Plan wait under More until you have two deals of your own or own a property; clicking More (or going to one from search) brings them out for good in that browser.
- **Share a deal by link**: the Share button (on the summary, in the deal inputs, or in search) makes a link to the public site that carries the deal's numbers, with or without its address, listing link and notes. They ride after the # in the link, which browsers never send to a server, and only the inputs that differ from a new deal are included. A quick-check deal keeps its note that taxes and insurance are estimates. Opening the link checks every field, adds the deal once (opening it again shows the saved copy) and shows it.
- **Help (the ? button)**: what each tab is for, the quick check, and every term Squarely uses in plain words, with a search box.
- **Analyze view**: the summary answers "is this a good deal?" with a plain verdict ("Makes money each month" or "Loses money each month") and a sentence (what your bank account would see and what a lender would say, plus the break-even rent), then two ledgers: **Each month** (rent, the mortgage payment, property tax, insurance and running costs, down to what's left for you) and **Your cash** (down payment and closing costs, down to the cash you put in, the return on it each year and the lender check). Below it every part of the analysis folds down to one ledger line with its key number and a plain explanation: where the rent goes, the most you should pay, a what-if, the stress test, the 10-year outlook, a refinance, selling in year 10, taxes and a second opinion. Open one to see how the number adds up, or open them all; the page remembers which you left open.
- **Cash view (your own money)**: any deal with your own money as a 20% down payment and a regular mortgage for the rest, at the deal's rate and term, with no DSCR. The summary gives a verdict against your cash-on-cash target and the same two ledgers as Analyze, with 20% down: the month down to what's left after the mortgage payment, and the cash you put in (20% down, closing costs and rehab), the return on it and how long cash flow takes to pay it back. Below it, each folding down like Analyze: where the rent goes (the mortgage payment first), the deal with 20% down next to buying it with all cash (and whether the mortgage raises or lowers your return), the most to pay for your targets, cash flow over 10 years with how much of your cash it has paid back and a sale, year-1 taxes, and every deal in your library ranked by its cash-on-cash return with 20% down.
- **Stress test**: a 7×7 heatmap of rent against rate, in cash flow or DSCR, with the break-even rate and rent. Click any cell to load it as the what-if.
- **Taxes, year 1**: depreciation, mortgage interest and operating costs become taxable income, then after-tax cash flow and cash-on-cash, using your tax rate, the land share of the price and whether you can use rental losses.
- **Loan schedule**: a third projection view with yearly payments, interest, principal and balance, noting when interest-only ends or a refinance happens.
- **Second opinion** (hosted page): Claude reviews the open deal like an underwriter: a verdict, the biggest risks, assumptions to check and a negotiation angle based on your max offer. It runs on the viewer's own Claude account and asks before the first request.
- **What-if sliders**: rate ±2%, down payment 15–35%, rent −15% to +25%, for the open deal or every compared deal, without changing saved inputs until you apply them.
- **Compare view**: pick up to 3 deals from the library; an "in short" note says which keeps the most each month, which a lender would approve most easily and which makes the most if sold; then a side-by-side matrix with a trophy on the best value per row (ties share it) and a profit-if-sold-by-year chart.
- **Max offer price**: set targets (DSCR, cash flow per door, cash-on-cash) and see the most you can pay, which target sets it, and a one-click "use this price".
- **Value-add and refinance (BRRRR)**: after-repair value, a cash-out refinance in year 1–9, cash left in the deal, the new loan's DSCR and cash flow, and prepayment penalties.
- **Plan view**: cash on hand, monthly savings and a deal to repeat become a 10-year path in doors, cash flow and equity, with every purchase dated and lender reserves held throughout.
- **Listings (Thunder Bay)**: every morning a scheduled Claude run searches public listing sites for Thunder Bay properties for sale and saves them to the page's database. The Listings tab ranks them by cash flow per door under your assumptions (financing, costs, a rent table for units without stated rents), counted one of two ways you switch between: with your own money as a 20% down payment on a regular mortgage at a big bank's 5-year fixed rate (the default; no DSCR test; your return on that cash), or with a DSCR loan from a B-lender (25% down at its own higher rate, with the lender's DSCR check). Units without stated rents use the city's average asking rent by bedrooms (Rentals.ca), marked as estimates. Opening a listing takes that view's loan to Analyze or Cash. They show as a table (address, price, cash flow per door, the lender check or the mortgage payment, and the return), with tags for listings that beat your targets, new listings and price drops. Tap a row to open it in place: a sentence on the listing (cash per door, the lender's view, asking against your max offer), the full numbers (including the return if you bought it outright, which you can also sort by) and the buttons to analyze it, view it or hide it. Your phone gets a notification when a new or cheaper listing beats all your targets, counted the way you chose.
- **Canadian rules**: any deal can switch to Canada (Ontario): semi-annual mortgage compounding, land transfer tax in closing costs, CCA in the tax card, condo fees and owner-paid utilities in place of HOA. Deals added from Listings are Canadian, and new deals and quick checks start on Canadian rules unless you're working in a US deal of your own.
- **Deal library**: unlimited deals, each a prospect or owned, with a searchable picker. Each deal can carry an address, a listing link and notes, which search, the CSV and the PDF memo include. Starter deals are tagged "Example" until edited.
- **Search** (Ctrl K, or ⌘K on a Mac): open any deal, view or section, or run an action such as export, duplicate or new deal.
- **Undo instead of "are you sure?"**: deleting a deal, applying a what-if, using the max-offer price and starting over each show an Undo button for a few seconds.
- **Simple inputs**: the deal inputs show the basics first (the property and rent, the loan, taxes and insurance). Running costs, cash at closing, loan extras, fix-up and refinance, growth and selling, and the deal's details fold down to one line saying what they're set to, in plain words ("Empty months (vacancy)", "Paid off over 30 years").
- **Phones**: price, rent, down payment and rate sit as calculator cells right above the ledgers, so the main numbers change without opening anything. The tabs sit along the bottom, and on a deal a bar above them keeps its monthly cash flow, return and DSCR in view, with the "Edit deal" button that opens the inputs in a slide-up sheet. First-time visitors get a welcome card with the quick check.
- **Export**: a one-page PDF deal memo (vector, Letter size) and a CSV of every deal. Ctrl+P also prints the memo.
- **Plain language**: each deal gets a plain verdict and a sentence, each fold-down line says what its number means for this deal (`src/lib/explain.js`), and the (i) tips keep the textbook definitions (open on hover, tap or keyboard focus; Escape closes).
- **Look**: a ledger, like a calculator: Inter type, flat ruled panels with tight corners, a dotted leader from each label to its amount and a double rule above the bottom line. Onyx black with green accents for buttons, the selected tab, focus rings and money gained. The sun/moon button switches to a light version and remembers it.
- **Polish**: count-up numbers and animated charts (both off under reduced motion).
- **Accessibility**: no axe-core violations in either theme on phones or desktop, across every view, the search palette, the edit sheet, menus, dialogs and tips. Every control works by keyboard, and scrollable tables can be focused and scrolled.
- **Speed**: views and charts load on demand, so the first load is about 127 KB of gzipped JavaScript (215 KB before). The chart library loads only when you open a chart, and the PDF libraries only when you export.

## Layout

```
src/lib/finance.js        calculation engine: loans, DSCR, cash flow, projection, refinance, sale/IRR, max offer, portfolio (tested)
src/lib/growth.js         growth plan simulation (tested)
src/lib/dscr.js           DSCR bands, colors and the one-line verdict
src/lib/export.js         CSV export (tested)
src/lib/memoPdf.js        PDF deal memo (jsPDF, loaded on demand)
src/lib/runtime.js        hosted-viewer capabilities with plain-browser fallbacks
src/lib/glossary.js       metric explanations used by the hover tips
src/lib/opinion.js        second-opinion prompt and reply parser (tested)
src/lib/explain.js        plain-language meanings for the numbers on screen (tested)
src/lib/quick.js          the quick check: a new deal from a price, a type and a rent (tested)
src/lib/share.js          share a deal by link: encode, and check every field when one is opened (tested)
src/lib/market.js         daily listings: cleaning, merging, listing → deal, ranking, standouts (tested)
src/hooks/useDeals.js     deal library: browser storage + account sync, snapshots for undo
src/hooks/useExports.js   PDF and CSV export with status toasts
src/hooks/useMarket.js    the saved listings feed, live from the page's database
src/components/Section.jsx fold-down sections: one ledger line with the key number and its meaning, detail on demand
src/components/DealLedgers.jsx the summary's two ledgers: each month, and your cash
src/components/CalcInputs.jsx phones: price, rent, down payment and rate above the ledgers
src/components/Dock.jsx   phones: the tabs along the bottom, and the deal's result bar with Edit deal
src/components/QuickCheck.jsx the quick-check form, on the welcome card and in the help panel
src/components/HelpSheet.jsx  help: what each tab does and the words to know (loaded on demand)
src/components/ShareSheet.jsx the share panel: copy the link or use the phone's share sheet (loaded on demand)
src/components/RentHelper.jsx "Don't know the rent?": the Thunder Bay rent for a number of bedrooms
src/components/*          UI sections, plus the search palette, phone sheet and toasts
worker/                   the server: index.js (routes), store.js (a workspace's database), directory.js (public search), schema.js (fields)
src/views/landlord/       the Landlord tab: inbox, calendar, listings, tenants & rent, repairs, expenses, rules, settings
src/rent/                 the public listing, status and repair page (listing/index.html at /listing/, rent/index.html at /rent/)
src/homes/                the public search of listings (homes/index.html at /homes/), and the review of reported listings
src/lib/landlord.js       rent status, the T776 year summary, rent increase timing, reply templates (tested)
src/lib/tenancyRules.js   each province's rules on rent increases, notice, deposits and leases (tested)
src/landing/Landing.jsx   the website's homepage at / (app/index.html is the app at /app/)
public/landing/           the homepage's product screenshots
src/views/HomeView.jsx    home: first-time buyers, money you can get, the suite permit guide (loaded on demand)
src/lib/canada.js         provinces and cities: land transfer tax and first-buyer relief, tax on the insurance premium, income tax, local rent and property tax (tested)
src/lib/firstHome.js      first-time buyer lending rules, qualifying, live-in cost, benefits, savings timeline (tested)
src/lib/suites.js         suite rules by province (and Thunder Bay's city pages), permit steps and payback (tested)
src/views/CashView.jsx    cash view: your own money as 20% down, with the mortgage payment (loaded on demand)
src/views/CompareView.jsx compare view (loaded on demand)
src/views/ListingsView.jsx listings tab (loaded on demand)
scripts/market/           the daily run: RUNBOOK.md, merge.mjs (fold findings into the feed), score.mjs (rank and pick standouts)
scripts/build-artifact.mjs  turns the Vite build into the hosted page
wrangler.jsonc            Cloudflare config for the website (serves dist/)
```

## Daily listings

A scheduled task runs every morning at about 6 am Eastern in a fresh cloud session and follows `scripts/market/RUNBOOK.md`:

1. Read the saved feed (`data/users/<owner>/thunderbay`) and the owner's settings from the page's database.
2. Search the web for Thunder Bay listings (no page scraping) and write what each result states to `found.json`. Only real listings count: each needs the link to its own listing page, copied from the search result (its address names the street number and street), and anything shown sold, expired or with conflicting prices is left out. Saved listings are searched again every few days to confirm they're still for sale.
3. `node scripts/market/merge.mjs prev.json found.json --today YYYY-MM-DD > next.json` keeps first-seen dates, records price changes, turns away any listing without its own page, and drops listings not confirmed for a week or reported sold or gone.
4. Save `next.json` back with a version check, then `node scripts/market/score.mjs next.json bedrock.json` ranks everything and lists standouts for the phone notification.

The page does the full analysis live, so changing an assumption re-ranks the list straight away.

At about 6:34 am a second scheduled step, running in a session that has this repository checked out, copies the saved feed into `public/data/thunderbay.json` and pushes it. Cloudflare rebuilds the website from that push, so its Listings tab shows the same morning list. (The 6 am run itself can't push: scheduled runs start without repository access.)

## MLS® listings from CREA's DDF®

The official listings feed, ready to switch on once a REALTOR® partner signs up for CREA's Data Distribution Facility (DDF®) and names this site as their technology provider. CREA then gives a client id and secret.

1. In Cloudflare (Workers → this worker → Settings → Variables), add `DDF_CLIENT_ID` and `DDF_CLIENT_SECRET` as secrets, and optionally `DDF_CITIES` (city keys, comma-separated, e.g. `thunder-bay,sudbury`; Thunder Bay when unset).
2. Every four hours the worker (`worker/ddf.js`) signs in, pulls each city's active listings with their photos, the listing brokerage and the tax bill, and keeps them as a feed with first-seen dates and price history. A listing missing from DDF for two days drops off.
3. When the site asks for `/data/<city>.json`, the worker joins those listings to the morning search's (`combineFeeds` in `src/lib/ddf.js`): a home both found shows once, as the MLS® listing. Listing cards and pages then show the listing's photos, "Listed by" the brokerage, and CREA's trademark notice.
4. To sync straight away and see the result: `POST /api/admin/ddf` with `Authorization: Bearer <ADMIN_KEY>`. `GET` shows the last sync's report.

Before switching it on, read CREA's DDF® terms with the partner: they set how listings must be shown (attribution, refresh times, what may be changed).

## Brand

- Name: Squarely. Tagline: "Cash flow you can build on."
- Mark: three layers of rock stepping up to the right, like a rising chart (`src/lib/brand.js`). `node scripts/brand-icons.cjs` redraws the app icons and the link preview image from it.
- Accent: emerald (`emerald-700` #047857 light, `emerald-400` #34d399 dark) on zinc "ink" neutrals.
- Type: Inter, with tabular figures for every number.
- Surfaces: flat panels with hairline edges (`.panel` in `src/index.css`) on an onyx (#0b0b0c) or paper-white page, with 4–6 px corners. Numbers sit in ledgers (`LedgerLine` in `src/components/ui.jsx`): label, dotted leader, amount, and a double rule above the bottom line.

Estimates for personal analysis only. Not lending or investment advice.

## A second copy of the site under another name

`scripts/rebrand.mjs` turns a build checkout into the same site under another
name: every "Squarely" a person reads, the site's own address, the Worker's
name (so its accounts and workspaces are its own), and the images that carry
the name (from `brands/<slug>/public/`). The code stays one code base, so every
change reaches both sites.

A brand can also bring its own look. `brands/<slug>/brand.json` gives its name
(which wins over `--name`), a stylesheet whose colours and fonts are laid over
the site's, colour swaps for the few places a colour is written out (PDFs, the
logo), and whether it starts light. Files in `brands/<slug>/src/` replace the
same files in `src/`, for a brand's own logo or homepage.

The second Worker, `real-estate-business`, is set up this way and now runs as
**NorthKey**, the site we grow (it was Homeward until November 2026):
its name, its logo (spruces standing on the income slider, shown without the
name beside it), warm cream and brown colours,
Montserrat and Manrope, light by default, and its own homepage in white and sand
with Newsreader headings
(`brands/real-estate-business/src/landing/Landing.jsx`). Every tool behind it
(the app, listings, accounts, landlord tools) is the same as the main site's.
In Cloudflare (Workers & Pages → Create → Import a repository → this
repository and branch):

- Build command: `node scripts/rebrand.mjs --name "Real Estate Business" --slug real-estate-business --host real-estate-business.signia83.workers.dev --force && npm run build`
- Deploy command: `npx wrangler deploy`

A pull request gets its own link for each site
(`https://<branch>-<worker>.signia83.workers.dev`, with empty databases and none
of the live keys; see `previews` in `wrangler.jsonc`). `npm run build` puts the
right brand on by itself there (`scripts/brand-build.mjs`).

Its icons and link preview are made with
`node brands/real-estate-business/icons.cjs`. The homepage there is its own
file, so a change to the main homepage doesn't reach it on its own.

## City pages for search

`npm run build` ends with `scripts/city-pages.mjs`, which writes plain-HTML pages from the morning listings in `public/data/` into `dist/homes-for-sale/`: one for every city, and one for each kind of home in it (`/homes-for-sale/thunder-bay/duplexes/`) with at least three listings. Each listing is worked out by the listings engine: 20% down at a bank's rate, stated or average asking rents, and cash flow and a grade only where the listing gives its real tax bill. They're added to the built sitemap, so every daily listings commit refreshes them on deploy. A brand copy sets its own look and whether search engines may list them in `brands/<slug>/src/seo/theme.js`. NorthKey is the site we grow, so its pages are listed in search too.

## Offers, pre-approval and agents

- **Make an offer** (each listing's page, `src/views/OfferRoom.jsx`, `src/lib/offerRoom.js`): a range to offer in, an offer-strength read with its reasons, and the dates that follow. Sold prices belong to the real estate boards, so the range is built from the listing's own history (days listed, price cuts), similar homes asking now (same number of units), homes like it that came off the market, and any sold prices the buyer's agent sends them (two or more and the range centres on those).
- **Off the market** (`carryOffMarket` in `src/lib/market.js`): every city feed keeps a year of homes that disappeared (sold or withdrawn: last price, cuts, days listed) or went conditional. The daily listings task runs `node scripts/market/off-market.mjs <date>` after saving the feeds; `scripts/market/off-market-backfill.mjs` rebuilt the record from git history once.
- **Pre-approval** (Get ready, `src/views/PreApproval.jsx`, `src/lib/preapproval.js`): a few answers give the documents a Canadian lender asks for and a one-page lender summary, to download or send with a broker request.
- **Agents**: "Talk to an agent about this home" and Get ready's agent card post to `/api/agent`; requests land in the owner's desk inbox and email like broker requests. Squarely takes no fee from agents (a referral fee to someone unregistered isn't allowed in most provinces).
