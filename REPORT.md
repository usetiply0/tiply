# Explore and wallet update

Updated src/App.tsx, src/Explore.tsx, src/discovery.css, src/discovery.ts, src/state.tsx, src/Transaction.tsx, server/discovery.ts, server/index.ts, package.json, package-lock.json, README.md and REPORT.md. Added src/wallet.ts, server/history.ts, tests/ux.test.ts and qa/browser.mjs. Rebuilt dist.

## Local verification

* npm run check, npm run lint, npm test (15 passed) and npm run build passed.
* Chrome checked Explore and the connected dialog at 360, 390, 430, 768, 1366 and 1920 pixels. No horizontal document overflow occurred. The browser checked default Live, all windows, newest-first order, distinct mints, a direct Pump.fun link, mint search, 12-second polling, empty results and a forced API outage. Load more expanded 12 to 22 launches. Tests also covered older timestamp boundaries and the 96-result limit.
* The original integration used injected providers. Browser tests exercised simulated Phantom via Wallet Standard, injected Solflare, missing wallets, rejection, connection, account changes, full-address copy and disconnect. No signing or submission was requested. The test blocked the balance endpoint. Unit tests covered wrong network, genesis and account. No real extension approvals or funded transaction tests were performed.
* To repeat browser checks, run npm ci, npm run build, install playwright-core@1.66.1 with npm install --no-save --package-lock=false, start the server with PORT=4182, and run node qa/browser.mjs with Chrome installed. Real RPC availability and the number of recent launches vary.

## Boundaries

Live means the previous two minutes. Confirmed mainnet transaction block times determine age. RPC samples were partial. History accumulates on demand and may have gaps. Some third-party artwork is unavailable. Wallet Standard exposes supported chains and may omit the active network. TIPLY checks reported networks when available, requires account mainnet support for Standard, targets solana:mainnet explicitly and verifies RPC genesis. Legacy wallets without network information cannot prepare transactions. Railway volume persistence requires a mounted /data volume. No deployment or production storage changes were made.

---

## Earlier release notes

# TIPLY implementation and QA

The eight public destinations, wallet profile editor, creator and token detail paths, global search, status and activity dialogs use a shared React interface. The supplied artwork and X link are local brand settings. The later screenshot informed the lime accent, two-line headline, type hierarchy, mint status bar, compact controls and sidebar spacing. The homepage retains the reference carousel and route map. Editorial subjects are not listed as customers.

## Evidence and scope

* Inspected all eight reference pages. See INVENTORY.md for observed versus inferred interactions.
* Exercised the local drawer and all navigation destinations, search with no matches, wallet detection, activity, status refresh, sidebar toggle, carousel navigation and pause, all five demo stages, grid/list mode, categories and time ranges, docs diagram, slider, lifecycle and seven disclosures. Tested invalid handle and destination, valid input, logo selection, preview, back and disconnected review. Draft data stayed local. No real keys or real account sessions were used.
* Before and after the final typography update, browser frame measurements covered the eight public pages, profile gate and two unknown detail states at 360, 390, 430, 768, 1280, 1366 and 1920 CSS pixels. No document overflow appeared in those 77 measurements. This does not cover every populated state, browser or phone.
* Automated tests exercise wallet message validation, challenge reuse and expiration, session logout, origin checks, isolated profile storage across database reopen, invalid data and authorization failures, image validation, transaction matching, rejected evidence, exact amounts and unsigned SDK construction. Test-only keys and temporary databases never populate the app.
* Read-only checks obtained the mainnet genesis hash and a matching public pump.fun version 0 finalized receipt at slot 484203291. No external activity was imported. The app indexes its own version 0 submissions. General market volume and unrelated pump.fun launches are outside the index.
* Real wallet connection, reconnect, account change, disconnect, OAuth identity, public metadata retrieval, funded simulation, signed submission, successful collection, transfer, launch and receipt indexing remain unverified. No claimed end-to-end mainnet acceptance. Buybacks link to pump.fun. No deployment or spending occurred.

