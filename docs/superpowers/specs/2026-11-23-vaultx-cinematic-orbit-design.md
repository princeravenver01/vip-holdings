# VaultX Cinematic Orbit Landing Page Design

## Intent

Replace only the public root page of the existing VaultX PH application with an original presentation-led landing page. The page reuses the information architecture and factual copy currently published at `vaultx.vip`, but presents it through the selected Cinematic Orbit direction. Existing authentication, dashboards, APIs, database code, administration pages, and account flows remain intact.

The landing page should make VaultX feel like a considered financial operating environment. It must explain the product before asking visitors to register, while clearly separating third-party market data and illustrative interface data from real customer results.

## Goals

- Create a distinctive obsidian, champagne-gold, and warm-white visual system around a 2.5D orbital hero.
- Make the platform understandable through a visible product workspace, market context, and the five existing capability statements.
- Preserve the published risk, data-provenance, and illustrative-data disclosures.
- Connect every call to action to the existing VaultX PH routes and protected dashboard tabs.
- Preserve referral attribution when visitors arrive at `/?ref=<username>`.
- Deliver a responsive, accessible, production-ready React page that performs well on ordinary mobile hardware and Hostinger hosting.

## Non-goals

- Do not copy the current landing page's layout, visual treatment, or 3D scene.
- Do not modify server APIs, database schemas, authentication logic, dashboards, or admin interfaces.
- Do not add subscriptions, pricing promises, performance claims, testimonials, customer logos, certifications, broker connectivity claims, or live customer balances.
- Do not build a full WebGL or Three.js scene.
- Do not turn the landing page into a functional trading or order-entry interface.

## Constraints

- Work inside the existing Vite and React client in `C:\vaultxph`.
- Preserve all unrelated uncommitted user changes.
- Treat `docs/superpowers/specs/2026-11-23-vaultx-landing-copy-snapshot.md` as the fixed, approved content source. Do not re-scrape changing live copy during implementation.
- Use local, optimized visual assets for the hero and brand. TradingView embeds remain external because they provide third-party market data.
- Respect `prefers-reduced-motion`, keyboard navigation, visible focus states, semantic headings, and minimum readable text sizes.
- The page must remain useful if Canvas, animation, TradingView, or network-loaded widgets fail.
- Build output must continue to be served by the existing Express and Hostinger deployment flow.

## Approaches Considered

### Cinematic Orbit with 2.5D motion, selected

Layered Canvas and CSS create an orbital instrument from rings, a globe-like core, fine ticks, glass panels, particles, and glow. Pointer and scroll input produce restrained parallax and rotation. This preserves the cinematic identity while avoiding the runtime weight and compatibility risk of a full 3D engine.

### Command Center

A dashboard-first hero makes the application immediately concrete and was the strongest product-led alternative. It was not selected because the user preferred the more expressive Cinematic Orbit identity. Its information density will still inform the workspace section.

### Editorial Capital

A mineral-white editorial composition creates strong differentiation and a private-wealth tone. It was not selected because it underplays the active market-intelligence character of VaultX.

## Visual System

- Background: deep obsidian and black-blue with subtle film grain, sparse particles, and very low-contrast technical grid lines.
- Primary accent: champagne gold, reserved for actions, orbit highlights, section indices, and active states.
- Secondary materials: smoked glass, brushed silver, warm white, and graphite.
- Typography: an editorial display serif for major statements, a restrained sans-serif for interface copy, and a mono face for market data and disclosures.
- Layout: wide desktop composition with generous negative space, clear section boundaries, and a 12-column grid. Mobile becomes a single-column narrative with the orbital scene behind or above the hero copy.
- Motion: slow continuous orbit, tiny particle drift, pointer parallax, masked section reveals, ticker motion, and subtle dashboard depth. Motion never blocks reading or navigation.

## Page Structure

### Header

- VaultX logo at left.
- Anchor links: Platform, Capabilities, How it works, Access.
- English and Korean language controls.
- Sign In routes to `/login`.
- Register Free routes to `/register`, preserving any valid `ref` query parameter.
- Desktop header is transparent over the hero, then gains a smoked-glass surface after scrolling. Mobile uses an accessible menu sheet.

### Hero

- Eyebrow: `VAULTX / THE FINANCIAL FRONTIER`.
- Headline: `A new perspective on wealth.`
- Supporting copy: `Market intelligence. Portfolio visibility. A more considered way to navigate the world of finance.`
- Primary action: `Enter VaultX`, routed to registration with referral preservation.
- Secondary action: `Explore the platform`, scrolling to the workspace section.
- 2.5D orbital instrument occupies the right half on desktop and becomes a shallower, non-obstructive composition on mobile.
- Include the published disclosure that platform information and interface previews are illustrative and do not represent live performance.

### Market Strip

