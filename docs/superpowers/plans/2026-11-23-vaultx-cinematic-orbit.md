# VaultX Cinematic Orbit Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an original Cinematic Orbit public landing page to the existing VaultX PH application without changing its authentication, dashboard, server, database, or administration behavior.

**Architecture:** The root route will render a new React landing-page composition backed by a fixed bilingual content module. A lightweight Canvas/CSS scene supplies the 2.5D orbital hero, while isolated TradingView wrappers lazily load the three provider widgets and retain labeled fallbacks. Pure helpers own route selection and referral-link generation so the existing host and role routing can be regression-tested without coupling it to the visual components.

**Tech Stack:** React 18, Vite 6, CSS, Canvas 2D, Vitest, React Testing Library, TradingView embed scripts

**Spec:** `docs/superpowers/specs/2026-11-23-vaultx-cinematic-orbit-design.md`

## Global Constraints

- Preserve all unrelated uncommitted changes in `C:\vaultxph`; edit only scoped files and never use destructive Git commands.
- Do not create Git commits because existing modified files contain user work that must not be accidentally included or split.
- Treat `docs/superpowers/specs/2026-11-23-vaultx-landing-copy-snapshot.md` as the fixed English/Korean content source.
- Keep all server APIs, database code, authentication behavior, dashboards, admin routes, and master-admin routes unchanged.
- Use Canvas 2D and CSS for the hero. Do not add Three.js, WebGL, or another rendering engine.
- Keep TradingView as the only third-party market-data provider and never fabricate market values.
- Preserve referrals using the current trimmed, non-empty `ref` behavior and `URLSearchParams`.
- Respect reduced motion, keyboard navigation, semantic structure, visible focus states, and WCAG AA text contrast.
- The page must remain readable and complete when Canvas, animation, or TradingView is unavailable.

## Review Focus

- A root URL with spaces or special characters in `ref` must produce one correctly encoded `/register?ref=...` link, while an empty value must produce `/register`.
- Main-host `/` must render the landing page without changing the existing admin-host `/`, `/register`, `/login`, `/user`, `/admin`, `/master`, or `/master/login` outcomes.
- A blocked or failed TradingView script must leave reserved layout space, the widget label, source link, and provider disclosure visible.
- `prefers-reduced-motion: reduce`, a hidden document, or an off-screen hero must stop continuous Canvas updates and retain a composed static ornament.
- At mobile width, the menu, language switcher, calls to action, hero copy, workspace panels, and disclosures must remain keyboard reachable and must not overflow horizontally.

---

### Task 1: Test Harness and Fixed Landing Content

**Files:**
- Modify: `client/package.json`
- Modify: `client/vite.config.js`
- Create: `client/src/test/setup.js`
- Create: `client/src/pages/landing/landingContent.js`
- Test: `client/src/pages/landing/landingContent.test.js`

**Interfaces:**
- Produces: `getLandingCopy(lang: 'en' | 'ko') -> LandingCopy`
- Produces: `TRADINGVIEW_CONFIG` with `ticker.symbols`, `chart.symbol`, and `watchlist.market`
- Produces: `CAPABILITY_IDS` and `JOURNEY_IDS` arrays used as stable render keys

- [ ] **Step 1: Add a failing content test**

  Assert that `getLandingCopy('en')` returns the exact approved hero headline, all five capability titles, all four journey titles, the access disclaimer, and risk copy. Assert the Korean copy returns the approved Korean headline, capability titles, journey titles, access copy, and risk copy. Assert an unknown locale falls back to English. Assert the TradingView ticker symbols exactly match the eight-symbol snapshot.

- [ ] **Step 2: Run the content test and verify RED**

  Run: `npm --prefix client test -- landingContent.test.js`

  Expected: the test command or module import fails because the Vitest setup and `landingContent.js` do not exist.

