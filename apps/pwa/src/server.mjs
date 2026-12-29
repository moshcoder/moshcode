// app.moshcode.sh — Express PWA entrypoint.
import express from "express";
import cookieParser from "cookie-parser";
import path from "node:path";
import { config } from "./config.mjs";
import { migrate } from "./migrate.mjs";
import { sessionMiddleware, csrfGuard } from "./lib/session.mjs";
import { authRouter } from "./routes/auth.mjs";
import { passkeyRouter } from "./routes/passkey.mjs";
import { coinpayRouter } from "./routes/coinpay.mjs";
import { approvalsRouter } from "./routes/approvals.mjs";
import { creditsRouter } from "./routes/credits.mjs";
import { cliRouter } from "./routes/cli.mjs";
import { sessionsRouter } from "./routes/sessions.mjs";
import { herdRouter } from "./routes/herd.mjs";
import { organizationsRouter } from "./routes/organizations.mjs";
import { mcpRouter } from "./routes/mcp.mjs";
import { mcpOAuthBrowserRouter, mcpOAuthMachineRouter } from "./routes/mcp-oauth.mjs";
import { pagesRouter } from "./routes/pages.mjs";
import { legalRouter } from "./routes/legal.mjs";
import { pricingRouter } from "./routes/pricing.mjs";
import { settingsSyncRouter } from "./routes/settings-sync.mjs";
import { moshpitRouter } from "./routes/moshpit.mjs";
import { socialsRouter } from "./routes/socials.mjs";
import { adminRouter } from "./routes/admin.mjs";
import { invitesRouter, refMiddleware } from "./routes/invites.mjs";
import { MAX_BATCH, MAX_PUBLISH_BYTES } from "./lib/moshpit-content.mjs";
import { endExpiredLeases, expireOffers } from "./moshpit.mjs";
import { startRingFooterRefresh, RING_FOOTER_OPTIONS } from "./lib/ring-footer.mjs";
import { descriptor } from "@profullstack/footer";
import { playerCss, playerJs } from "./lib/player-bundle.mjs";

const app = express();
app.disable("x-powered-by");
if (config.secure) app.set("trust proxy", 1); // Railway terminates TLS

// body parsing — keep the raw body for HMAC signature verification
const captureRaw = (req, _res, buf) => { req.rawBody = buf.toString("utf8"); };

