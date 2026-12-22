# TIPLY

Use Node 24.14+ and npm 11. From the extracted project folder run `npm ci` then `npm start`. Open http://127.0.0.1:4173 in your wallet-enabled browser. The production frontend is included. After editing, run `npm run build` and restart. The Windows launcher runs the same setup.

The local server uses Node SQLite and saves its database and content-addressed media under data/. Keep that directory private and durable. Back it up with the server stopped. No wallet keys are required by the server.

## Configuration

Copy .env.example to .env to customize. Never put private keys or recovery phrases into this application. APP_ORIGIN must match the browser origin exactly. Use HTTPS for external hosting. The local URL is loopback only.

* PUBLIC_ORIGIN must serve this server’s /media/ at a stable public HTTPS origin for the lifetime of listings. Without it you can review drafts but cannot publish a launch. The publication step makes image and JSON public before transaction approval. Keep the original files available even after a canceled request.
* TIPLY_MINT is optional. Configure only a verified official mint. The supplied public X link does not prove ownership.
* X_CLIENT_ID and X_CLIENT_SECRET require a confidential X OAuth 2.0 application with users.read and tweet.read access. Register the exact APP_ORIGIN plus /api/x/callback. Access tokens are discarded after identity lookup. Disconnect removes the stored identity. Revoke app access on X separately.
* SOLANA_RPC_URL defaults to the public mainnet endpoint. Use a dedicated mainnet provider with simulation, balance, transaction history and finalized receipt support for reliable operation. Wallet Standard is preferred for Phantom and Solflare. Signing targets solana:mainnet and requires mainnet account support and a matching RPC genesis. Legacy injected wallets without a verifiable network cannot prepare transactions. Wallet Standard does not always expose the currently selected network.
* Run npm test, npm run check, npm run lint and npm audit for regression checks. See INVENTORY.md for reference observations and REPORT.md for test boundaries. Images and license links are credited in Docs under Photography credits.

## Discovery

Open http://127.0.0.1:4173/explore. No Pump.fun API key is required. The public endpoint can rate-limit discovery. For sustained traffic set SOLANA_RPC_URL to a trusted provider supporting recent signatures and version 0/1 transactions. To enable the permanent CA link, set TIPLY_MINT in .env to your independently verified official Solana mint and restart the server. No frontend rebuild is needed.

Live covers the last two minutes. Other ranges use confirmed block times from sampled Pump.fun launches observed while discovery is requested. SQLite retains a rolling day of observations, with no historical backfill. Load more adds 12 matches up to 96 per search.

On Railway mount a persistent volume at /data and keep one replica. The Railway defaults use /data for SQLite and /data/media for uploads. Set APP_ORIGIN to the HTTPS site origin when using a custom domain. Existing HOST and DATA_DIR settings take precedence. Do not change an existing volume path without migrating its contents.