- [ ] **Step 3: Add the minimal Vitest configuration**

  Add `test` and `test:watch` scripts; add `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, and `@testing-library/user-event` as dev dependencies. Configure Vite's `test.environment` as `jsdom` and load `src/test/setup.js`.

- [ ] **Step 4: Implement the fixed content module**

  Transcribe the approved snapshot into one `en` object and one `ko` object with matching keys. Keep provider-controlled English strings in the Korean object where the snapshot does. Export the interfaces listed above without adding marketing claims.

- [ ] **Step 5: Run the content test and full current suite**

  Run: `npm --prefix client test -- landingContent.test.js`

  Expected: all content assertions pass.

  Run: `npm --prefix client test`

  Expected: all discovered tests pass with zero failures.

- [ ] **Step 6: Record a scoped checkpoint**

  Run `git diff -- client/package.json client/vite.config.js client/src/test/setup.js client/src/pages/landing/landingContent.js client/src/pages/landing/landingContent.test.js` and confirm no unrelated file content is present. Do not commit.

### Task 2: Referral Links and Application Route Resolution

**Files:**
- Create: `client/src/routing/appRouting.js`
- Create: `client/src/pages/landing/landingLinks.js`
- Test: `client/src/routing/appRouting.test.js`
- Test: `client/src/pages/landing/landingLinks.test.js`
- Modify: `client/src/App.jsx`
- Create: `client/src/pages/landing/LandingPage.jsx`

**Interfaces:**
- Produces: `resolveAppRoute({ pathname, hostname }) -> 'landing' | 'register' | 'login' | 'admin-login' | 'master-login' | 'user' | 'admin' | 'master'`
- Produces: `getRegisterHref(search: string) -> string`
- Produces: initial `LandingPage` component used only for the main-host root route

- [ ] **Step 1: Write failing routing tests**

  Cover main-host `/`, `/register`, `/login`, `/user`, `/admin`, `/master`, and `/master/login`; `admin.*` root and login behavior; `master.*` root and login behavior. Test `getRegisterHref('')`, `?ref=`, a trimmed code, spaces, Unicode, `&`, and an unrelated query parameter.

- [ ] **Step 2: Run the routing tests and verify RED**

  Run: `npm --prefix client test -- appRouting.test.js landingLinks.test.js`

  Expected: both imports fail because the helpers do not exist.

- [ ] **Step 3: Implement pure route and referral helpers**

  Move only route-selection decisions out of `App.jsx`; leave authentication lookup and `ProtectedRoute` behavior in place. Implement `getRegisterHref` with `URLSearchParams`, trimming the retrieved value and constructing a new query string.

- [ ] **Step 4: Integrate the landing route**

  Add an initial semantic `LandingPage` placeholder. Update `App.jsx` so the main-host root renders it, `/register` renders the existing `RegisterPage`, and every existing login/protected/admin/master outcome remains equivalent.

- [ ] **Step 5: Run routing tests and build**

  Run: `npm --prefix client test -- appRouting.test.js landingLinks.test.js`

  Expected: all route and referral cases pass.

  Run: `npm --prefix client run build`

  Expected: Vite exits 0 and emits `client/dist`.

- [ ] **Step 6: Record a scoped checkpoint**

  Inspect the diff for `App.jsx`, the two helpers, their tests, and the placeholder page. Confirm no dashboard or authentication implementation was changed. Do not commit.

### Task 3: Semantic Landing Narrative and Bilingual Interaction

**Files:**
- Modify: `client/src/pages/landing/LandingPage.jsx`
- Create: `client/src/pages/landing/LandingPage.css`
- Create: `client/src/pages/landing/LandingHeader.jsx`
- Create: `client/src/pages/landing/CapabilityIcon.jsx`
- Test: `client/src/pages/landing/LandingPage.test.jsx`
- Modify: `client/src/i18n/translations.js`
- Modify: `client/index.html`

**Interfaces:**
- Consumes: `getLandingCopy`, `CAPABILITY_IDS`, `JOURNEY_IDS`, `getRegisterHref`, and the existing `useI18n()` contract
- Produces: section ids `homepage-content`, `capabilities`, `platform`, `journey`, `access`, and `risk-disclosure`
- Produces: header language controls that persist through the existing `vaultx_lang` storage behavior

- [ ] **Step 1: Write a failing landing-page behavior test**

  Render `LandingPage` inside `I18nProvider`. Assert the semantic heading sequence, five capabilities, four journey stages, risk disclosure, exact registration href with referral, `/login` actions, `/user#portfolio`, `/user#trading`, and all required section ids. Click Korean and assert the approved Korean hero, capability, journey, access, and risk strings appear. Open and close the mobile menu and assert `aria-expanded` and focus behavior.

