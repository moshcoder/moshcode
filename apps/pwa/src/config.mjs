// Central config. Reads .env (if present) with zero deps, then process.env wins.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { vapidKeysFromEnv } from "@profullstack/notifications/server";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Tiny .env loader — does not override anything already in the environment.
// The value group is lazy on purpose: a greedy `(.*)` eats the whitespace the
// trailing `\s*` is there to drop, so `KEY=secret ` exports the trailing space
// as part of the secret, and `KEY="secret" ` never gets unquoted at all.
export function loadEnv(file = path.join(ROOT, ".env")) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i.exec(line);
    if (!m) continue;
    const key = m[1];
    if (process.env[key] !== undefined) continue;
    let val = m[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}
loadEnv();

function readPort(value = process.env.PORT) {
  const raw = value === undefined || value === null || String(value).trim() === "" ? "8080" : String(value).trim();
  if (!/^\d+$/.test(raw)) {
    throw new Error(`PORT must be a decimal integer, got ${JSON.stringify(value)}`);
  }
  const port = Number(raw);
  if (!Number.isSafeInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be between 0 and 65535, got ${JSON.stringify(value)}`);
  }
  return port;
}

const port = readPort();
const origin = (process.env.PUBLIC_ORIGIN || `http://localhost:${port}`).trim().replace(/\/+$/, "");
const rpID = new URL(origin).hostname;

// The pit answers on its own host as well as the app's, and both serve byte
// identical pages. Which host a name's page belongs to is a separate question
// from where WebAuthn and the OAuth callback live, so it gets its own setting
// rather than riding on `origin` — pointing rpID at the pit would invalidate
// every passkey already registered.
const pitOrigin = (process.env.PIT_ORIGIN || origin).trim().replace(/\/+$/, "");

// Remote MCP is served on the product apex in production, even when the
// Express service itself is reached through app.moshcode.sh or Railway.
const mcpOrigin = (process.env.MCP_PUBLIC_ORIGIN || ((process.env.NODE_ENV || "development") === "production"
  ? "https://moshcode.sh"
  : origin)).trim().replace(/\/+$/, "");
export const config = {
  root: ROOT,
  env: process.env.NODE_ENV || "development",
  port,
  origin,
  /** Canonical public home of the namespace — /pit and /n/<name>. */
  pitOrigin,
  /**
   * The crawlproof.com project every Moshpit page reports to: one project for
   * the whole network, so /n/<name>, /pit and the offers add up in one place.
   * Set MOSHPIT_CRAWLPROOF_SITE to an empty string to turn the tag off.
   */
  /** The crawlproof ad slot for the one text line on the registry's own /n/ pages. Empty turns it off. */
  crawlproofAdSlot: (process.env.MOSHPIT_CRAWLPROOF_AD_SLOT ?? "97cc4c72-16c9-4440-9d05-898d455d5b57").trim(),
  crawlproofSite: (process.env.MOSHPIT_CRAWLPROOF_SITE ?? "2cbffe9d-1b6e-43f0-85f3-3cadee132048").trim(),
  mcp: {
    origin: mcpOrigin,
    accessTtlMs: 60 * 60 * 1000,
    refreshTtlMs: 30 * 24 * 60 * 60 * 1000,
    shareTtlMs: 8 * 60 * 60 * 1000,
    maxShareTtlMs: 7 * 24 * 60 * 60 * 1000,
  },
  // WebAuthn relying party = this host.
  rpID,
  rpName: "moshcode",
  sessionSecret: process.env.SESSION_SECRET || "dev-insecure-secret-change-me",
  db: {
    url: process.env.DATABASE_URL || "file:./data/local.db",
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  },
  // Shared HMAC secret with the moshcode CLI for signed approval ingest.
  ingestSecret: process.env.MOSHCODE_WEBHOOK_SECRET || "",
  resend: {
    apiKey: process.env.RESEND_API_KEY || "",
    from: process.env.RESEND_FROM || "moshcode <notify@moshcoding.com>",
  },
  // The mail host behind a name's guard address: `<token>@names.moshcode.sh`
  // forwards to whatever the holder reads, so the real address is never
  // published.
  //
  // The domain is separate from `origin` and `pitOrigin` on purpose. Those two
  // are where the registry answers HTTP; this is where it answers mail, and the
  // two need not be the same host -- moving the pit to another origin must not
  // silently invalidate every contact address already printed on a page.
  //
  // Its own subdomain rather than the apex, and rather than `pit.` -- two
  // separate reasons, both worth writing down:
  //
  //   `pit.moshcode.sh` is a CNAME to Railway, and a CNAME cannot coexist with
  //   an MX record at the same name. Mail there is not a configuration choice,
  //   it is impossible.
  //
  //   The apex would work -- Porkbun's ALIAS is a flattened A, not a CNAME --
  //   but it would put the reputation of forwarded stranger mail on the same
  //   name as any staff mail moshcode.sh ever carries. Forwarding is the
  //   hardest deliverability case there is, so it gets its own name to damage.
  forwardEmail: {
    apiKey: process.env.FORWARDEMAIL_API_KEY || "",
    apiBase: (process.env.FORWARDEMAIL_API_BASE || "https://api.forwardemail.net").replace(/\/+$/, ""),
    domain: (process.env.MOSHPIT_GUARD_DOMAIN || "names.moshcode.sh").trim().toLowerCase(),
  },
  // Web Push (@profullstack/notifications). The public key reaches browsers at
  // run time from GET /api/push/vapid-public-key, never rendered into a page.
  // VAPID_PUBLIC / VAPID_PRIVATE are this app's historic names; the package's
  // VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY work too. null when either is missing.
  push: {
    keys: vapidKeysFromEnv({
      VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC,
      VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY || process.env.VAPID_PRIVATE,
    }),
    subject: process.env.VAPID_SUBJECT || "mailto:anthony@profullstack.com",
  },
  telegram: { botToken: process.env.TELEGRAM_BOT_TOKEN || "" },
  // The Moshpit certificate authority (src/lib/moshpit-ca.mjs). PEM, or base64
  // of PEM (Railway variables are single-line). All three absent = the CA is off
  // and its endpoints answer 503; the rest of the registry is unaffected. The
  // root's private key is never configured anywhere: it signs the issuer once,
  // offline, and stays in the vault.
  moshpitCa: {
    cert: process.env.MOSHPIT_CA_CERT || "",
    key: process.env.MOSHPIT_CA_KEY || "",
    root: process.env.MOSHPIT_CA_ROOT || "",
    leafDays: Number(process.env.MOSHPIT_CA_LEAF_DAYS) || 30,
  },
  slack: { defaultWebhook: process.env.SLACK_WEBHOOK_URL || "" },
  coinpay: {
    apiBase: (process.env.COINPAY_API_BASE || "https://coinpayportal.com").replace(/\/+$/, ""),
    businessId: process.env.COINPAY_BUSINESS_ID || "",
    // Business cp_live_ key: Bearer auth for hosted checkout sessions.
    apiKey: process.env.COINPAY_API_KEY || "",
    webhookSecret: process.env.COINPAY_WEBHOOK_SECRET || "",
    // Site hostname recorded on every checkout session and echoed on webhooks.
    property: process.env.COINPAY_PROPERTY || "app.moshcode.sh",
    oauth: {
      authorizeUrl: process.env.COINPAY_OAUTH_AUTHORIZE_URL || "",
      tokenUrl: process.env.COINPAY_OAUTH_TOKEN_URL || "",
      userinfoUrl: process.env.COINPAY_OAUTH_USERINFO_URL || "",
      clientId: process.env.COINPAY_OAUTH_CLIENT_ID || "",
      redirectUri: `${origin}/auth/coinpay/callback`,
      scope: process.env.COINPAY_OAUTH_SCOPE || "openid profile",
    },
  },
  /**
   * Whether a guard address can be minted right now.
   *
   * False is a working state, not a broken one: contacts are still recorded,
   * they are simply not published until there is a mail host to forward them.
   */
  get guardMailEnabled() {
    return Boolean(this.forwardEmail.apiKey && this.forwardEmail.domain);
  },
  get coinpayLoginEnabled() {
    return Boolean(this.coinpay.oauth.authorizeUrl && this.coinpay.oauth.clientId);
  },
  /**
   * Operators: the accounts allowed to reach /api/admin/*.
   *
   * `ADMIN_EMAILS`, a comma- or space-separated list of account emails. Read
   * on every call rather than once at boot, so a test (or a restart-free env
   * change on a dev box) sees the current value. Unset means nobody is an
   * operator, which is the safe default: the admin routes answer 403 to all.
   */
  get adminEmails() {
    return parseAdminEmails(process.env.ADMIN_EMAILS);
  },
  secure: (process.env.NODE_ENV || "development") === "production",
};

/** `"a@x.com, B@y.com"` to a Set of lowercased addresses. Blank entries dropped. */
export function parseAdminEmails(value = "") {
  return new Set(String(value || "").split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter((s) => s.includes("@")));
}