## Operational boundaries

Each launch records a voluntary allocation of 2% of rewards. This is not an enforced trading fee. Collection covers bonding-curve SOL only. Manual transfers are labeled by their actual recipient and amount. An X handle typed by a launcher is unverified. An independently confirmed Solana destination is required. No EVM router is used. Check the full recipient and wallet preview before signing.

The app verifies the RPC cluster, accepts same-origin JSON writes, issues short-lived one-use sign-in challenges, stores hashed session identifiers and validates signed messages. It uses an official pump.fun SDK instruction and requests finalized chain evidence. SQLite is designed for one installation. The public feed returns full indexed records. Before production, review wallet and metadata handling independently, enforce storage quotas and content moderation, provide backups, pagination, monitoring and a dedicated RPC. Keep the public metadata origin durable. No independent security audit was performed.

The dependency graph pins updated jayson and toml versions and replaces the native bigint-buffer dependency with a small bounded JavaScript implementation for unsigned Solana layouts. See vendor/integer-codec and its tests. Keep these compatibility tests when upgrading the SDK.

Integration references include [pump.fun program docs](https://github.com/pump-fun/pump-public-docs), [Phantom connections](https://docs.phantom.com/solana/establishing-a-connection), [Solana receipts](https://solana.com/developers/docs/rpc/http/gettransaction) and [X OAuth](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code).

Clean npm ci, TypeScript, Vite production build, ESLint and all 9 Node tests passed. npm reported zero known vulnerabilities in this install.
## Pump.fun Explore and CA bar update

Explore samples up to 12 recent successful transactions involving the Pump mint authority per upstream check. The web listing endpoint returned HTTP 404 in testing. The backend instead decodes the public Pump program’s Anchor creation events with the official SDK via Solana RPC. Only matching Pump program events in successful confirmed transactions are eligible. This feed is separate from finalized TIPLY launches and payments. It cannot guarantee exhaustive coverage during bursts. There is no USD market cap in the creation event. Metadata and images are limited to supported IPFS paths. Unavailable artwork falls back to an icon. Treat all third-party content and ticker names as untrusted.

The browser polls every 12 seconds while visible. Manual refresh shares the server cache. Concurrent reads share one task. The cache keeps the most recent 96 distinct mints in memory. Upstream failure preserves previous records and their original refresh timestamp. A cold failure returns no listings. Partial responses are labeled. The CA bar reads TIPLY_MINT from the server. Missing or malformed values show the coming-soon text. Verify the official mint independently before configuration. A valid public key alone does not demonstrate brand ownership.

### Tests for this update

* npm run check, npm run lint, npm test (13 passed), npm run build passed. Auth, SQLite, failure states, SDK creation and cache checks were included.
* Chrome 159 on Windows ran 112 combinations across eight navigation routes, 360, 390, 430, 768, 1280, 1366 and 1920 px, with missing and isolated test configuration. No document or bar overflow, header overlap or development network label was detected. The full-address test used an intercepted browser response only. Copy resolved, the Solscan target matched, and the bar stayed fixed on scroll. No test mint was written to the app.
* Real upstream reads returned distinct launches. Chrome observed new cards without a reload while the search and time filter remained set. A real card opened the expected pump.fun/coin URL in a new tab. The browser retained 11 cards during the final forced outage check and rendered zero after a cold reload during the outage. Some image servers returned HTTP 403. Eight real images loaded in the filtered refresh check.
* Live wallet approvals and transactions were not executed. No deployment occurred.

### Source changes

Added server/discovery.ts, src/discovery.ts, src/Explore.tsx, src/discovery.css and tests/discovery.test.ts. Updated server/index.ts, src/App.tsx, src/Markets.tsx, src/state.tsx, src/ui.tsx, src/Docs.tsx, src/style.css, README.md and this report. Rebuilt dist.