- [ ] **Step 2: Run the landing-page test and verify RED**

  Run: `npm --prefix client test -- LandingPage.test.jsx`

  Expected: assertions fail because the placeholder does not contain the required structure or interactions.

- [ ] **Step 3: Implement the complete semantic narrative**

  Compose the header, hero copy, market-strip frame, capability rail, workspace shell, journey, access card, footer, and disclosures from the fixed content object. Use code-native SVG for capability marks. Add no Canvas or TradingView script behavior yet.

- [ ] **Step 4: Implement the Cinematic Orbit visual system in CSS**

  Add scoped landing-page tokens, editorial serif/sans/mono font roles, obsidian layers, champagne-gold borders, smoked-glass panels, focus states, section spacing, desktop grid, mobile stacking, and reduced-motion CSS. Keep global theme changes limited to safe font loading or variables needed by the page.

- [ ] **Step 5: Run the landing test and full suite**

  Run: `npm --prefix client test -- LandingPage.test.jsx`

  Expected: all narrative, route, language, and menu assertions pass.

  Run: `npm --prefix client test`

  Expected: zero failures.

- [ ] **Step 6: Record a scoped checkpoint**

  Review the landing, translations, and HTML diff for exact snapshot copy, no invented claims, and no unrelated translation changes. Do not commit.

### Task 4: Lightweight 2.5D Orbit Scene

**Files:**
- Create: `client/src/pages/landing/OrbitScene.jsx`
- Create: `client/src/pages/landing/orbitRenderer.js`
- Test: `client/src/pages/landing/orbitRenderer.test.js`
- Test: `client/src/pages/landing/OrbitScene.test.jsx`
- Modify: `client/src/pages/landing/LandingPage.jsx`
- Modify: `client/src/pages/landing/LandingPage.css`

**Interfaces:**
- Produces: `getOrbitMode({ reducedMotion, documentHidden, inViewport }) -> 'static' | 'active' | 'paused'`
- Produces: `drawOrbitFrame(context, dimensions, state)` as the Canvas 2D renderer
- Produces: `OrbitScene` component with an `aria-hidden` Canvas and decorative CSS layers

- [ ] **Step 1: Write failing orbit lifecycle tests**

  Assert static mode for reduced motion, paused mode for hidden documents and off-screen scenes, active mode only when visible and allowed, capped device-pixel ratio sizing, requestAnimationFrame cancellation on unmount, and a decorative Canvas that is absent from the accessibility tree.

- [ ] **Step 2: Run orbit tests and verify RED**

  Run: `npm --prefix client test -- orbitRenderer.test.js OrbitScene.test.jsx`

  Expected: imports fail because the orbit modules do not exist.

- [ ] **Step 3: Implement the deterministic Canvas renderer**

  Draw a sparse star field, central metallic core, perspective ellipse rings, fine ticks, nodes, soft bloom, and restrained connecting lines. Seed decorative positions so visual output does not jump between renders. Cap pixel density and particle count by viewport size.

- [ ] **Step 4: Implement lifecycle and 2.5D interaction**

  Use `matchMedia`, `IntersectionObserver`, `visibilitychange`, `ResizeObserver`, pointer position, and a single animation frame loop. CSS layers provide glass and gold depth; Canvas provides particles and orbit geometry. Static mode draws once.

- [ ] **Step 5: Integrate and verify tests**

  Place the scene behind the hero's right column without changing the semantic reading order.

  Run: `npm --prefix client test -- orbitRenderer.test.js OrbitScene.test.jsx LandingPage.test.jsx`

  Expected: all focused tests pass.

- [ ] **Step 6: Record a scoped checkpoint**

  Inspect the orbit diff for one animation loop, complete cleanup, no WebGL/Three.js dependency, and no interactive controls hidden inside the decorative scene. Do not commit.

### Task 5: Lazy TradingView Widgets and Workspace Fallbacks

**Files:**
- Create: `client/src/pages/landing/TradingViewWidget.jsx`
- Test: `client/src/pages/landing/TradingViewWidget.test.jsx`
- Modify: `client/src/pages/landing/LandingPage.jsx`
- Modify: `client/src/pages/landing/LandingPage.css`