// Publishing takes a batch, and a batch does not fit in body-parser's 100kb
// default: the API documents a ceiling of MAX_BATCH items and would have 413'd
// a legitimate one before the handler ever saw it.
//
// Scoped to the publishing paths rather than raised globally. The limit is what
// stops an unauthenticated POST from making the process buffer megabytes, and
// `verify` above copies every body into a string as well — so the cost of
// raising it is paid on every route, while only this one needs the room.
//
// Mounted BEFORE the global parser because body-parser skips a request whose
// body has already been read. Whichever runs first sets the limit; reverse
// these two lines and the 100kb default silently wins again.
app.use("/api/moshpit/sites", express.json({ limit: MAX_PUBLISH_BYTES, verify: captureRaw }));
app.use(express.json({ verify: captureRaw }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// static
app.use(express.static(path.join(config.root, "public"), { maxAge: "1h" }));
// the @simplewebauthn/browser UMD bundle, served from node_modules (no CDN)
app.get("/vendor/simplewebauthn-browser.umd.js", (_req, res) =>
  res.sendFile(path.join(config.root, "node_modules/@simplewebauthn/browser/dist/bundle/index.umd.min.js")));
// xterm.js — /sessions/:id is a real terminal emulator, not a <div> of text.
// Same deal as above: shipped from node_modules, never a CDN.
const vendor = {
  "/vendor/xterm.js": "node_modules/@xterm/xterm/lib/xterm.js",
  "/vendor/xterm.css": "node_modules/@xterm/xterm/css/xterm.css",
  "/vendor/xterm-addon-fit.js": "node_modules/@xterm/addon-fit/lib/addon-fit.js",
  // the Web Push browser client (an ES module) that public/push.js imports
  "/vendor/notifications-client.js": "node_modules/@profullstack/notifications/src/client.js",
};
for (const [route, file] of Object.entries(vendor)) {
  app.get(route, (_req, res) => res.sendFile(path.join(config.root, file), { maxAge: "1h" }));
}
// @profullstack/player, bundled once on first use (lib/player-bundle.mjs); public/pf-player-init.js
// loads it only on a page with a video file on it (a name's published site).
app.get("/pf-player.js", async (_req, res) => {
  try {
    res.set("cache-control", "public, max-age=3600").type("text/javascript").send(await playerJs());
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    res.status(503).type("text/plain").send("player unavailable");
  }
});
app.get("/pf-player.css", (_req, res) =>
  res.set("cache-control", "public, max-age=3600").type("text/css").send(playerCss()));

app.get("/healthz", (_req, res) => res.json({ ok: true, env: config.env }));
// The Profullstack webring descriptor (the ring footer is on the sign-in page).
app.get("/.well-known/openwebring.json", (_req, res) =>
  res.json(descriptor({ site: RING_FOOTER_OPTIONS.site, name: "moshcode app" })));

app.use(sessionMiddleware);
app.use(refMiddleware); // ?ref= -> referral_code cookie (first touch), recorded at sign-up

// OAuth token/registration and MCP calls are machine endpoints. Mount them
// before browser CSRF; each MCP call is bearer-authenticated and token issuance
// is protected by authorization-code + PKCE instead of cookies.
app.use(mcpOAuthMachineRouter);
app.use(mcpRouter);

app.use(csrfGuard);

// routes
app.use(legalRouter);     // /privacy, /terms
app.use(pricingRouter);   // /pricing -> the public page on moshcode.sh
app.use(authRouter);      // GET / (+ /auth/login|register|logout)
app.use(passkeyRouter);
app.use(coinpayRouter);
app.use(approvalsRouter);
app.use(creditsRouter);
app.use(invitesRouter);   // /redeem, /credits/redeem, /invites, /i/<code>, /api/credits/redeem
app.use(cliRouter);       // /cli/authorize, /cli/token, /api/me
app.use(adminRouter);     // /api/admin/*, ADMIN_EMAILS operators only
app.use(sessionsRouter);  // /sessions (live CLI mirror) + /api/sessions
app.use(herdRouter);      // /m (the herd on a phone, PRD 0020) + /api/herd/*
app.use(organizationsRouter); // organizations, teams, membership, and session sharing
app.use(mcpOAuthBrowserRouter); // /oauth/authorize — logged-in consent + CSRF
app.use(pagesRouter);     // /app, /settings
app.use(settingsSyncRouter); // /api/settings (+ /settings/sync) — the pit's /save and /load
app.use(socialsRouter);   // public browser composers used by /post
app.use(moshpitRouter);  // /pit + /api/moshpit/* — the namespace

app.use((req, res) => res.status(404).type("html").send(
  `<body style="background:#070806;color:#edf2e4;font-family:monospace;padding:14vh 24px;text-align:center"><h1 style="color:#a6ff1a">404</h1><p>no such page in the pit.</p><a style="color:#a6ff1a" href="/">back to the pit →</a></body>`));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  // An unreadable or oversized body is the caller's mistake, and body-parser
  // reports it as a 4xx. Without this branch it fell through to the 500 below,
  // so a script that sent too much was told the server had a bug — and went
  // looking in the wrong place. Report the status body-parser chose.
  const status = Number(err?.status ?? err?.statusCode) || 500;
  if (status >= 400 && status < 500) {
    const detail = err?.type === "entity.too.large"
      ? `that body is too large. Publish up to ${MAX_BATCH} items at a time, and split the batch if it is still refused — publishing upserts on the slug, so a split batch is safe to retry.`
      : "could not read that request body as JSON";
    if (req.path.startsWith("/api/") || req.path === "/mcp" || req.path.startsWith("/oauth/")) {
      return res.status(status).json({ error: detail });
    }
    return res.status(status).type("text").send(`${detail}\n`);
  }
  console.error(err);
  res.status(500).type("html").send(`<body style="background:#070806;color:#ff0050;font-family:monospace;padding:14vh 24px;text-align:center"><h1>500</h1><p>a bug got in. (there are no bugs, only features.)</p></body>`);
});

/**
 * How often the clock's decisions get written down.
 *
 * Both sweeps are tidy-up: an offer is expired because its date passed and a
 * lease is over because its term ran out, and every reader works that out for
 * itself. What the sweep adds is the part a reader cannot do, because it is a
 * write -- taking the tenant's target, records and keys back off a name whose
 * lease has ended, so the name stops serving their site rather than merely
 * stopping resolving as theirs.
 *
 * Hourly, and once at boot. Nothing here is time-critical to the minute, and a
 * lease that ends at 3am should not need somebody awake.
 */
const SWEEP_MS = 60 * 60 * 1000;

async function sweep() {
  try {
    const { expired } = await expireOffers();
    const { reverted } = await endExpiredLeases();
    if (expired || reverted) console.log(`🧹 moshpit: ${expired} offers expired, ${reverted} leases reverted`);
  } catch (e) {
    // Logged and swallowed. A sweep that throws must not take the process with
    // it -- everything it does, the read-time checks already do correctly.
    console.error("moshpit sweep failed:", e?.message ?? e);
  }
}

async function main() {
  await migrate();
  await sweep();
  // Unref'd so it never holds the process open on its own.
  setInterval(sweep, SWEEP_MS).unref();
  startRingFooterRefresh();
  app.listen(config.port, () => console.log(`🤘 app.moshcode.sh on :${config.port} (${config.env}) — ${config.origin}`));
  // PID 1 in its container: without a handler `docker stop` waits 10 s for SIGKILL.
  for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => process.exit(0));
}
main().catch((e) => { console.error("boot failed:", e); process.exit(1); });

export { app };