- A framed TradingView ticker tape sits between the hero and capability narrative.
- Label it `Forex market watch / TradingView`.
- Include the published third-party quote, latency, source, and execution-price disclosures.
- When the widget fails or is blocked, retain a styled placeholder with the source and disclosure text.

### Capabilities

- Section heading: `Structured context. Deliberate action.`
- Preserve the five published capabilities and descriptions: Market intelligence, Opportunity discovery, Portfolio visibility, Controlled execution, and Security-first access.
- Present them as an indexed horizontal rail on large screens and a stacked sequence on small screens.
- Use small line illustrations built from native SVG or CSS so the section stays sharp and lightweight.

### Platform Workspace

- Section heading: `The full picture. Beautifully in focus.`
- Recreate the published illustrative portfolio overview, Forex chart/watchlist, allocation and exposure values, and their disclosures inside a cinematic command-center frame.
- The portfolio data remains explicitly labeled illustrative. TradingView-provided charts and quotes remain explicitly labeled third party and potentially delayed.
- `Open portfolio` routes to `/user#portfolio`; the existing protected route sends signed-out visitors to `/login`.
- `Review order workflow` and `Explore discovery workspace` route to `/user#trading`.
- Dashboard panels use smoked glass and gold edge light, but prioritize legibility over glow.

### How It Works

- Section heading: `From intelligence to intention.`
- Preserve the four stages and supporting descriptions: Establish context, Evaluate exposure, Review the intent, Maintain visibility.
- Use a scroll-linked orbital path or radial index that resolves into a straight stacked path on mobile and under reduced motion.

### Access

- Section heading: `Platform access`.
- Preserve the existing account-access explanation, non-subscription clarification, and investment-product disclaimer.
- Primary action: `Register free`, routed to `/register` with referral preservation.
- Secondary action: `Sign in to an existing account`, routed to `/login`.

### Footer and Risk Disclosure

- Preserve the existing risk disclosure and informational-use language.
- Repeat the primary navigation, registration, sign-in, and disclosure anchors.
- Show the current copyright year and responsible-participation statement.

## Language Behavior

- English is the default landing-page locale.
- The Korean control switches to the approved Korean strings in the fixed copy snapshot without reloading. Provider-controlled widget labels, symbols, and source strings that remain English in the published Korean locale also remain English here.
- The selected locale is stored through the existing i18n layer where possible and persists when the visitor moves into authentication or the application.
- Brand names, market symbols, and provider names remain untranslated.

## Referral Behavior

- Match the current registration flow: when the root URL contains a trimmed, non-empty `ref` parameter, all registration links append the same value to `/register` using `URLSearchParams`. Do not add a server lookup or invent additional syntax validation.
- Landing-page anchor navigation must not remove the query parameter from the current URL.
- Invalid or absent referral values do not block normal navigation; registration simply uses `/register` without a referral parameter.

## Performance and Accessibility

- Render the hero ornament using a lightweight Canvas layer plus CSS transforms; no Three.js dependency.
- Pause continuous animation when the document is hidden and reduce work when the ornament is outside the viewport.
- Under `prefers-reduced-motion`, render a static composed state with simple opacity transitions only.
- Use responsive image formats, lazy-load below-the-fold visual assets, and reserve widget space to prevent layout shift.
- Maintain WCAG AA contrast for text and controls, a logical heading structure, descriptive labels, and keyboard-accessible navigation.

## TradingView Decision

- Keep the three live provider roles from the fixed copy snapshot: an eight-symbol Forex ticker tape, an advanced EUR/USD chart, and a Forex market-quotes watchlist.
- Load each widget lazily when its reserved container approaches the viewport.
- Do not substitute static or invented market values. A failed or blocked widget shows the labeled fallback and the unchanged provider disclosure.

## Acceptance Criteria

- `/` renders the new landing page; `/register`, `/login`, `/user`, `/admin`, and `/master` retain their existing behavior.
- `/?ref=tester` sends every registration action to `/register?ref=tester`.
- Header anchors move to the intended sections and remain keyboard accessible.
- English and Korean modes cover all landing-page copy.
- The 2.5D hero animates on capable desktop browsers, remains readable on mobile, and becomes static with reduced motion.
- TradingView failures do not remove disclosures or collapse the layout.
- No customer performance, broker execution, subscription entitlement, or certification is implied.
- The client production build completes with no new console errors from the landing page.
- Browser QA covers representative desktop and mobile widths before packaging.

## Builder Decisions

- Choose the exact Canvas drawing implementation, easing curves, and particle count within the performance constraints.
- Choose locally available font files or compatible licensed web fonts that preserve the serif, sans, and mono roles.
- Refine spacing, breakpoints, and panel crop behavior during visual QA without changing the content sequence.
- Reuse existing brand assets where suitable and create new code-native SVG/CSS ornamentation where it produces a cleaner result.