**Interfaces:**
- Consumes: `TRADINGVIEW_CONFIG`
- Produces: `TradingViewWidget({ type, config, title, fallback })`
- Produces: widget states `idle`, `loading`, `ready`, and `failed`

- [ ] **Step 1: Write failing widget tests**

  Assert no provider script is inserted before intersection, the correct provider URL/config appears after intersection, the reserved container and disclosure remain during loading, a script error produces the supplied fallback, and unmount removes owned scripts/observers without touching unrelated scripts.

- [ ] **Step 2: Run widget tests and verify RED**

  Run: `npm --prefix client test -- TradingViewWidget.test.jsx`

  Expected: import fails because the widget wrapper does not exist.

- [ ] **Step 3: Implement the widget wrapper**

  Use a dedicated ref container and append the official TradingView embed script only when near the viewport. Serialize only the fixed configuration from the content module. Keep a labeled fallback visible until the provider renders and after errors.

- [ ] **Step 4: Integrate the ticker, chart, and watchlist**

  Use the eight-symbol ticker below the hero, the advanced EUR/USD chart in the workspace, and the Forex market-quotes watchlist beside the allocation panel. Preserve all provider/source/latency disclosures.

- [ ] **Step 5: Run widget tests and full suite**

  Run: `npm --prefix client test -- TradingViewWidget.test.jsx LandingPage.test.jsx`

  Expected: focused tests pass.

  Run: `npm --prefix client test`

  Expected: zero failures.

- [ ] **Step 6: Record a scoped checkpoint**

  Confirm the diff contains no invented quotes, balances, performance, or execution claims beyond the fixed illustrative snapshot. Do not commit.

### Task 6: Browser QA, Regression Checks, and Hostinger Package

**Files:**
- Modify only as required by failures found in this task
- Create: `vaultxph-cinematic-orbit-hostinger.zip` only after all verification passes

**Interfaces:**
- Consumes: the completed landing page and the existing root build/deployment scripts
- Produces: verified `client/dist` and a clean Hostinger ZIP containing the application source and required deployment files

- [ ] **Step 1: Run the complete automated verification**

  Run: `npm --prefix client test`

  Expected: all tests pass with zero failures.

  Run: `npm run build`

  Expected: client dependency install/build exits 0 and produces `client/dist/index.html` plus assets.

- [ ] **Step 2: Start a local production-equivalent preview**

  Use the existing application start path or Vite preview as appropriate. Verify the representative page returns HTTP 200 before opening it in the browser QA tool.

- [ ] **Step 3: Verify desktop behavior at 1440px**

  Check hero composition, animation, sticky header transition, every anchor, English/Korean switching, registration referral href, sign-in path, TradingView loading/fallback behavior, workspace readability, focus order, and console errors.

- [ ] **Step 4: Verify mobile behavior at 390px**

  Check the menu sheet, no horizontal overflow, readable disclosures, static or reduced ornament density, stacked capabilities/workspace, touch targets, and protected dashboard links.

- [ ] **Step 5: Verify reduced motion and widget failure**

  Emulate reduced motion and confirm the orbit is static. Block or disable the provider script and confirm labeled fallbacks and all disclosures remain visible without layout collapse.

- [ ] **Step 6: Re-run verification after any QA fixes**

  Run: `npm --prefix client test && npm run build`

  Expected: both commands exit 0 after the final code state.

- [ ] **Step 7: Package the Hostinger archive safely**

  Build `C:\vaultxph\vaultxph-cinematic-orbit-hostinger.zip` from an explicit include set without overwriting the existing archive. Exclude `.git`, `.env`, `node_modules`, every ZIP, temporary files, logs, test caches, and local editor state. Include `.env.production.example`, application source, `package*.json`, deployment documentation, database schema, public assets, and built client output required by the existing deployment workflow.

- [ ] **Step 8: Inspect the archive and report evidence**

  List archive entries and confirm no `.env`, `.git`, `node_modules`, or nested ZIP appears. Record the archive size, automated test count, build exit status, QA widths, and any external-widget verification limitation in the final handoff.

