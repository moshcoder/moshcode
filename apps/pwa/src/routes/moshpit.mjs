// The Moshpit namespace: claim `.<whatever>`, alias it, exempt names from the
// alias, and resolve.
//
//   GET    /api/moshpit/log?since=&limit=     the allocation log, in order, to anyone
//   GET    /api/moshpit/tlds                  the public registry (`?mine=1` for yours)
//   POST   /api/moshpit/tlds                  claim `.<whatever>`
//   GET    /api/moshpit/tlds/:tld             availability lookup, no auth
//   PUT    /api/moshpit/tlds/:tld/alias       point .tld at another TLD you own
//   DELETE /api/moshpit/tlds/:tld/alias       stop pointing it anywhere
//   GET    /api/moshpit/tlds/:tld/exempt      names held back from the alias
//   POST   /api/moshpit/tlds/:tld/exempt      hold one back
//   DELETE /api/moshpit/tlds/:tld/exempt      let it follow the alias again
//   GET    /api/moshpit/resolve?name=&mode=   resolve + precedence for a client resolver
//   GET    /api/moshpit/records?name=         the records a name publishes, no auth
//   GET    /api/moshpit/twin?name=            the clearnet domain backfilling a name, no auth
//   GET    /api/moshpit/tlds/:tld/twin        the same, by tld + ?label=
//   POST   /api/moshpit/tlds/:tld/twin        claim a domain for a name you hold — issues the challenge
//   POST   /api/moshpit/tlds/:tld/twin/verify check the TXT proof and start serving it
//   PUT    /api/moshpit/tlds/:tld/twin/expiry when the registration lapses, so we drop it first
//   DELETE /api/moshpit/tlds/:tld/twin        stop backfilling
//   GET    /api/moshpit/tlds/:tld/records     the same, by tld + ?label=
//   POST   /api/moshpit/tlds/:tld/records     publish a record on a name you hold
//   DELETE /api/moshpit/tlds/:tld/records     withdraw one
//   GET    /pit                               the human page
//   PUT    /api/moshpit/tlds/:tld/names/feed  point a name you hold at an RSS/Atom feed
//   PUT    /api/moshpit/tlds/:tld/names/c0mpute  point a name you hold at a c0mpute site
//   GET    /api/moshpit/sites/:name/content   everything a name publishes
//   POST   /api/moshpit/sites/:name/content   publish a page, section or post (upsert — the webhook)
//   GET    /api/moshpit/sites/:name/content/:slug   one item
//   PUT    /api/moshpit/sites/:name/content/:slug   replace one item
//   DELETE /api/moshpit/sites/:name/content/:slug   take one down
//   POST   /api/moshpit/links                 shorten a url — the pit's /shorten
//   GET    /api/moshpit/links                 the short links you have minted
//   DELETE /api/moshpit/links/:code           take one down
//   GET    /f/:code                           follow one
//   GET    /pit/records                       the DNS records on the names you hold
//   GET    /pit/dns                           how to reach these names from a machine
import { checkoutConfigured, checkoutEmail, createCheckoutSession } from "../lib/coinpay-checkout.mjs";
import { createHash } from "node:crypto";
import { Router } from "express";
import { page as shellPage, footer, appBar, esc } from "../lib/html.mjs";
import { requireAuth, csrfInput } from "../lib/session.mjs";
import { bearer, userForApiKey } from "../lib/apikey.mjs";
import { balance } from "../lib/credits.mjs";
import { resolverConfig } from "../lib/moshpit-resolvers.mjs";
import { landingFor } from "../lib/moshpit-landing.mjs";
import { buildPromo, boughtName, BUILD_PROMO_CSS, BUILD_URL, BUILD_PRICE_USD, HOSTING_PRICE_USD } from "../lib/moshpit-build-promo.mjs";
import { FEED_KINDS, loadFeed } from "../lib/feed.mjs";
import {
  sendOfferAnswer,
  sendOfferToHolder,
  sendOfferVerification,
} from "../lib/moshpit-offer-mail.mjs";
import { FEED_CSS, feedPage, feedUnavailable } from "../lib/moshpit-feed-page.mjs";
import { CONTENT_KINDS, MAX_BATCH } from "../lib/moshpit-content.mjs";
import {
  MAX_CONCURRENT_STREAMS, MAX_LINE_BYTES, MAX_STREAM_BYTES, MAX_STREAM_ITEMS, STREAM_CONTENT_TYPES,
  acquireStreamSlot, isStreamContentType, ndjsonItems,
} from "../lib/moshpit-publish-stream.mjs";
import { SITE_CSS, sitePage, sitePart } from "../lib/moshpit-site-page.mjs";
import { nameQuery, tldQuery } from "../lib/moshpit-search.mjs";
import {
  MAX_BODY_BYTES, ORIGIN_TIMEOUT_MS, checkTarget, fetchOrigin, fetchOriginTls, forwardableHeaders, tlsRedirect,
} from "../lib/moshpit-gateway.mjs";
import {
  activeLease,
  addPin,
  agreedTerms,
  addRecord,
  answerCounter,
  bumpLink,
  clearAlias,
  clearExempt,
  countContent,
  countContentForNames,
  countNames,
  countRecordNames,
  countTldLog,
  countTlds,
  countTldsForUser,
  countSearchTlds,
  countTldsNotOwnedBy,
  createLink,
  CONTACT_VISIBILITY,
  CHILD_PRICE_USD,
  DEFAULT_TLD_PRICE_USD,
  DEFAULT_VISIBILITY,
  ENDING_PRICE_USD,
  describeOffer,
  deleteContent,
  deleteLink,
  effectiveStatus,
  getContactPrivate,
  getContent,
  getLink,
  getName,
  getOffer,
  getTld,
  getTldWithPrice,
  guardAddress,
  listAliasesTo,
  listContactsForUser,
  listContent,
  listAllNames,
  listExempt,
  listLeasesForUser,
  listLinks,
  listNames,
  listNamesForUser,
  listOffersForHolder,
  listPins,
  listRecordNames,
  listRecords,
  listRecordsForNames,
  listTlds,
  listTldsForUser,
  listTldsNotOwnedBy,
  MAX_BULK_TLDS,
  MAX_LISTING_PRICE_USD,
  MAX_TTL,
  MIN_TTL,
  makeOffer,
  normalizeLabel,
  normalizeMode,
  normalizePinKind,
  normalizeSlug,
  normalizeTld,
  offerActor,
  offerIsLive,
  openNamePurchase,
  openOfferPurchase,
  parseMoshpitName,
  PIN_KINDS,
  pinsForName,
  popularLabels,
  publicContactFor,
  putContent,
  quoteName,
  RECORD_HELP,
  RECORD_TYPES,
  recordsForName,
  registerName,
  registerTld,
  registerTlds,
  releaseName,
  removeContact,
  removePin,
  removeRecord,
  resolutionPreference,
  resolveMoshpitName,
  retryContactAlias,
  respondToOffer,
  searchTlds,
  setAlias,
  setContact,
  setExempt,
  setNameC0mpute,
  setNameFeed,
  setNameTarget,
  setTldPrice,
  shortCount,
  suggestedLabels,
  summarizeBulkClaim,
  tldLog,
  tldRejection,
  userEmail,
  verifyOffer,
  zoneLine,
  TWIN_PRICE_USD,
  availableTwins,
  claimTwin,
  clearnetTwins,
  getTwin,
  removeTwin,
  setTwinExpiry,
  twinForName,
  twinProofName,
  verifyTwin,
} from "../moshpit.mjs";
import { config } from "../config.mjs";
import { appSitemapXml, isAppHost, robotsTxt } from "../lib/crawl-hosts.mjs";

/**
 * Every page this router draws carries the Moshpit crawlproof tag. A proxied
 * origin's own HTML is passed through untouched — that page is its owner's.
 */
const page = (opts) => shellPage({ ...opts, tracker: config.crawlproofSite });

/**
 * One sponsored text line, on the registry's own pages for a name or an ending
 * and only for signed-out visitors. A name that shows its holder's site, feed
 * or origin never carries it: that page is its holder's.
 */
const adLine = (user) => user || !config.crawlproofAdSlot ? "" : `
  <iframe src="https://crawlproof.com/api/ads/frame?slot=${encodeURIComponent(config.crawlproofAdSlot)}&amp;format=text_link" title="Advertisement" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" scrolling="no" style="display:block;border:0;width:100%;height:40px;margin-top:22px"></iframe>`;
import { shortLinkUrl } from "../lib/moshpit-links.mjs";
import { caEnabled, caMaterial } from "../lib/moshpit-ca.mjs";
import { getNameCertificate, issueNameCertificate, listNameCertificates } from "../lib/moshpit-certs.mjs";
import { c0mputeEdgeHost, effectiveC0mputeTarget } from "../lib/moshpit-c0mpute.mjs";

export const moshpitRouter = Router();

const bad = (res, error, status = 400) => res.status(status).json({ error });
const unauthorized = (res) => res.status(401).json({ error: "sign in first" });

/**
 * The machine half of the namespace.
 *
 * Everything under /api/moshpit is described at the top of this file as an API,
 * and it was one only if you happened to have a browser cookie. `moshcode`
 * holds an API key that /api/me and /api/sessions both accept; every endpoint
 * here answered that same key with 401, so the namespace was the one part of
 * the product no script could touch.
 *
 * Same helper, same keys, same 401 when there is no key -- this is not a new
 * way in, it stops one router being the exception. A cookie session still wins
 * when both are present, because that is the caller who is already identified.
 *
 * Only /api/moshpit. The /pit pages are browser routes: they are CSRF-guarded
 * form posts, and a bearer token has no business standing in for a session
 * there.
 */
moshpitRouter.use("/api/moshpit", async (req, _res, next) => {
  if (!req.user) {
    const user = await userForApiKey(bearer(req));
    if (user) req.user = user;
  }
  next();
});

/* ---------- API ---------- */

/**
 * The registry, optionally filtered.
 *
 * `?q=` is what the filter box on /pit calls on every (debounced) keystroke:
 * `eggs` is a substring, `def*` is a glob, and tldQuery() decides which. It
 * answers with a name count per ending so the results can say how big each one
 * is without a second round trip per row.
 *
 * Unauthenticated and cheap on purpose -- the registry is public, and a filter
 * that only worked signed in would not help anyone deciding whether to sign up.
 * `?scope=` narrows to yours or everybody else's; yours needs a session, the
 * rest does not.
 */
moshpitRouter.get("/api/moshpit/tlds", async (req, res) => {
  const mine = Boolean(req.query.mine) || req.query.scope === "mine";
  if (mine && !req.user) return unauthorized(res);

  const filter = tldQuery(req.query.q);
  if (filter) {
    const scope = mine ? "mine" : req.query.scope === "theirs" ? "theirs" : "all";
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const tlds = await searchTlds(filter.like, {
      scope, userId: req.user?.id ?? null, exact: filter.exact, limit,
    });
    return res.json({
      query: filter.query,
      total: await countSearchTlds(filter.like, { scope, userId: req.user?.id ?? null }),
      tlds: tlds.map((t) => ({
        tld: t.tld,
        alias_of: t.alias_of,
        price_usd: t.price_usd,
        name_count: Number(t.name_count ?? 0),
        mine: Boolean(req.user && t.user_id === req.user.id),
      })),
    });
  }

  // `total` on every answer, because the alternative is what this used to do:
  // hand back 200 rows out of thousands with nothing in the response saying so.
  // A client cannot tell a complete list from a truncated one by looking at it,
  // and reading "absent from the list" as "does not exist" is the mistake that
  // shape invites.
  const { limit, offset } = pageParams(req.query);

  if (mine) {
    // Unpaged by default, as it has always been: this is the answer to "what do
    // I hold", and imposing a page size on it now would truncate the one call
    // that was telling the whole truth.
    const tlds = await listTldsForUser(req.user.id, limit === null ? {} : { limit, offset });
    return res.json({ total: await countTldsForUser(req.user.id), limit, offset, tlds });
  }

  // The default page size is the 200 this always applied — kept so existing
  // callers see no change in what arrives, only in being told there is more.
  const applied = limit ?? DEFAULT_PAGE;
  const tlds = await listTlds({ limit: applied, offset });
  res.json({ total: await countTlds(), limit: applied, offset, tlds: tlds.map(publicTld) });
});

/**
 * One ending as a stranger may see it.
 *
 * This endpoint used to return the row as it sits in the table, which meant
 * `owner_email` in cleartext for every ending in the registry — thousands of
 * real addresses, other people's included, to anyone who could count to 200 in
 * an `?offset=`. Nobody consented to that and nothing read it: not
 * moshpit-registry, not the DNS bridge, not a single page in this app. It was a
 * SELECT that grew a route.
 *
 * The policy it now follows is the one /api/moshpit/log already wrote down —
 * ownership is public, the account behind it is not. Everything a mirror
 * legitimately needs is still here: which ending, where it points, what a name
 * under it costs, when it was claimed.
 *
 * `owner` is the same digest the log publishes, and it is the reason this is a
 * redaction rather than a deletion. Two endings held by one person still
 * visibly share a holder, so "who holds how much of the namespace" — the
 * question that made the email field useful — is still answerable, by the same
 * value, from either endpoint. Reaching the holder is what a contact is for.
 */
const publicTld = (t) => ({
  tld: t.tld,
  owner: ownerDigest(t.user_id),
  alias_of: t.alias_of,
  price_usd: t.price_usd,
  created_at: t.created_at,
});

/**
 * `?limit=` and `?offset=`, or null for "as it comes".
 *
 * These were read on the `?q=` branch and ignored everywhere else, so paging
 * the plain list did nothing at all — every page came back as page one, which
 * looks exactly like a list that happens to have 200 things in it.
 *
 * The ceiling is a real limit rather than a suggestion: without one, `?limit=`
 * is a way to ask the database for every row it has, and the pager exists
 * precisely so nobody has to.
 */
const MAX_PAGE = 1000;
const DEFAULT_PAGE = 200;

function pageParams(query) {
  const raw = Number.parseInt(query.limit, 10);
  const limit = Number.isInteger(raw) && raw > 0 ? Math.min(MAX_PAGE, raw) : null;
  const offsetRaw = Number.parseInt(query.offset, 10);
  const offset = Number.isInteger(offsetRaw) && offsetRaw > 0 ? offsetRaw : 0;
  return { limit, offset };
}

/**
 * The allocation log, in order, to anyone who asks.
 *
 * `moshpit_tlds` is a cache; this table is the record. That distinction was
 * written into the model months ago and then went nowhere, because nothing
 * could read it: no route, no export, no way for a second copy of this registry
 * to exist. "The directory can be mirrored and served by anyone" was true of
 * the schema and false of the product.
 *
 * Unauthenticated, because a log only one party can read settles nothing. The
 * point of publishing it is that a claim can be checked against the order it
 * was made in, by someone who does not trust us -- and a reader who has to ask
 * us for permission first is trusting us again.
 *
 * `?since=` is a seq, exclusive. A mirror stores the last seq it saw and asks
 * for what came after; catching up and staying caught up are the same call.
 *
 * The owning account is a digest rather than the user id. Ownership is already
 * public -- who claimed `.eggs` first is the whole point -- but the account
 * behind it is not, which is the same line /api/moshpit/tlds/:tld draws when it
 * answers "already registered" without saying by whom. The digest is stable and
 * derived only from the id, so two entries by one owner are still visibly one
 * owner, and every mirror computes the same value for them.
 */
moshpitRouter.get("/api/moshpit/log", async (req, res) => {
  const sinceRaw = Number.parseInt(req.query.since, 10);
  const since = Number.isInteger(sinceRaw) && sinceRaw > 0 ? sinceRaw : 0;

  const limitRaw = Number.parseInt(req.query.limit, 10);
  const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(MAX_PAGE, limitRaw) : DEFAULT_LOG_PAGE;

  // One more than asked for, so "is there another page" is answered by what
  // came back rather than by a second count that could disagree with it.
  const rows = await tldLog({ since, limit: limit + 1 });
  const more = rows.length > limit;
  const entries = more ? rows.slice(0, limit) : rows;

  res.json({
    total: await countTldLog(),
    since,
    limit,
    // The seq to pass back as `?since=`. Null means caught up -- not "start
    // again", which is what an absent cursor would otherwise be read as.
    next: more ? entries[entries.length - 1].seq : null,
    entries: entries.map((e) => ({
      seq: e.seq,
      tld: e.tld,
      action: e.action,
      owner: ownerDigest(e.user_id),
      at: e.at,
    })),
  });
});

// 500 rather than the 200 the endings list uses: these rows are small, and a
// mirror catching up from empty is the normal case rather than the exception.
const DEFAULT_LOG_PAGE = 500;

const ownerDigest = (userId) =>
  (userId ? createHash("sha256").update(`moshpit:owner:${userId}`).digest("hex").slice(0, 16) : null);

moshpitRouter.post("/api/moshpit/tlds", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await registerTld({
    tld: req.body?.tld,
    userId: req.user.id,
    ownerEmail: req.user.email ?? null,
    ownerKey: typeof req.body?.owner_key === "string" ? req.body.owner_key : null,
  });
  // 409 rather than 400 when the name is gone: the request was well formed,
  // someone else simply got there first, and a client should be able to tell
  // those apart without parsing the message.
  if (!result.ok) return bad(res, result.error || "could not register that TLD", result.taken ? 409 : 400);
  res.status(201).json({ tld: result.tld });
});

/**
 * Availability lookup. Answers for every case rather than 404ing on "not
 * registered" -- unregistered is a legitimate answer here, and this is what a
 * registration page calls as you type.
 */
moshpitRouter.get("/api/moshpit/tlds/:tld", async (req, res) => {
  const tld = normalizeTld(req.params.tld);
  if (!tld) {
    return res.status(400).json({
      tld: req.params.tld, available: false,
      reason: "not a valid TLD — letters, digits and dashes only, no dots",
    });
  }
  const reserved = tldRejection(tld);
  if (reserved) return res.json({ tld, available: false, reason: reserved });

  const owned = await getTld(tld);
  if (owned) {
    // Deliberately not the owning user id -- ownership is public, the account
    // behind it is not.
    return res.json({ tld, available: false, reason: "already registered", registered_at: owned.created_at });
  }
  res.json({ tld, available: true });
});

moshpitRouter.put("/api/moshpit/tlds/:tld/alias", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await setAlias({ from: req.params.tld, to: req.body?.to, userId: req.user.id });
  if (!result.ok) return bad(res, result.error || "could not set that alias");
  res.json({ from: normalizeTld(req.params.tld), to: normalizeTld(req.body?.to) });
});

moshpitRouter.delete("/api/moshpit/tlds/:tld/alias", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await clearAlias(req.params.tld, req.user.id);
  if (!result.ok) return bad(res, result.error || "could not clear that alias");
  res.json({ from: normalizeTld(req.params.tld), to: null });
});

moshpitRouter.get("/api/moshpit/tlds/:tld/exempt", async (req, res) => {
  const tld = normalizeTld(req.params.tld);
  if (!tld) return bad(res, "not a valid TLD");
  res.json({ tld, exempt: await listExempt(tld) });
});

moshpitRouter.post("/api/moshpit/tlds/:tld/exempt", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await setExempt({ tld: req.params.tld, label: req.body?.label, userId: req.user.id });
  if (!result.ok) return bad(res, result.error || "could not exempt that name");
  res.status(201).json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label), exempt: true });
});

moshpitRouter.delete("/api/moshpit/tlds/:tld/exempt", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await clearExempt({ tld: req.params.tld, label: req.body?.label, userId: req.user.id });
  if (!result.ok) return bad(res, result.error || "could not clear that exemption");
  res.json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label), exempt: false });
});

/* ---- names under a TLD ---- */

moshpitRouter.get("/api/moshpit/tlds/:tld/names", async (req, res) => {
  const tld = normalizeTld(req.params.tld);
  if (!tld) return bad(res, "not a valid TLD");
  res.json({ tld, names: await listNames(tld) });
});

moshpitRouter.post("/api/moshpit/tlds/:tld/names", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await registerName({
    tld: req.params.tld, label: req.body?.label, userId: req.user.id, target: req.body?.target,
    feed: req.body?.feed, feedKind: req.body?.feed_kind,
  });
  if (!result.ok) return bad(res, result.error || "could not register that name", result.taken ? 409 : 400);
  res.status(201).json({ name: result.name });
});

/**
 * Point a name at a feed, or clear it by sending an empty one.
 *
 * Its own endpoint rather than another field on the retarget PUT: the two are
 * set at different times by different people (a deploy script owns the target,
 * a publisher owns the feed), and folding them together would mean a script
 * that only knows about addresses silently wiping a feed it never sent.
 */
moshpitRouter.put("/api/moshpit/tlds/:tld/names/feed", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await setNameFeed({
    tld: req.params.tld, label: req.body?.label, userId: req.user.id,
    feed: req.body?.feed, kind: req.body?.feed_kind,
  });
  if (!result.ok) return bad(res, result.error || "could not set that feed");
  res.json({
    tld: normalizeTld(req.params.tld),
    label: normalizeLabel(req.body?.label),
    feed: result.feed,
    feed_kind: result.kind,
  });
});

/**
 * Point a name at a c0mpute site, or clear it by sending an empty `site`.
 *
 * `{ label, site }`, where site is the 20-hex id `c0mpute hosting publish`
 * prints. Its own endpoint for the reason the feed has one: a deploy script
 * that only knows about targets must not wipe a site it never sent. The answer
 * says whether an edge is configured, because without one the site is stored
 * but nothing serves it yet, and an owner should hear that now rather than
 * from a visitor.
 */
moshpitRouter.put("/api/moshpit/tlds/:tld/names/c0mpute", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await setNameC0mpute({
    tld: req.params.tld, label: req.body?.label, userId: req.user.id, site: req.body?.site,
  });
  if (!result.ok) return bad(res, result.error || "could not set that c0mpute site");
  const edge = c0mputeEdgeHost();
  res.json({
    tld: normalizeTld(req.params.tld),
    label: normalizeLabel(req.body?.label),
    c0mpute: result.site,
    edge,
    served: Boolean(result.site && edge),
  });
});

moshpitRouter.put("/api/moshpit/tlds/:tld/names", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await setNameTarget({
    tld: req.params.tld, label: req.body?.label, userId: req.user.id, target: req.body?.target,
  });
  if (!result.ok) return bad(res, result.error || "could not retarget that name");
  res.json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label), target: req.body?.target ?? null });
});

moshpitRouter.delete("/api/moshpit/tlds/:tld/names", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await releaseName({ tld: req.params.tld, label: req.body?.label, userId: req.user.id });
  if (!result.ok) return bad(res, result.error || "could not release that name");
  res.json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label), released: true });
});

/* ---- what a name publishes here ---- */

/**
 * Resolve `:name` for a content route.
 *
 * Aliases are followed, so `hello.agentic` and `hello.agent` are one site
 * rather than two half-empty ones, and a webhook configured before an alias was
 * repointed keeps writing to the place the reads come from.
 */
async function siteName(input) {
  const resolution = await resolveMoshpitName(input);
  if (!resolution) return null;
  const parsed = parseMoshpitName(resolution.resolved);
  if (!parsed) return null;
  return { ...parsed, name: resolution.name, resolved: resolution.resolved, registered: resolution.name_registered };
}

/**
 * Everything a name publishes, drafts included, to its owner.
 *
 * Public for a published site — it is the same content the page draws, and a
 * site that can be read by a browser but not by a script is one that cannot be
 * mirrored, backed up or moved. Drafts are the exception: they are only in the
 * answer when the caller owns the name.
 */
moshpitRouter.get("/api/moshpit/sites/:name/content", async (req, res) => {
  const site = await siteName(req.params.name);
  if (!site) return bad(res, "not a Moshpit name");
  if (!site.registered) return res.status(404).json({ error: "that name is not registered", content: [] });

  const owner = await getName(site.tld, site.label);
  const mine = Boolean(req.user && owner && owner.user_id === req.user.id);
  const items = await listContent(site.tld, site.label);

  res.json({
    name: site.name,
    resolved: site.resolved,
    content: mine ? items : items.filter((item) => item.published_at),
  });
});

/**
 * Publish something. The endpoint a webhook points at.
 *
 * POST rather than PUT because the caller does not have to know the slug — send
 * a title and one is made — and it upserts rather than failing on a repeat,
 * because anything firing over HTTP retries. The slug is the identity, so the
 * same call twice is the same post once.
 *
 * A body may be one item or an array of them: a feed importer, a crossposter
 * and a backfill all have several things to say at once, and making them fire
 * one request each is how a publish endpoint turns into a rate limit. They are
 * applied in order and each reports its own outcome, so a bad item in a batch
 * does not discard the good ones.
 */
moshpitRouter.post("/api/moshpit/sites/:name/content", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const site = await siteName(req.params.name);
  if (!site) return bad(res, "not a Moshpit name");

  const payload = Array.isArray(req.body) ? req.body : [req.body ?? {}];
  if (!payload.length) return bad(res, "nothing to publish");
  if (payload.length > MAX_BATCH) return bad(res, `publish up to ${MAX_BATCH} items at a time`);

  const results = [];
  for (const input of payload) {
    // eslint-disable-next-line no-await-in-loop
    const result = await putContent({ tld: site.tld, label: site.label, userId: req.user.id, item: input });
    results.push(result.ok
      ? { ok: true, created: result.created, slug: result.item.slug, url: `${config.pitOrigin}/n/${encodeURIComponent(site.resolved)}/${result.item.slug}` }
      : { ok: false, error: result.error });
  }

  const failed = results.filter((result) => !result.ok);
  // One item in, one item out — a caller that sent an object should not have to
  // unwrap an array of one to find out what happened.
  const body = Array.isArray(req.body) ? { results } : results[0];

  // 207 when a batch was partly applied: 200 would claim it all worked and 400
  // would suggest none of it did, and both send the caller looking in the wrong
  // place. A single item keeps the plain answer it always had.
  if (!Array.isArray(req.body)) {
    return failed.length ? bad(res, results[0].error) : res.status(results[0].created ? 201 : 200).json(body);
  }
  return res.status(failed.length ? (failed.length === results.length ? 400 : 207) : 201).json(body);
});

/**
 * Publish a lot, reporting each item as it lands.
 *
 * The batch endpoint above buffers: the whole body is parsed before the handler
 * runs, so its ceiling is however much we are willing to hold for anyone who
 * asks. This one reads NDJSON — one item per line — and writes each line as it
 * arrives, so a five-hundred-item import costs the same memory as a one-item
 * one and the caller sees progress instead of a stalled request.
 *
 * The response is NDJSON too, and starts before the request has finished
 * uploading. That is the whole point: a progress bar needs the first `progress`
 * line while the last item is still on the wire.
 *
 * Because the status line goes out before the first item is written, a cap hit
 * halfway through cannot be reported as a status code. It arrives as a final
 * `error` line instead, and the items already written stay written — the same
 * partial-success contract the batch endpoint's 207 has, expressed in the only
 * way a stream can express it.
 */
moshpitRouter.post("/api/moshpit/sites/:name/content/stream", async (req, res) => {
  if (!req.user) return unauthorized(res);
  if (!isStreamContentType(req.get("content-type"))) {
    return bad(res, `send ${STREAM_CONTENT_TYPES[0]} — one JSON object per line`);
  }
  const site = await siteName(req.params.name);
  if (!site) return bad(res, "not a Moshpit name");

  // Refused rather than queued. A queue here is a slower way to run out of
  // memory, and a caller that can retry is better served by being told now.
  const release = acquireStreamSlot();
  if (!release) {
    res.set("retry-after", "5");
    return res.status(503).json({ error: `too many uploads in flight (${MAX_CONCURRENT_STREAMS}); retry shortly` });
  }

  res.status(200);
  res.set("content-type", "application/x-ndjson; charset=utf-8");
  res.set("cache-control", "no-store");
  // nginx buffers a proxied response by default, which would hold every
  // progress line until the upload finished and deliver them all at once — a
  // progress bar that jumps from 0 to 100. This opts that off for this
  // response only, so the deploy vhost needs no special case.
  res.set("x-accel-buffering", "no");
  res.flushHeaders?.();

  const line = (obj) => res.write(`${JSON.stringify(obj)}\n`);
  const started = Date.now();
  let created = 0;
  let updated = 0;
  let failed = 0;
  let seen = 0;

  line({
    type: "accepted",
    name: site.name,
    resolved: site.resolved,
    limits: { items: MAX_STREAM_ITEMS, bytes: MAX_STREAM_BYTES, lineBytes: MAX_LINE_BYTES },
  });

  try {
    for await (const entry of ndjsonItems(req)) {
      seen = entry.index;

      if (entry.error) {
        failed += 1;
        line({ type: "progress", index: entry.index, ok: false, error: entry.error });
        continue;
      }

      // eslint-disable-next-line no-await-in-loop
      const result = await putContent({ tld: site.tld, label: site.label, userId: req.user.id, item: entry.item });
      if (result.ok) {
        if (result.created) created += 1; else updated += 1;
        line({
          type: "progress",
          index: entry.index,
          ok: true,
          created: result.created,
          slug: result.item.slug,
          url: `${config.pitOrigin}/n/${encodeURIComponent(site.resolved)}/${result.item.slug}`,
        });
      } else {
        failed += 1;
        line({ type: "progress", index: entry.index, ok: false, error: result.error });
      }
    }

    line({ type: "done", items: seen, created, updated, failed, ms: Date.now() - started });
  } catch (err) {
    line({
      type: "error",
      code: err?.code || "failed",
      error: err?.message || "the upload failed",
      items: seen,
      created,
      updated,
      failed,
    });
  } finally {
    release();
    res.end();
  }
});

moshpitRouter.get("/api/moshpit/sites/:name/content/:slug", async (req, res) => {
  const site = await siteName(req.params.name);
  if (!site) return bad(res, "not a Moshpit name");
  const item = await getContent(site.tld, site.label, req.params.slug);
  if (!item) return res.status(404).json({ error: "nothing published at that slug" });

  const owner = await getName(site.tld, site.label);
  const mine = Boolean(req.user && owner && owner.user_id === req.user.id);
  if (!item.published_at && !mine) return res.status(404).json({ error: "nothing published at that slug" });
  res.json({ name: site.name, item });
});

/** Replace one item. The slug in the path wins over one in the body. */
moshpitRouter.put("/api/moshpit/sites/:name/content/:slug", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const site = await siteName(req.params.name);
  if (!site) return bad(res, "not a Moshpit name");

  const result = await putContent({
    tld: site.tld, label: site.label, userId: req.user.id,
    item: { ...(req.body ?? {}), slug: req.params.slug },
  });
  if (!result.ok) return bad(res, result.error || "could not publish that");
  res.status(result.created ? 201 : 200).json({ ok: true, created: result.created, item: result.item });
});

moshpitRouter.delete("/api/moshpit/sites/:name/content/:slug", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const site = await siteName(req.params.name);
  if (!site) return bad(res, "not a Moshpit name");

  const result = await deleteContent({
    tld: site.tld, label: site.label, userId: req.user.id, slug: req.params.slug,
  });
  if (!result.ok) return bad(res, result.error || "could not take that down", result.missing ? 404 : 400);
  res.json({ name: site.name, slug: result.slug, deleted: true });
});

/* ---- short links ---- */

/**
 * Mint a short link. `/shorten <url>` in the pit is one call to this.
 *
 * Authenticated, and authenticated by API key as much as by session: the thing
 * asking is usually a terminal holding the token `moshcode login` wrote, not a
 * browser. Anonymous minting is the difference between a shortener and an open
 * redirector with a database — the second is what phishing kits are built on,
 * and the only thing standing between the two is an account that can be
 * suspended.
 *
 * Idempotent per account: shortening the same URL twice returns the same code
 * (see createLink), so a retried request cannot quietly mint a second one.
 */
moshpitRouter.post("/api/moshpit/links", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await createLink({
    url: req.body?.url,
    name: req.body?.name ?? null,
    userId: req.user.id,
    base: config.pitOrigin,
  });
  if (!result.ok) return bad(res, result.error || "could not shorten that");
  res.status(result.created ? 201 : 200).json({
    ...result.link,
    created: result.created,
    short: shortLinkUrl(result.link.code, config.pitOrigin),
  });
});

/** What this account has shortened, newest first. */
moshpitRouter.get("/api/moshpit/links", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const links = await listLinks(req.user.id);
  res.json({
    links: links.map((link) => ({ ...link, short: shortLinkUrl(link.code, config.pitOrigin) })),
  });
});

/** Take one down. A dead code 404s rather than resolving to whatever replaces it. */
moshpitRouter.delete("/api/moshpit/links/:code", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await deleteLink({ code: req.params.code, userId: req.user.id });
  if (!result.ok) return bad(res, result.error || "could not delete that", result.missing ? 404 : 403);
  res.json({ code: result.code, deleted: true });
});

/**
 * Follow one: `GET /f/<code>`.
 *
 * 302 rather than 301. A permanent redirect is cached by the browser forever —
 * past the point where the link is deleted, repointed, or the account it
 * belonged to is gone — and a shortener whose links cannot be revoked from the
 * only machine that matters is not one anybody should print on a sticker.
 *
 * The hit count is bumped without being awaited. A visitor should not wait a
 * round trip on a number nobody reads in real time, and a counter that fails is
 * a counter that is wrong rather than a redirect that is broken.
 */
moshpitRouter.get("/f/:code", async (req, res) => {
  const link = await getLink(req.params.code);
  if (!link) {
    return res.status(404).type("html").send(page({ title: "no such link", body: `
      <h1>No such short link</h1>
      <p class="faint">Nothing is published at <code>/f/${esc(String(req.params.code || ""))}</code>.
      It may have been taken down.</p>
      <p><a href="${config.pitOrigin}/pit">the pit &rarr;</a></p>` }));
  }

  bumpLink(link.code).catch(() => {});
  // Nothing to index here — a redirect that search engines follow would put the
  // destination in the index under this URL, which is the one thing a short
  // link is not for.
  res.set("cache-control", "no-store");
  res.set("x-robots-tag", "noindex");
  res.redirect(302, link.url);
});

/* ---- the DNS records a name publishes ---- */

/**
 * GET /api/moshpit/records?name=scrambled.eggs — public.
 *
 * Public because DNS is: a record is published so that strangers can act on it,
 * and a zone nobody may read is a zone nobody may use. This is the endpoint a
 * resolver calls, so it answers the resolved name (aliases followed) rather
 * than the one that was typed.
 *
 * 404 with an empty list when the name publishes nothing, so a client can tell
 * "no records" from "not a name this registry answers for" — the first is a
 * name waiting to be pointed, the second is somebody else's namespace.
 */
moshpitRouter.get("/api/moshpit/records", async (req, res) => {
  const found = await recordsForName(req.query.name);
  if (!found) return res.status(404).json({ error: "not a Moshpit name", records: [] });

  const body = {
    name: found.name,
    resolved: found.resolved,
    name_registered: found.name_registered,
    target: found.target,
    // A name pointed at a c0mpute site usually publishes no records at all, and
    // an empty list read alone says "parked" when the name is in fact served.
    // `c0mpute` is the site id (null for every other name); `edge` is the host
    // that serves it, null while no edge is configured and the site is only
    // stored.
    c0mpute: found.c0mpute,
    edge: found.c0mpute ? c0mputeEdgeHost() : null,
    records: found.records.map((r) => ({
      type: r.type, value: r.value, ttl: r.ttl, ...(r.priority === null ? {} : { priority: r.priority }),
    })),
    // The zone-file form, because the point of these being real records is that
    // they can be read, diffed and pasted by things that already speak DNS.
    zone: found.records.map((r) => zoneLine(found.resolved, r)),
  };
  return found.records.length ? res.json(body) : res.status(404).json(body);
});

/** GET /api/moshpit/tlds/:tld/records?label=blue — public, unresolved and exact. */
moshpitRouter.get("/api/moshpit/tlds/:tld/records", async (req, res) => {
  const tld = normalizeTld(req.params.tld);
  const label = normalizeLabel(req.query.label);
  if (!tld) return bad(res, "not a valid TLD");
  if (!label) return bad(res, "which name? pass ?label=");
  res.json({ tld, label, records: await listRecords(tld, label) });
});

/**
 * POST /api/moshpit/tlds/:tld/records { label, type, value, ttl?, priority? }
 *
 * 409 for a conflict with what the name already publishes, because that is what
 * it is: the request was well-formed and the state refused it. A 400 would tell
 * a script to fix its input, and there is nothing wrong with the input.
 */
moshpitRouter.post("/api/moshpit/tlds/:tld/records", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await addRecord({
    tld: req.params.tld, label: req.body?.label, userId: req.user.id,
    type: req.body?.type, value: req.body?.value, ttl: req.body?.ttl, priority: req.body?.priority,
  });
  if (!result.ok) {
    const conflict = /CNAME/.test(result.error || "");
    return bad(res, result.error || "could not publish that record", conflict ? 409 : 400);
  }
  res.status(201).json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label), record: result.record });
});

/** DELETE /api/moshpit/tlds/:tld/records { label, type, value } */
moshpitRouter.delete("/api/moshpit/tlds/:tld/records", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await removeRecord({
    tld: req.params.tld, label: req.body?.label, userId: req.user.id,
    type: req.body?.type, value: req.body?.value,
  });
  if (!result.ok) return bad(res, result.error || "could not withdraw that record", 404);
  res.json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label), removed: true });
});

/* ---- the clearnet twin ---- */

/**
 * GET /api/moshpit/twin?name=scrambled.eggs — public.
 *
 * Where to send somebody who is not on the pit. Public for the same reason the
 * records are: the answer exists so that strangers can act on it, and a twin
 * only a signed-in caller can read is a twin that does not do its job.
 *
 * Answers the resolved name, aliases followed, because that is the name a
 * visitor actually reaches. The challenge token is not in here even for a
 * pending claim — publishing it would say nothing an attacker can use, since
 * only the domain's holder can act on it, but it would advertise which domain
 * somebody is midway through claiming, and that is not this endpoint's business.
 *
 * `available` is offered when there is no twin: the candidates are computable
 * without asking, but knowing which of them somebody else has already proven is
 * not, and that is the half worth a round trip.
 */
moshpitRouter.get("/api/moshpit/twin", async (req, res) => {
  const resolution = await resolveMoshpitName(req.query.name);
  if (!resolution || !resolution.registered) {
    return res.status(404).json({ error: "not a Moshpit name", twin: null });
  }

  const twin = await twinForName(resolution.resolved);
  return res.json({
    name: resolution.name,
    resolved: resolution.resolved,
    name_registered: resolution.name_registered,
    twin: twin?.domain ?? null,
    verified_at: twin?.verified_at ?? null,
    expires_at: twin?.expires_at ?? null,
    // Where the reverse pointer lives, so a client can read the link from the
    // domain's side rather than taking our word for it.
    proof: twin ? { host: twinProofName(twin.domain), type: "TXT" } : null,
    ...(twin ? {} : { available: await availableTwins(resolution.resolved), price_usd: TWIN_PRICE_USD }),
  });
});

/** GET /api/moshpit/tlds/:tld/twin?label=blue — public, unresolved and exact. */
moshpitRouter.get("/api/moshpit/tlds/:tld/twin", async (req, res) => {
  const tld = normalizeTld(req.params.tld);
  const label = normalizeLabel(req.query.label);
  if (!tld) return bad(res, "not a valid TLD");
  if (!label) return bad(res, "which name? pass ?label=");
  const twin = await getTwin(tld, label);
  if (!twin) return res.status(404).json({ tld, label, twin: null, available: await availableTwins(`${label}.${tld}`) });
  // Status and expiry, but never the token: this is the public view of a claim
  // that may still be pending.
  res.json({
    tld, label, twin: twin.domain, status: twin.status,
    verified_at: twin.verified_at, expires_at: twin.expires_at,
  });
});

/**
 * POST /api/moshpit/tlds/:tld/twin { label, domain, expires_at?, replace? }
 *
 * Issues the challenge. 409 rather than 400 when the domain is spoken for or a
 * live twin would be replaced: the request was well-formed and the state
 * refused it, and telling a script to fix input that was never wrong sends it
 * round a loop it cannot exit.
 */
moshpitRouter.post("/api/moshpit/tlds/:tld/twin", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await claimTwin({
    tld: req.params.tld, label: req.body?.label, userId: req.user.id,
    domain: req.body?.domain, expiresAt: req.body?.expires_at ?? null,
    replace: Boolean(req.body?.replace),
  });
  if (!result.ok) {
    const conflict = result.taken || result.replaceable;
    return res.status(conflict ? 409 : 400).json({
      error: result.error || "could not claim that domain",
      ...(result.replaceable ? { replaceable: true, current: result.current } : {}),
    });
  }
  res.status(201).json({
    tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label),
    domain: result.domain, status: "pending", proof: result.proof,
  });
});

/**
 * POST /api/moshpit/tlds/:tld/twin/verify { label }
 *
 * 202 rather than 200 on a retryable miss. The claim is accepted and unfinished
 * — a TXT record that has not propagated is the ordinary case, not an error the
 * caller can do anything about except wait — and a 4xx here would have every
 * client treat "try again in a minute" as "you got it wrong".
 */
moshpitRouter.post("/api/moshpit/tlds/:tld/twin/verify", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await verifyTwin({ tld: req.params.tld, label: req.body?.label, userId: req.user.id });
  if (!result.ok) {
    if (result.retryable) return res.status(202).json({ verified: false, error: result.error, proof: result.proof });
    return bad(res, result.error || "could not verify that domain", result.taken ? 409 : 400);
  }
  res.json({ verified: true, name: result.name, domain: result.domain, verified_at: result.verified_at, expires_at: result.expires_at });
});

/** PUT /api/moshpit/tlds/:tld/twin/expiry { label, expires_at } — null serves it indefinitely. */
moshpitRouter.put("/api/moshpit/tlds/:tld/twin/expiry", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await setTwinExpiry({
    tld: req.params.tld, label: req.body?.label, userId: req.user.id,
    expiresAt: req.body?.expires_at ?? null,
  });
  if (!result.ok) return bad(res, result.error || "could not set that expiry");
  res.json({ expires_at: result.expires_at });
});

/** DELETE /api/moshpit/tlds/:tld/twin { label } */
moshpitRouter.delete("/api/moshpit/tlds/:tld/twin", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await removeTwin({ tld: req.params.tld, label: req.body?.label, userId: req.user.id });
  if (!result.ok) return bad(res, result.error || "could not remove that twin", 404);
  res.json({ removed: true });
});

/* ---- serving a name over the clearnet ---- */

/**
 * The canonical clearnet URL for a name. One name, one indexable address.
 *
 * config.pitOrigin, not config.origin: the pit answers on both hosts with
 * byte-identical pages, so canonicalising at the app host would name the wrong
 * one as the original and leave the two competing as duplicates of each other.
 */
const nameUrl = (name) => `${config.pitOrigin}/n/${encodeURIComponent(name)}`;

/**
 * Head tags for a name's page.
 *
 * These pages are the network's public surface — a name nobody holds is a page
 * somebody should be able to *find*, which is the whole pitch. So they get a
 * canonical URL and a description rather than being left to whatever a crawler
 * infers from a directory listing.
 *
 * An aliased name canonicalises to what it resolves to: `.agentic` pointing at
 * `.agent` means one page, reachable by two names, and saying so keeps the two
 * from competing as duplicates.
 */
/**
 * What a live name is pointed at, for a directory row.
 *
 * A target is an address and reads as one. A feed is a URL nobody wants a
 * column of, and its host is the part that identifies it — "substack.com" says
 * where the writing lives, which is what a reader scanning the list is after.
 */
function livePointer(name, published = 0) {
  if (name.target) return esc(name.target);
  if (name.feed_url) {
    try { return `feed · ${esc(new URL(name.feed_url).host)}`; } catch { return "feed"; }
  }
  return `${published} item${published === 1 ? "" : "s"} published here`;
}

function nameHead(resolution) {
  const canonical = nameUrl(resolution.resolved || resolution.name);
  const description = resolution.name_registered
    ? `${resolution.name} is registered on the Moshpit network.`
    : `${resolution.name} is unclaimed on the Moshpit network — take it in the pit.`;
  return `<link rel="canonical" href="${esc(canonical)}">
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(resolution.name)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:description" content="${esc(description)}">`;
}

/**
 * Crawlers get an explicit invitation rather than an inferred one.
 *
 * `/n/` is the point of the network being on the clearnet at all, so it is
 * named as allowed. The proxied half of a name (`/n/<name>/<path>`) is somebody
 * else's site reached through us and is not ours to get indexed under this
 * host, so only the name's own page is offered.
 */
moshpitRouter.get("/robots.txt", (req, res) => {
  // The app host points at its own sitemap; the pit (and anything else) at the pit's.
  res.type("text/plain").send(robotsTxt(isAppHost(req.get("host"), config) ? config.origin : config.pitOrigin));
});

/**
 * Every name and ending in the pit, as one file.
 *
 * Generated rather than stored: the namespace changes whenever somebody claims
 * something, and a sitemap that lags the registry is worse than none — it
 * advertises URLs that did not exist yet and omits the ones that do.
 */
moshpitRouter.get("/sitemap.xml", async (req, res) => {
  // app.moshcode.sh lists its own signed-out pages; the names belong to the pit.
  if (isAppHost(req.get("host"), config)) return res.type("application/xml").send(appSitemapXml(config.origin));
  const [names, tlds] = await Promise.all([listAllNames(), listTlds({ limit: 5000 })]);

  // Endings are listed now that `/n/<ending>` is a page rather than a 400 — an
  // ending with names under it is exactly the sort of thing worth finding.
  const urls = [
    `${config.pitOrigin}/pit`,
    ...tlds.map((t) => nameUrl(t.tld)),
    ...names.map((n) => nameUrl(`${n.label}.${n.tld}`)),
  ];

  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join("\n")}
</urlset>
`);
});

/**
 * GET /n/:name — what a Moshpit name actually shows.
 *
 * The destination every resolver and the TronBrowser extension already points
 * at. Two outcomes: a name with a target is fetched and returned, and a name
 * without one gets a directory instead of a dead end — what else lives under
 * this ending, and which other endings are worth a look. A parked name is the
 * commonest thing anyone will land on, so it is the page that has to earn its
 * keep.
 */
moshpitRouter.get("/n/:name", async (req, res) => {
  const resolution = await resolveMoshpitName(req.params.name);
  if (!resolution) {
    // `/n/torklink` and `/n/.torklink` are an ending, not a name — and an
    // ending somebody holds is a real thing with names under it. It answered
    // "not a Moshpit name", which is true of the string and useless about the
    // registry. A leading dot is how people write endings, so accept it.
    const ending = normalizeTld(String(req.params.name || "").replace(/^\.+/, ""));
    const owner = ending ? await getTldWithPrice(ending) : null;
    if (owner) {
      const [names, aliasesTo, sameOwner, popular, contact] = await Promise.all([
        listNames(ending),
        listAliasesTo(ending),
        listTldsForUser(owner.user_id, { limit: 50 }),
        popularLabels(),
        // The operator of an ending is exactly who a would-be buyer of a name
        // under it has to reach, and until now there was no way to.
        publicContactFor(ending),
      ]);
      const publishing = await countContentForNames(names);
      // What could go under it next — the third question, after what is under
      // it and what is near it.
      const suggestions = suggestedLabels({
        tld: ending,
        taken: names.map((n) => n.label),
        popular,
      });
      return res.status(200).send(page({
        title: `.${ending}`,
        head: endingHead(ending, owner),
        body: endingDirectory({ tld: ending, owner, names, aliasesTo, sameOwner, suggestions, contact, publishing, user: req.user, req }),
      }));
    }
    // Still 400 for an ending nobody holds: otherwise every typo under /n/
    // becomes a page, and the pit already answers "claim it" for a whole name.
    return res.status(400).send(page({ title: "moshpit", body: notAName(req.params.name) }));
  }

  const parsed = parseMoshpitName(resolution.resolved);
  const tld = parsed?.tld;

  // A name serves its origin if it has one, its feed if it does not, and the
  // directory if it has neither.
  if (resolution.target) {
    const check = await checkTarget(resolution.target);
    if (!check.ok) {
      // Named plainly rather than shown as a generic failure: the owner is the
      // only one who can fix it, and "target is link-local" tells them how.
      return res.status(502).send(page({
        title: resolution.name,
        body: unreachable(resolution, check.error),
      }));
    }
    return proxyToOrigin(req, res, resolution, check);
  }

  // Published here: the name's own site, which outranks a feed because it is
  // the thing its owner typed into this registry rather than a mirror of
  // somewhere else. Only when something is actually published — an empty site
  // is not a site, and a name with a feed and an empty draft should still show
  // the feed.
  if (parsed && req.query.view !== "directory" && req.query.view !== "feed") {
    const items = await listContent(parsed.tld, parsed.label);
    if (items.some((item) => item.published_at)) {
      return res.status(200).send(page({
        title: resolution.name,
        head: siteHead(resolution, items),
        body: sitePage({ name: resolution.name, items, feedUrl: resolution.feed }),
      }));
    }
  }

  // No server, but something to publish. A feed is the second thing a name can
  // be, and it is deliberately only consulted once the target has had its turn:
  // an owner who stood a server up did not do it so that we could show a feed
  // instead. `?view=directory` is the way back out to the rest of the ending,
  // and it is only honoured here — a pointed name's query string belongs to its
  // origin, so the gateway above never inspects one.
  if (resolution.feed && req.query.view !== "directory") {
    return serveFeed(res, resolution);
  }

  // Neither: the directory.
  const [names, tlds, contact] = await Promise.all([
    tld ? listNames(tld) : Promise.resolve([]),
    listTlds({ limit: 200 }),
    // Only on the directory. A name that serves a site, a feed or an origin is
    // showing its holder's own page, and the registry has no business printing
    // an address into it -- /api/moshpit/contact is the answer there.
    tld && parsed ? publicContactFor(tld, parsed.label) : Promise.resolve(null),
  ]);
  const owner = tld ? await getTldWithPrice(tld) : null;
  const publishing = await countContentForNames(names);

  // Quoted rather than assumed: quoteName is the same call the checkout makes,
  // so an offer shown here is one the next click can actually honour — no
  // button for a name that is reserved, already sold, or on an ending whose
  // owner never set a price.
  const quote = !resolution.name_registered && req.user && tld
    ? await quoteName({ tld, label: parsed.label, buyerId: req.user.id })
    : null;

  // 200, not 404, even when nobody holds the name. The URL does have a
  // resource — this directory is the parking page every resolver and the
  // browser extension send unpointed names to, and it is the answer, not the
  // absence of one. A 404 makes a working page read as broken to the browser,
  // to a link checker, and to anything that treats the status before the body.
  res.status(200).send(page({
    title: resolution.name,
    head: nameHead(resolution),
    body: directory({ resolution, tld, owner, names, tlds, quote, contact, publishing, user: req.user, req }),
  }));
});

/**
 * Head tags for a name served from what it publishes here.
 *
 * The site's own words, for the same reason the feed page uses the feed's: a
 * link preview that says "blue.eggs is registered on the Moshpit network" is a
 * fact about the registry and tells a reader nothing about the page.
 */
function siteHead(resolution, items, item = null) {
  const canonical = item
    ? `${nameUrl(resolution.resolved || resolution.name)}/${encodeURIComponent(item.slug)}`
    : nameUrl(resolution.resolved || resolution.name);
  const home = items.find((entry) => entry.slug === "home" && entry.published_at);
  const title = item?.title || home?.title || resolution.name;
  const description = (item?.body || home?.body || `${resolution.name} on the Moshpit network.`)
    .replace(/\s+/g, " ").slice(0, 300);
  const image = item?.url && item.kind === "image" ? item.url : item?.media?.[0]?.url;

  return `<link rel="canonical" href="${esc(canonical)}">
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="${item && item.kind !== "page" && item.kind !== "section" ? "article" : "website"}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:description" content="${esc(description)}">
${image ? `<meta property="og:image" content="${esc(image)}">` : ""}
${resolution.feed ? `<link rel="alternate" type="application/rss+xml" title="${esc(title)}" href="${esc(resolution.feed)}">` : ""}
<style>${SITE_CSS}</style>`;
}

/**
 * One slug on a name's site: a section, a page or a post's permalink.
 *
 * Only for names that publish here. A name with a target has this path
 * forwarded nowhere and answers as it did before — the gateway does not serve
 * sub-paths, and quietly starting to do so from a content route is not the
 * place to change that.
 */
moshpitRouter.get("/n/:name/:slug", async (req, res, next) => {
  const resolution = await resolveMoshpitName(req.params.name);
  if (!resolution?.name_registered || resolution.target) return next();

  const parsed = parseMoshpitName(resolution.resolved);
  if (!parsed) return next();

  const items = await listContent(parsed.tld, parsed.label);
  const item = items.find((entry) => entry.slug === normalizeSlug(req.params.slug) && entry.published_at);
  if (!item) return next();

  return res.status(200).send(page({
    title: `${item.title || item.slug} — ${resolution.name}`,
    head: siteHead(resolution, items, item),
    body: sitePart({ name: resolution.name, items, item, feedUrl: resolution.feed }),
  }));
});

/**
 * Head tags for a name being served from its feed.
 *
 * The feed's own title and description rather than the registry's boilerplate:
 * this page is a site, and "blue.eggs is registered on the Moshpit network" is
 * a fact about the registry that tells a reader — or a crawler, or a link
 * preview — nothing about what they are looking at.
 */
function feedHead(resolution, feed) {
  const canonical = nameUrl(resolution.resolved || resolution.name);
  const description = feed.description || `${resolution.name} — ${feed.title}`;
  return `<link rel="canonical" href="${esc(canonical)}">
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(feed.title || resolution.name)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:description" content="${esc(description)}">
${feed.image ? `<meta property="og:image" content="${esc(feed.image)}">` : ""}
<link rel="alternate" type="application/rss+xml" title="${esc(feed.title || resolution.name)}" href="${esc(resolution.feed)}">
<style>${FEED_CSS}</style>`;
}

/**
 * Draw a name from the feed it publishes.
 *
 * A feed that will not load is still a 200. The name is claimed and pointed at
 * something, so what the visitor has found is a site with its contents
 * temporarily missing — not a missing name, which is what a 4xx or 5xx would
 * tell a browser, a link checker and a crawler that reads the status before the
 * body. The same reasoning the parked directory page is a 200 for.
 */
async function serveFeed(res, resolution) {
  const result = await loadFeed(resolution.feed);

  if (!result.ok) {
    return res.status(200).send(page({
      title: resolution.name,
      head: `<link rel="canonical" href="${esc(nameUrl(resolution.resolved || resolution.name))}">
<meta name="robots" content="noindex">
<style>${FEED_CSS}</style>`,
      body: feedUnavailable({ name: resolution.name, feedUrl: resolution.feed, error: result.error }),
    }));
  }

  return res.status(200).send(page({
    title: `${result.feed.title || resolution.name} — ${resolution.name}`,
    head: feedHead(resolution, result.feed),
    body: feedPage({
      name: resolution.name,
      feed: result.feed,
      feedUrl: resolution.feed,
      kind: resolution.feed_kind,
      stale: Boolean(result.stale),
    }),
  }));
}

/** Fetch the origin and hand the result back, bounded in time and size. */
async function proxyToOrigin(req, res, resolution, check) {
  const name = resolution.resolved;
  const headers = forwardableHeaders(req.headers, name);
  const path = req.originalUrl.replace(/^\/n\/[^/?]+/, "") || "/";

  try {
    let upstream = await fetchOrigin({
      host: check.host,
      port: check.port,
      path,
      headers,
      timeoutMs: ORIGIN_TIMEOUT_MS,
      maxBytes: MAX_BODY_BYTES,
    });

    // An origin that upgrades to HTTPS is the normal shape for a Moshpit name.
    // Handing that redirect to the browser is useless — it cannot resolve the
    // name, and no CA will have issued for the ending — so follow it here,
    // authenticating the origin against the pin its owner published.
    const upgrade = upstream.status >= 300 && upstream.status < 400
      ? tlsRedirect(upstream.headers.location, { name, host: check.host })
      : null;

    if (upgrade) {
      const parsed = parseMoshpitName(name);
      const pins = parsed
        ? (await listPins(parsed.tld, parsed.label, "tls")).map((row) => row.pin)
        : [];
      try {
        upstream = await fetchOriginTls({
          host: check.host,
          port: upgrade.port,
          servername: name,
          path: upgrade.path,
          headers,
          pins,
          timeoutMs: ORIGIN_TIMEOUT_MS,
          maxBytes: MAX_BODY_BYTES,
        });
      } catch (error) {
        // Distinguished from a generic failure because each has exactly one
        // fix and it belongs to a different person: the owner publishes a pin,
        // or somebody works out why the key changed.
        const why = error.name === "NoPinError"
          ? "this name redirects to HTTPS, but its owner has not published a key pin — "
            + "without one there is no way to tell the real origin from an impostor"
          : error.name === "PinError"
            ? `the origin's key does not match the pin published for this name — ${error.message}`
            : "the origin could not be reached over HTTPS";
        return res.status(502).send(page({ title: resolution.name, body: unreachable(resolution, why) }));
      }
    }

    // Only what a page needs. Passing the origin's Set-Cookie through would let
    // a name's owner set cookies on app.moshcode.sh, which is where accounts
    // live — that is a session-fixation hole, not a feature.
    const type = upstream.headers["content-type"];
    if (type) res.set("content-type", type);
    res.set("x-moshpit-name", resolution.resolved);
    res.set("content-security-policy", "sandbox allow-scripts allow-forms allow-popups");

    if (upstream.truncated) {
      return res.status(502).send(page({ title: resolution.name, body: unreachable(resolution, "response too large") }));
    }
    return res.status(upstream.status).send(upstream.body);
  } catch (error) {
    const why = error.name === "AbortError" ? "the origin did not answer in time" : "the origin could not be reached";
    return res.status(504).send(page({ title: resolution.name, body: unreachable(resolution, why) }));
  }
}

/** Head tags for an ending's page — the same treatment a name's page gets. */
function endingHead(tld, owner) {
  const canonical = `${config.pitOrigin}/n/${encodeURIComponent(tld)}`;
  const description = owner?.price_usd != null
    ? `Names under .${tld} on the Moshpit network cost $${owner.price_usd}.`
    : `.${tld} is claimed on the Moshpit network.`;
  return `<link rel="canonical" href="${esc(canonical)}">
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content=".${esc(tld)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:description" content="${esc(description)}">`;
}

/**
 * The page for an ending somebody holds.
 *
 * Deliberately not the name directory with a blank label: what a visitor can do
 * here is different. There is no specific name to buy, so the offer is the
 * ending's price and a box to pick a name under it — and the listing is the
 * whole ending rather than "what else lives near the name you asked for".
 */
function endingDirectory({ tld, owner, names, aliasesTo = [], sameOwner = [], suggestions = [], contact = null, publishing = new Map(), user, req }) {
  // A name with a feed, or with something published here, is as live as one
  // with a server: it draws a page when you visit it, which is the only thing
  // this list sorts on.
  const drawn = (n) => Boolean(n.target || n.feed_url || publishing.get(`${n.label}.${n.tld}`));
  const live = names.filter(drawn);
  const claimed = names.filter((n) => !drawn(n));
  const nameLink = (n) =>
    `<a class="mono acid" href="/n/${esc(n.label)}.${esc(tld)}">${esc(n.label)}.${esc(tld)}</a>`;
  // An ending links to its own page — there is no label to carry across here,
  // which is what makes this different from the name directory's version.
  const endingLink = (t) => `<a class="mono" href="/n/${esc(t.tld)}">.${esc(t.tld)}</a>`;
  const mine = Boolean(user && owner.user_id === user.id);

  // Aliases are an explicit statement that two endings belong together, so they
  // are named as pointers rather than folded into "related". Shared ownership
  // is the next best signal and fills the rest.
  const pointedHereBy = aliasesTo.filter((t) => t.tld !== tld);
  const alreadyShown = new Set([tld, owner.alias_of, ...pointedHereBy.map((t) => t.tld)]);
  const related = sameOwner.filter((t) => !alreadyShown.has(t.tld)).slice(0, 24);

  // Facts already public through /api/moshpit/tlds, gathered where somebody
  // deciding whether to buy under this ending will actually see them. Owner
  // email is deliberately not among them: the API exposing it is not a reason
  // to put it on a page built to be crawled.
  const claimedOn = Number(owner.created_at)
    ? new Date(Number(owner.created_at)).toISOString().slice(0, 10)
    : null;
  const facts = [
    `${names.length} name${names.length === 1 ? "" : "s"}`,
    `${live.length} pointed somewhere`,
    owner.price_usd != null ? `$${owner.price_usd} a name` : "not for sale",
    owner.alias_of ? `points at .${owner.alias_of}` : null,
    // The verb agrees too: "1 ending points here", "2 endings point here".
    pointedHereBy.length
      ? `${pointedHereBy.length} ending${pointedHereBy.length === 1 ? " points" : "s point"} here`
      : null,
    claimedOn ? `claimed ${claimedOn}` : null,
  ].filter(Boolean);

  // A suggestion goes to the claim box with the name already filled in, which
  // is the same path the "See if it is free" form takes — so the offer and the
  // shortcut cannot disagree about what happens next.
  const suggestionLink = (label) =>
    `<a class="mono" href="/pit?name=${encodeURIComponent(`${label}.${tld}`)}">${esc(label)}.${esc(tld)}</a>`;

  return `
<section class="pit-panel">
  <h1 class="acid">.${esc(tld)}</h1>
  <p class="dim">
    ${mine ? "You hold this ending." : "Somebody holds this ending."}
    ${owner.price_usd != null
      ? `Names under it cost <span class="mono acid">$${esc(String(owner.price_usd))}</span>.`
      : "Names under it are not for sale right now."}
  </p>
  <p class="mono faint" style="font-size:.72rem">${facts.map(esc).join(" &middot; ")}</p>

  ${owner.alias_of
    ? `<p class="mono faint" style="font-size:.72rem">.${esc(tld)} &rarr; <a class="mono acid" href="/n/${esc(owner.alias_of)}">.${esc(owner.alias_of)}</a> &mdash; names here resolve under that ending.</p>`
    : ""}
  ${pointedHereBy.length ? `
  <p class="mono faint" style="font-size:.72rem">Pointed here by ${pointedHereBy.map((t) => `${endingLink(t)} &rarr; .${esc(tld)}`).join(" &middot; ")}</p>` : ""}

  ${owner.price_usd != null && !mine ? `
  <form method="get" action="/pit" class="pit-form" style="margin-top:18px">
    <label class="pit-field"><input name="name" placeholder="yourname.${esc(tld)}"
      aria-label="the name you want under this ending" autocomplete="off" spellcheck="false" required></label>
    <button class="btn acid" type="submit">See if it is free</button>
  </form>` : ""}

  ${adLine(user)}

  ${live.length ? `
  <h2 class="acid" style="font-size:.9rem;margin-top:26px">Sites on .${esc(tld)}</h2>
  <ul class="pit-dir">${live.map((n) => `<li>${nameLink(n)} <span class="faint mono">&rarr; ${livePointer(n, publishing.get(`${n.label}.${n.tld}`))}</span></li>`).join("")}</ul>` : ""}

  ${claimed.length ? `
  <h2 class="acid" style="font-size:.9rem;margin-top:26px">Claimed, not pointed anywhere</h2>
  <ul class="pit-dir">${claimed.map((n) => `<li>${nameLink(n)}</li>`).join("")}</ul>` : ""}

  ${names.length ? "" : `<p class="mono faint" style="font-size:.72rem;margin-top:26px">Nothing lives under .${esc(tld)} yet.</p>`}

  ${suggestions.length ? `
  <h2 class="acid" style="font-size:.9rem;margin-top:26px">${mine ? `Yours to mint` : `Still free under .${esc(tld)}`}</h2>
  <p class="mono faint" style="font-size:.72rem">${mine
    ? "You hold this ending, so these cost nothing."
    : "Nobody has taken these yet."}</p>
  <p class="pit-dir-row">${suggestions.map(suggestionLink).join(" &middot; ")}</p>` : ""}

  ${related.length ? `
  <h2 class="acid" style="font-size:.9rem;margin-top:22px">Related endings</h2>
  <p class="pit-dir-row">${related.map(endingLink).join(" &middot; ")}</p>` : ""}

  ${offerBox({ tld, label: "", holderId: owner.user_id, user, req })}

  ${contactCard(contact)}

  <p style="margin-top:26px"><a class="btn" href="/pit">the pit &rarr;</a></p>
</section>`;
}

const notAName = (typed) => `
<section class="pit-panel">
  <h1 class="acid">not a Moshpit name</h1>
  <p class="dim"><span class="mono">${esc(typed)}</span> is not one label and one ending.</p>
  <p><a class="btn acid" href="/pit">the pit →</a></p>
</section>`;

const unreachable = (resolution, why) => `
<section class="pit-panel">
  <h1 class="acid">${esc(resolution.name)}</h1>
  <p class="dim">This name points somewhere that could not be served: ${esc(why)}.</p>
  <p class="mono faint" style="font-size:.72rem">Its owner can repoint it from the pit.</p>
  <p><a class="btn" href="/pit">the pit →</a></p>
</section>`;

/**
 * The page a parked name shows.
 *
 * Everything here is a link to something else in the namespace, because the
 * person reading it typed a name that has nothing behind it and the useful
 * answer is what does. Live sites first — they are the only entries that go
 * anywhere real — then the rest of the ending, then other endings.
 */
function directory({ resolution, tld, owner, names, tlds, quote, contact = null, publishing = new Map(), user, req }) {
  // As in endingDirectory: a feed, or a post published here, makes a name a
  // site, so it belongs in the list of entries that go somewhere real.
  const drawn = (n) => Boolean(n.target || n.feed_url || publishing.get(`${n.label}.${n.tld}`));
  const live = names.filter(drawn);
  const claimed = names.filter((n) => !drawn(n));

  // "Related" without a taxonomy: an alias is an explicit statement by an
  // operator that two endings belong together, and shared ownership is the
  // next best signal. Everything else is just the rest of the namespace.
  const related = tlds.filter((t) =>
    t.tld !== tld && (t.alias_of === tld || (owner && t.user_id === owner.user_id)));
  const others = tlds.filter((t) => t.tld !== tld && !related.includes(t)).slice(0, 24);

  const nameLink = (n) =>
    `<a class="mono acid" href="/n/${esc(n.label)}.${esc(tld)}">${esc(n.label)}.${esc(tld)}</a>`;
  // An ending in this list goes to the name you are already reading, under that
  // ending — from scrambled.eggs, `.yolks` is /n/scrambled.yolks. The label is
  // the question the visitor asked; the ending is the only part being offered
  // as an alternative, so carrying the label across is what "related" is for.
  //
  // These used to point at /pit?tab=theirs&q=, which answers a different
  // question: it leaves the name behind and drops you in the operator's
  // listing. That is a detour on the one page whose whole job is to say where
  // else this name could live.
  //
  // Every ending here goes to /n/, without exception. A name whose halves are
  // both numeric is refused by parseMoshpitName as an IPv4 literal, so
  // /n/420.187 answers 400 — that is accepted deliberately. The namespace is
  // the destination, and one ending quietly leaving it for a search page is a
  // worse inconsistency than a link that says plainly it is not a name.
  const label = parseMoshpitName(resolution.resolved)?.label ?? null;
  const tldLink = (t) =>
    `<a class="mono" href="/n/${esc(label)}.${esc(t.tld)}">.${esc(t.tld)}</a>`;

  return `
<section class="pit-panel">
  <h1 class="acid">${esc(resolution.name)}</h1>
  <p class="dim">
    ${resolution.name_registered
      ? "This name is claimed but does not point anywhere yet."
      : "Nobody holds this name."}
  </p>
  ${resolution.name_registered ? "" : buyBox({ resolution, tld, owner, quote, user, req })}

  ${adLine(user)}

  ${live.length ? `
  <h2 class="acid" style="font-size:.9rem;margin-top:26px">Sites on .${esc(tld)}</h2>
  <ul class="pit-dir">${live.map((n) => `<li>${nameLink(n)} <span class="faint mono">→ ${livePointer(n, publishing.get(`${n.label}.${n.tld}`))}</span></li>`).join("")}</ul>`
    : `<p class="mono faint" style="font-size:.72rem;margin-top:26px">No site under .${esc(tld)} points anywhere yet.</p>`}

  ${claimed.length ? `
  <h2 class="acid" style="font-size:.9rem;margin-top:22px">Also claimed on .${esc(tld)}</h2>
  <ul class="pit-dir">${claimed.slice(0, 40).map((n) => `<li>${nameLink(n)}</li>`).join("")}</ul>` : ""}

  ${related.length ? `
  <h2 class="acid" style="font-size:.9rem;margin-top:22px">Related endings</h2>
  <p class="pit-dir-row">${related.map(tldLink).join(" · ")}</p>` : ""}

  ${others.length ? `
  <h2 class="acid" style="font-size:.9rem;margin-top:22px">More endings</h2>
  <p class="pit-dir-row">${others.map(tldLink).join(" · ")}</p>` : ""}

  ${offerBox({
    tld,
    label,
    // Whoever would be selling. A name somebody holds is theirs to sell; one
    // nobody has minted is the ending operator's to mint and sell, which is the
    // case the old page turned away with "not for sale".
    holderId: resolution.name_registered
      ? names.find((n) => n.label === label)?.user_id ?? null
      : owner?.user_id ?? null,
    leasedUntil: resolution.leased_until ?? null,
    user,
    req,
  })}

  ${contactCard(contact)}

  <p style="margin-top:26px"><a class="btn acid" href="/pit">the pit →</a></p>
</section>`;
}

/**
 * How to reach whoever holds this, when they have said they want to be reached.
 *
 * Nothing at all when they have not, which is the default and will stay the
 * common case. An empty slot is better than the alternative this replaces: the
 * registry used to answer "who holds .eggs" with a real email address whether
 * or not its holder had ever been asked.
 *
 * The guard line says the address forwards. That is not decoration -- someone
 * writing to `k7m2xqbn3f@moshcode.sh` should know they are writing to a person
 * and not to a support desk at moshcode, and the holder should be able to see
 * from the public page that their own address is not on it.
 */
function contactCard(contact) {
  if (!contact) return "";
  const address = esc(contact.address);
  return `
  <h2 class="acid" style="font-size:.9rem;margin-top:22px">Contact</h2>
  <p class="mono" style="font-size:.78rem">
    <a class="acid" href="mailto:${address}">${address}</a>
    ${contact.kind === "guard"
      ? `<span class="faint"> &mdash; forwards to the holder, whose own address stays private.</span>`
      : `<span class="faint"> &mdash; published by the holder.</span>`}
  </p>`;
}

/**
 * The offer on an unclaimed name.
 *
 * Every branch here is a different reason someone cannot just buy it, and each
 * says which — "not for sale" and "sign in first" and "you own this ending" are
 * three different problems and a single greyed-out button would tell you none
 * of them.
 *
 * The price comes from a real quote, so the button is only shown when the
 * checkout behind it would succeed.
 */
function buyBox({ resolution, tld, owner, quote, user, req }) {
  const name = esc(resolution.name);

  if (!user) {
    return `<p class="pit-buy"><a class="btn acid" href="/">Sign in to claim ${name} →</a></p>`;
  }
  if (owner && owner.user_id === user.id) {
    // Your own ending: minting is free, so offering to sell it to you would be
    // charging for something you already have.
    return `<p class="pit-buy">
      <span class="dim">.${esc(tld)} is yours — mint this name for nothing.</span>
      <a class="btn acid" href="/pit?tab=yours">the pit →</a></p>`;
  }
  if (!owner) {
    return `<p class="pit-buy">
      <span class="dim">Nobody holds .${esc(tld)} either.</span>
      <a class="btn acid" href="/pit">Claim the whole ending →</a></p>`;
  }
  if (!quote?.ok) {
    const why = quote?.taken ? esc(quote.error) : `.${esc(tld)} is not for sale`;
    return `<p class="pit-buy"><span class="dim">${why}.</span></p>`;
  }

  return `
<form method="post" action="/pit/${esc(tld)}/buy" class="pit-buy">
  ${csrfInput(req)}
  <input type="hidden" name="label" value="${esc(quote.label)}">
  <button class="btn acid" type="submit">Buy ${name} — $${esc(String(quote.priceUsd))}</button>
  <span class="mono faint" style="font-size:.7rem">one-time, paid in crypto via CoinPay</span>
</form>`;
}

/* ---- the keys a name may present ---- */

/**
 * GET /api/moshpit/pins?name=scrambled.eggs[&kind=tls] — public.
 *
 * The lookup every Moshpit client makes before it will talk to anything. The
 * status codes carry meaning the body does not, because clients cache on them:
 *
 *   400  not a Moshpit name      a definite no, cacheable as long as a real answer
 *   404  no key published        also definite — nobody has vouched for a key here
 *   200  { pins: [...] }         the keys a peer may present
 *
 * What matters is that both differ from a 5xx or a timeout. A definite no means
 * refuse the connection; an outage means try again later. A client that treats
 * them alike either fails closed forever or fails open once, and the second is
 * how pinning gets quietly defeated.
 */
moshpitRouter.get("/api/moshpit/pins", async (req, res) => {
  const name = String(req.query.name ?? "").trim();
  if (!name) return bad(res, "name is required");

  const requested = req.query.kind ? String(req.query.kind) : null;
  const kind = requested ? normalizePinKind(requested) : null;
  if (requested && !kind) return bad(res, `kind must be one of ${PIN_KINDS.join(", ")}`);

  const found = await pinsForName(name, kind);
  if (!found) return bad(res, "not a Moshpit name");

  const body = {
    name: found.name,
    resolved: found.resolved,
    tld: found.tld,
    label: found.label,
    target: found.target,
    // A flat array of strings first: that is all a client needs in order to
    // compare against what a peer actually presented.
    pins: found.pins.map((p) => p.pin),
    entries: found.pins.map((p) => ({ pin: p.pin, kind: p.kind, note: p.note })),
  };
  return found.pins.length ? res.json(body) : res.status(404).json(body);
});

/** GET /api/moshpit/tlds/:tld/pins?label=blue — public; pins are public by nature. */
moshpitRouter.get("/api/moshpit/tlds/:tld/pins", async (req, res) => {
  const tld = normalizeTld(req.params.tld);
  const label = normalizeLabel(req.query.label);
  if (!tld || !label) return bad(res, "tld and label are required");

  const requested = req.query.kind ? String(req.query.kind) : null;
  const kind = requested ? normalizePinKind(requested) : null;
  if (requested && !kind) return bad(res, `kind must be one of ${PIN_KINDS.join(", ")}`);

  res.json({ tld, label, pins: await listPins(tld, label, kind) });
});

/* ---------- the certificate authority ---------- */

/**
 * GET /api/moshpit/ca — public. Whether the pit signs, and what to install.
 *
 * `enabled: false` is a real answer, not an outage: a registry without a
 * configured CA still resolves and still publishes pins. Clients that want
 * https on pit names read this, install the root from /api/moshpit/ca.crt, and
 * from then on trust every name at once instead of one pin at a time.
 */
moshpitRouter.get("/api/moshpit/ca", async (_req, res) => {
  const m = await caMaterial();
  if (!m) return res.json({ enabled: false });
  res.json({
    enabled: true,
    root: { subject: m.rootSubject, fingerprint_sha256: m.rootFingerprint, not_after: m.rootNotAfter, url: "/api/moshpit/ca.crt" },
    issuer: { subject: m.issuerSubject },
    chain_url: "/api/moshpit/ca-chain.crt",
    leaf_days: m.leafDays,
    issue: "POST /api/moshpit/tlds/:tld/certs { label, csr }",
  });
});

const pem = (res, body, filename) => {
  res.setHeader("content-type", "application/x-pem-file; charset=utf-8");
  res.setHeader("content-disposition", `inline; filename="${filename}"`);
  res.setHeader("cache-control", "public, max-age=3600");
  res.send(body);
};

/** GET /api/moshpit/ca.crt — the root, PEM. What a client installs. */
moshpitRouter.get("/api/moshpit/ca.crt", async (_req, res) => {
  const m = await caMaterial();
  if (!m) return res.status(503).json({ error: "certificate authority is not configured" });
  pem(res, m.root, "moshpit-root-ca.crt");
});

/** GET /api/moshpit/ca-chain.crt — issuer then root, PEM. What an origin serves after its leaf. */
moshpitRouter.get("/api/moshpit/ca-chain.crt", async (_req, res) => {
  const m = await caMaterial();
  if (!m) return res.status(503).json({ error: "certificate authority is not configured" });
  pem(res, m.chain, "moshpit-ca-chain.crt");
});

/**
 * POST /api/moshpit/tlds/:tld/certs { label, csr } — sign a certificate.
 *
 * The caller proves control of the name by being who they are: the same rule
 * as pins, the holder or the current tenant. The CSR proves they hold the key.
 * Nothing in the CSR names the certificate -- the name does -- so a request for
 * blue.eggs cannot come out naming red.eggs however the CSR is written.
 *
 * Answers with the leaf, the chain to serve (leaf + issuer + root), the root on
 * its own, and the pin the leaf's key was published under.
 */
moshpitRouter.post("/api/moshpit/tlds/:tld/certs", async (req, res) => {
  if (!req.user) return unauthorized(res);
  if (!(await caEnabled())) return res.status(503).json({ error: "certificate authority is not configured" });
  const csr = typeof req.body?.csr === "string" ? req.body.csr : "";
  if (csr.length > 16384) return bad(res, "csr is too large");
  const result = await issueNameCertificate({
    tld: req.params.tld,
    label: req.body?.label,
    userId: req.user.id,
    csr,
  });
  if (!result.ok) return bad(res, result.error, result.status || 400);
  const m = await caMaterial();
  res.status(201).json({
    name: result.name,
    serial: result.serial,
    cert: result.cert,
    chain: result.chain,
    root: m?.root ?? null,
    not_before: result.notBefore,
    not_after: result.notAfter,
    pin: result.pin,
    pin_published: result.pinPublished,
  });
});

/** GET /api/moshpit/tlds/:tld/certs?label=blue — public; what has been issued under a name. */
moshpitRouter.get("/api/moshpit/tlds/:tld/certs", async (req, res) => {
  const tld = normalizeTld(req.params.tld);
  const label = normalizeLabel(req.query.label);
  if (!tld || !label) return bad(res, "tld and label are required");
  res.json({ tld, label, certs: await listNameCertificates(tld, label) });
});

/** GET /api/moshpit/certs/:serial — one issued certificate, PEM. */
moshpitRouter.get("/api/moshpit/certs/:serial", async (req, res) => {
  const row = await getNameCertificate(req.params.serial);
  if (!row) return res.status(404).json({ error: "no such certificate" });
  pem(res, row.cert, `${row.label}.${row.tld}.crt`);
});

/**
 * POST /api/moshpit/tlds/:tld/pins { label, pin, kind, note? } — publish a key.
 *
 * Adds rather than replaces, so rotation has a window: publish the new key
 * alongside the old, deploy it, then withdraw the old. Replacing outright would
 * break every client between the write and the deploy.
 */
moshpitRouter.post("/api/moshpit/tlds/:tld/pins", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await addPin({
    tld: req.params.tld,
    label: req.body?.label,
    pin: req.body?.pin,
    kind: req.body?.kind,
    note: req.body?.note,
    userId: req.user.id,
  });
  // 409 when the pin is already published under another kind: the request was
  // well formed, it just contradicts what is already there.
  if (!result.ok) return bad(res, result.error || "could not publish that pin", result.taken ? 409 : 400);
  res.status(201).json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label), kind: req.body?.kind });
});

/** DELETE /api/moshpit/tlds/:tld/pins { label, pin } — withdraw a key. */
moshpitRouter.delete("/api/moshpit/tlds/:tld/pins", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await removePin({
    tld: req.params.tld, label: req.body?.label, pin: req.body?.pin, userId: req.user.id,
  });
  if (!result.ok) return bad(res, result.error || "could not withdraw that pin", 404);
  res.json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label), withdrawn: true });
});

/* ---- how to reach the holder ---- */

/**
 * GET /api/moshpit/contact?name=blue.eggs — public, and public means guarded.
 *
 * The answer is an address or nothing, and never the holder's own address
 * unless they explicitly chose to publish it. A `guard` contact answers with
 * `k7m2xqbn3f@moshcode.sh`, which forwards; nothing in this response, or in any
 * other, says where it forwards to.
 *
 * 404 rather than 200-with-null when there is no contact, for the reason the
 * pins route gives: a client caches on the status, and "this name has nobody to
 * write to" is a definite answer worth caching, distinct from an outage.
 *
 * `?name=` takes an ending too — `.eggs` or `eggs` — because the operator of an
 * ending is exactly who a would-be buyer of a name under it needs to reach.
 */
moshpitRouter.get("/api/moshpit/contact", async (req, res) => {
  const raw = String(req.query.name ?? "").trim().replace(/^\.+/, "");
  if (!raw) return bad(res, "name is required");

  const parsed = parseMoshpitName(raw);
  // An ending on its own is not a name and parseMoshpitName rightly refuses it;
  // here it is a legitimate subject, so it is tried second rather than treated
  // as a malformed name.
  const scope = parsed
    ? { tld: parsed.tld, label: parsed.label }
    : (normalizeTld(raw) ? { tld: normalizeTld(raw), label: "" } : null);
  if (!scope) return bad(res, "not a Moshpit name or ending");

  const contact = await publicContactFor(scope.tld, scope.label);
  const body = {
    name: scope.label ? `${scope.label}.${scope.tld}` : `.${scope.tld}`,
    tld: scope.tld,
    label: scope.label || null,
    contact,
  };
  return contact ? res.json(body) : res.status(404).json(body);
});

/**
 * GET /api/moshpit/tlds/:tld/contact[?label=blue] — the holder's own view.
 *
 * The one route that returns the real address, and only ever to the account
 * that owns the name. It exists because a holder editing their contact has to
 * see what is currently recorded, and because `alias_status` is the only place
 * that explains why a guard address they set up is not showing yet.
 */
moshpitRouter.get("/api/moshpit/tlds/:tld/contact", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const tld = normalizeTld(req.params.tld);
  if (!tld) return bad(res, "not a valid ending");
  const label = req.query.label ? normalizeLabel(req.query.label) : "";
  if (req.query.label && !label) return bad(res, "not a valid name");

  const row = await getContactPrivate(tld, label);
  if (!row) return res.status(404).json({ tld, label: label || null, contact: null });
  if (row.user_id !== req.user.id) return unauthorized(res);
  res.json({ tld, label: label || null, contact: contactOut(row) });
});

/**
 * PUT /api/moshpit/tlds/:tld/contact { label?, email, visibility? } — opt in.
 *
 * Absent `label` means the ending itself. `visibility` defaults to `guard`,
 * because a holder who fills in a contact form on a registry is asking to be
 * reachable, not to be published — and if the safer of the two has to be typed
 * out explicitly, someone will eventually not type it.
 *
 * 202 rather than 201 when the mail host did not answer. The contact is saved
 * either way and the response says so; what is not yet true is that the address
 * works, and a flat 200 would tell the caller it does.
 */
moshpitRouter.put("/api/moshpit/tlds/:tld/contact", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await setContact({
    tld: req.params.tld,
    label: req.body?.label,
    userId: req.user.id,
    email: req.body?.email,
    visibility: req.body?.visibility ?? DEFAULT_VISIBILITY,
  });
  if (!result.ok) return bad(res, result.error || "could not save that contact");

  const contact = contactOut(result.contact);
  return contact.alias_status === "live"
    ? res.json({ contact })
    : res.status(202).json({ contact, pending: result.sync?.error ?? "the mail host has not confirmed the address yet" });
});

/** DELETE /api/moshpit/tlds/:tld/contact { label? } — opt back out, alias and all. */
moshpitRouter.delete("/api/moshpit/tlds/:tld/contact", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await removeContact({ tld: req.params.tld, label: req.body?.label, userId: req.user.id });
  if (!result.ok) return bad(res, result.error || "could not remove that contact", 404);
  res.json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label) || null, removed: true });
});

/** POST /api/moshpit/tlds/:tld/contact/retry { label? } — after the mail host was down. */
moshpitRouter.post("/api/moshpit/tlds/:tld/contact/retry", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await retryContactAlias({ tld: req.params.tld, label: req.body?.label, userId: req.user.id });
  if (!result.ok) return bad(res, result.error || "could not reach the mail host", 502);
  res.json({ tld: normalizeTld(req.params.tld), label: normalizeLabel(req.body?.label) || null, alias_status: "live" });
});

/**
 * A contact as its own holder may see it: everything except where mail goes.
 *
 * The real address is withheld even here, from the person who typed it. It is
 * not needed to manage the contact — the page shows the guard address, the
 * status and the error — and a management route that returns it is one
 * misplaced `console.log`, one over-eager cache header, or one screenshot away
 * from being the leak this whole change exists to close. Changing where mail
 * goes is a write, not a read of the old value.
 */
const contactOut = (row) => ({
  tld: row.tld,
  label: row.label || null,
  visibility: row.visibility,
  guard_address: guardAddress(row.guard_token, config.forwardEmail.domain),
  alias_status: row.alias_status,
  alias_error: row.alias_error,
  updated_at: row.updated_at,
});

/* ---- offers on a parked name ---- */

/**
 * The form on a parked page.
 *
 * This is the whole point of the feature, so it is worth being clear about what
 * it replaces: every branch below used to be a sentence that ended the
 * conversation. "This name is claimed but does not point anywhere yet."
 * ".eggs is not for sale." Both are true and both leave a person who wants the
 * name with nowhere to go, while the holder never hears that anyone asked.
 *
 * No account needed. Requiring one first is asking a stranger to sign up before
 * they may say what they would pay, on the one page whose job is converting
 * that stranger. The address is confirmed by mail instead, which is also what
 * keeps the form from being a way to write to every holder in the registry.
 */
function offerBox({ tld, label, holderId, user, req, leasedUntil = null }) {
  if (!holderId) return "";
  if (user && user.id === holderId) return "";

  const name = label ? `${label}.${tld}` : `.${tld}`;
  if (leasedUntil && leasedUntil > Date.now()) {
    return `
  <h2 class="acid" style="font-size:.9rem;margin-top:26px">Make an offer</h2>
  <p class="mono faint" style="font-size:.72rem">
    <span class="mono">${esc(name)}</span> is leased until
    <span class="acid">${esc(new Date(leasedUntil).toISOString().slice(0, 10))}</span> — it cannot be sold or
    re-let until then. Worth asking again after that date.
  </p>`;
  }

  // Leases are names only. See the migration: a name minted under a leased
  // ending would outlive the lease, so an ending is bought rather than rented.
  const canLease = Boolean(label);

  return `
  <h2 class="acid" style="font-size:.9rem;margin-top:26px">Make an offer</h2>
  <p class="mono faint" style="font-size:.72rem">
    Nobody has put a price on <span class="mono">${esc(name)}</span>, which is not the same as it not being
    for sale. Say what it is worth to you and the holder decides. Private — only they see it.
  </p>
  <form method="post" action="/pit/offer" class="pit-offer">
    ${csrfInput(req)}
    <input type="hidden" name="name" value="${esc(name)}">
    <div class="pit-row">
      <select name="kind" aria-label="Buy or lease" data-offer-kind>
        <option value="buy">buy it</option>
        ${canLease ? `<option value="lease">lease it</option>` : ""}
      </select>
      <span class="mono faint">$</span>
      <input name="amount" inputmode="decimal" placeholder="0.00" autocomplete="off" required
             aria-label="What you are offering, in dollars" style="min-width:110px">
      ${canLease ? `
      <span data-offer-months hidden>
        <span class="mono faint">for</span>
        <input name="months" inputmode="numeric" placeholder="12" autocomplete="off"
               aria-label="Lease term in months" style="min-width:70px">
        <span class="mono faint">months</span>
      </span>` : ""}
    </div>
    <div class="pit-row">
      <input name="email" type="email" placeholder="your email" autocomplete="off" spellcheck="false" required
             aria-label="Your email address" style="min-width:220px">
      <input name="message" placeholder="anything you want to say (optional)" autocomplete="off"
             aria-label="A message for the holder" style="min-width:240px">
      <button class="btn acid" type="submit">Send the offer</button>
    </div>
    <p class="mono faint" style="font-size:.7rem;margin:6px 0 0">
      We mail you once to confirm it is really your address. Nothing reaches the holder until you click it.
      A lease is paid once for the whole term and reverts when it ends.
    </p>
  </form>
  <script>${OFFER_FORM_JS}</script>`;
}

/**
 * Show the months box only when the offer is a lease.
 *
 * The one script on this form, and it does what the `hidden` attribute cannot
 * do on its own. With the script blocked the field is simply hidden and a buy
 * offer still submits correctly, which is the behaviour that matters.
 */
const OFFER_FORM_JS = `
for (const form of document.querySelectorAll("form.pit-offer")) {
  const kind = form.querySelector("[data-offer-kind]");
  const months = form.querySelector("[data-offer-months]");
  if (!kind || !months) continue;
  const sync = () => { months.hidden = kind.value !== "lease"; };
  kind.addEventListener("change", sync);
  sync();
}`;

/**
 * POST /pit/offer — a stranger says what a name is worth to them.
 *
 * Unauthenticated by design, and CSRF-guarded all the same: the token is a
 * double-submit cookie that every visitor gets, signed in or not.
 */
moshpitRouter.post("/pit/offer", async (req, res) => {
  const scope = contactScope(req.body?.name);
  const backTo = scope
    ? `/n/${encodeURIComponent(scope.label ? `${scope.label}.${scope.tld}` : scope.tld)}`
    : "/pit";
  if (!scope) return res.redirect(`/pit?err=${encodeURIComponent("which name? that is not one.")}`);

  const result = await makeOffer({
    tld: scope.tld, label: scope.label,
    kind: req.body?.kind, amount: req.body?.amount, months: req.body?.months,
    email: req.body?.email, message: req.body?.message,
    userId: req.user?.id ?? null,
  });
  if (!result.ok) return res.redirect(`${backTo}?err=${encodeURIComponent(result.error)}`);

  // The confirmation is the only thing standing between this form and the
  // holder's inbox, so a send that fails has to be visible rather than leaving
  // the offerer waiting for a mail that is not coming.
  const url = `${config.pitOrigin}/offers/verify/${result.verifyToken}`;
  const sent = await sendOfferVerification(result.offer, url);
  return res.redirect(`${backTo}?${new URLSearchParams(sent.ok
    ? { ok: `Offer recorded. Check ${result.offer.offerer_email} and click the link — the holder hears nothing until you do.` }
    : { err: "the offer is saved, but the confirmation mail would not send — try again shortly" }).toString()}`);
});

/** GET /offers/verify/:token — the click that lets the holder see it. */
moshpitRouter.get("/offers/verify/:token", async (req, res) => {
  const result = await verifyOffer(req.params.token);
  if (!result.ok) {
    return res.status(400).send(page({
      title: "moshpit ▸ offer",
      head: `<style>${PIT_CSS}</style>`,
      body: `${appBar(req.user, 0, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px"><section class="pit-panel">
  <h1 class="acid">That link did not work</h1>
  <p class="dim">${esc(result.error)}</p>
  <p><a class="btn" href="/pit">the pit →</a></p>
</section></main>${footer}`,
    }));
  }

  const offer = result.offer;
  // Told once, on the first confirmation. A second click is a person checking
  // the link worked, not a reason to mail the holder again.
  if (!result.already) {
    const holderEmail = await userEmail(offer.holder_user_id);
    if (holderEmail) {
      await sendOfferToHolder(offer, holderEmail, `${config.pitOrigin}/pit/offers`);
    } else {
      console.error(`[moshpit] offer ${offer.id} verified but holder ${offer.holder_user_id} has no address`);
    }
  }

  const name = offer.label ? `${offer.label}.${offer.tld}` : `.${offer.tld}`;
  res.status(200).send(page({
    title: "moshpit ▸ offer sent",
    head: `<style>${PIT_CSS}</style>`,
    body: `${appBar(req.user, 0, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px"><section class="pit-panel">
  <h1 class="acid">It is with the holder</h1>
  <p class="dim">${esc(describeOffer(offer))}.</p>
  <p class="mono faint" style="font-size:.72rem">
    They can accept, refuse, or name a different number. You will hear either way at
    <span class="acid">${esc(offer.offerer_email)}</span>. Nothing is charged unless you agree on something.
  </p>
  <p style="margin-top:22px">
    <a class="btn acid" href="/offers/${esc(offer.id)}?t=${encodeURIComponent(offer.verify_token)}">Track this offer →</a>
    <a class="btn" href="/n/${esc(name.replace(/^\./, ""))}">${esc(name)} →</a>
  </p>
</section></main>${footer}`,
  }));
});

/**
 * GET /offers/:id — the offerer's side of the conversation.
 *
 * Reached by the link mailed to them, which carries the token that stands in
 * for an account they may not have. The holder never lands here; their view is
 * /pit/offers, because these are two different jobs -- one person is deciding,
 * the other is waiting and occasionally paying.
 */
moshpitRouter.get("/offers/:id", async (req, res) => {
  const offer = await getOffer(req.params.id);
  const token = req.query.t ? String(req.query.t) : null;
  if (!offer || offerActor(offer, { userId: req.user?.id ?? null, token }) !== "offerer") {
    return res.status(404).send(page({
      title: "moshpit ▸ offer",
      head: `<style>${PIT_CSS}</style>`,
      body: `${appBar(req.user, 0, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px"><section class="pit-panel">
  <h1 class="acid">No such offer</h1>
  <p class="dim">That link is not one of ours, or the offer is gone.</p>
  <p><a class="btn" href="/pit">the pit →</a></p>
</section></main>${footer}`,
    }));
  }

  const bal = req.user ? await balance(req.user.id) : 0;
  const status = effectiveStatus(offer);
  const terms = agreedTerms(offer);
  const name = offer.label ? `${offer.label}.${offer.tld}` : `.${offer.tld}`;
  const hidden = `${csrfInput(req)}<input type="hidden" name="t" value="${esc(token ?? "")}">`;

  const msg = req.query.err ? `<p class="pit-msg err">${esc(req.query.err)}</p>`
    : req.query.ok ? `<p class="pit-msg ok">${esc(req.query.ok)}</p>` : "";

  const body =
    status === "countered" ? `
    <p class="dim">The holder countered at <span class="mono acid">$${esc(String(terms.amountUsd))}</span>${
      terms.months ? ` for <span class="mono acid">${esc(String(terms.months))} months</span>` : ""}.</p>
    <p class="mono faint" style="font-size:.72rem">You offered ${esc(describeOffer({ ...offer, counter_amount_usd: null, counter_months: null }))}.</p>
    <form method="post" action="/offers/${esc(offer.id)}/answer" class="pit-row">
      ${hidden}
      <button class="btn acid" type="submit" name="action" value="accept">Take the counter</button>
      <button class="btn" type="submit" name="action" value="reject">Leave it</button>
    </form>`
      : status === "accepted" ? `
    <p class="dim">Accepted at <span class="mono acid">$${esc(String(terms.amountUsd))}</span>. Nothing has moved yet.</p>
    ${req.user ? `
    <form method="post" action="/offers/${esc(offer.id)}/pay" class="pit-row">
      ${hidden}
      <button class="btn acid" type="submit">Pay $${esc(String(terms.amountUsd))} and take it</button>
      <span class="mono faint" style="font-size:.7rem">paid in crypto via CoinPay</span>
    </form>`
        : `
    <p class="mono faint" style="font-size:.72rem">
      Sign in with <span class="acid">${esc(offer.offerer_email)}</span> to pay — a name has to belong to an
      account, which is the one thing an offer did not need.
    </p>
    <p><a class="btn acid" href="/">Sign in →</a></p>`}`
        : status === "paid" ? `
    <p class="dim">Settled. <span class="mono acid">${esc(name)}</span> is ${offer.kind === "lease" ? "yours for the term" : "yours"}.</p>
    <p><a class="btn acid" href="/pit">the pit →</a></p>`
          : status === "open" ? `
    <p class="dim">With the holder. Nothing to do but wait — you will hear at
      <span class="mono acid">${esc(offer.offerer_email)}</span>.</p>
    <form method="post" action="/offers/${esc(offer.id)}/answer" class="pit-row">
      ${hidden}
      <button class="btn" type="submit" name="action" value="withdraw">Withdraw it</button>
    </form>`
            : status === "unverified" ? `
    <p class="dim">Not confirmed yet. Check <span class="mono acid">${esc(offer.offerer_email)}</span> —
      the holder hears nothing until you click the link.</p>`
              : `<p class="dim">This offer is over: <span class="mono">${esc(status)}</span>.</p>`;

  res.status(200).send(page({
    title: `moshpit ▸ offer on ${name}`,
    head: `<style>${PIT_CSS}</style>`,
    body: `${appBar(req.user, bal, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px">
  <p class="label">your offer</p>
  <h1 style="font-size:clamp(1.6rem,5vw,2.6rem)"><a class="acid" href="/n/${esc(name.replace(/^\./, ""))}">${esc(name)}</a></h1>
  ${msg}
  <section class="pit-panel">${body}</section>
</main>${footer}`,
  }));
});

/** POST /offers/:id/answer — the offerer takes a counter, leaves it, or withdraws. */
moshpitRouter.post("/offers/:id/answer", async (req, res) => {
  const token = req.body?.t ? String(req.body.t) : null;
  const result = await answerCounter({
    id: req.params.id, userId: req.user?.id ?? null, token, action: req.body?.action,
  });
  const qs = new URLSearchParams(result.ok
    ? { ok: result.offer.status === "accepted" ? "Agreed. Sign in and pay to take it." : "Done." }
    : { err: result.error }).toString();
  const t = token ? `t=${encodeURIComponent(token)}&` : "";
  res.redirect(`/offers/${encodeURIComponent(req.params.id)}?${t}${qs}`);
});

/**
 * POST /offers/:id/pay — turn an agreed offer into a CoinPay checkout.
 *
 * The agreed amount is read from the row here rather than trusted from the form
 * the buyer was looking at, for the same reason startCheckout re-quotes: the
 * page they clicked may be minutes old and a counter may have landed since.
 */
moshpitRouter.post("/offers/:id/pay", requireAuth, async (req, res) => {
  const offer = await getOffer(req.params.id);
  const token = req.body?.t ? String(req.body.t) : null;
  const backTo = `/offers/${encodeURIComponent(req.params.id)}${token ? `?t=${encodeURIComponent(token)}` : ""}`;
  const fail = (err) => res.redirect(`${backTo}${token ? "&" : "?"}err=${encodeURIComponent(err)}`);

  if (!offer || offerActor(offer, { userId: req.user.id, token }) !== "offerer") return fail("that offer is not yours");
  if (effectiveStatus(offer) !== "accepted") return fail("that offer is not agreed yet");
  if (!checkoutConfigured()) return fail("payments are not configured yet");
  const email = checkoutEmail(req);
  if (!email) return fail("add an email to your account to check out");

  const terms = agreedTerms(offer);
  const name = offer.label ? `${offer.label}.${offer.tld}` : `.${offer.tld}`;
  const back = `${config.origin}/offers/${offer.id}${token ? `?t=${encodeURIComponent(token)}` : ""}`;
  try {
    const ses = await createCheckoutSession({
      amountUsd: terms.amountUsd,
      description: `Moshpit ${offer.kind === "lease" ? "lease" : "purchase"}: ${name}`,
      email,
      accountId: req.user.id,
      metadata: {
        kind: `moshpit_offer_${offer.kind}`, user_id: req.user.id,
        offer_id: offer.id, tld: offer.tld, label: offer.label,
      },
      successUrl: back,
      cancelUrl: back,
    });

    // Recorded before the buyer leaves, because the webhook can arrive before
    // they are redirected back and with no session id on the row it has
    // nothing to settle. The webhook echoes it as checkout_session_id.
    await openOfferPurchase({ offerId: offer.id, paymentId: ses.id, userId: req.user.id });
    return res.redirect(ses.url);
  } catch (e) {
    console.error(`[moshpit] offer checkout failed for ${name}:`, e.message);
    return fail("could not start checkout");
  }
});

/* ---------- the Offers tab ---------- */

/** One offer as its holder sees it, with the three answers they can give. */
function offerCard(req, offer) {
  const status = effectiveStatus(offer);
  const terms = agreedTerms(offer);
  const name = offer.label ? `${offer.label}.${offer.tld}` : `.${offer.tld}`;
  const open = status === "open";

  return `
<div class="pit-tld">
  <div class="pit-row" style="margin:0;justify-content:space-between">
    <h3 class="acid" style="font-family:var(--mono);font-size:1.05rem;text-transform:none">
      <a class="acid" href="/n/${esc(name.replace(/^\./, ""))}">${esc(name)}</a>
    </h3>
    <span class="pill${open ? " on" : ""}">${esc(status)}</span>
  </div>
  <p class="mono" style="font-size:.82rem;margin:8px 0 0">${esc(describeOffer(offer))}</p>
  ${offer.message ? `<p class="dim" style="font-size:.78rem;margin:6px 0 0">“${esc(offer.message)}”</p>` : ""}
  ${terms.countered ? `
  <p class="mono faint" style="font-size:.72rem;margin:6px 0 0">You countered — waiting on them.</p>` : ""}

  ${open ? `
  <form method="post" action="/pit/offers/${esc(offer.id)}" class="pit-row">
    ${csrfInput(req)}
    <button class="btn acid" type="submit" name="action" value="accept">Accept</button>
    <button class="btn" type="submit" name="action" value="reject">Refuse</button>
    <span class="mono faint" style="font-size:.7rem">or counter at $</span>
    <input name="counter_amount" inputmode="decimal" placeholder="0.00" autocomplete="off"
           aria-label="Counter amount" style="min-width:100px">
    ${offer.kind === "lease" ? `
    <span class="mono faint" style="font-size:.7rem">for</span>
    <input name="counter_months" inputmode="numeric" placeholder="${esc(String(offer.lease_months ?? ""))}"
           autocomplete="off" aria-label="Counter term in months" style="min-width:70px">
    <span class="mono faint" style="font-size:.7rem">months</span>` : ""}
    <button class="btn" type="submit" name="action" value="counter">Counter</button>
  </form>
  <p class="mono faint" style="font-size:.7rem;margin:6px 0 0">
    Accepting does not move the name — they pay first, and it transfers when the payment confirms.
  </p>` : ""}
</div>`;
}

moshpitRouter.get("/pit/offers", async (req, res) => {
  const bal = req.user ? await balance(req.user.id) : 0;
  const offers = req.user ? await listOffersForHolder(req.user.id) : [];
  const leases = req.user ? await listLeasesForUser(req.user.id) : [];

  const msg = req.query.err ? `<p class="pit-msg err">${esc(req.query.err)}</p>`
    : req.query.ok ? `<p class="pit-msg ok">${esc(req.query.ok)}</p>` : "";

  // Sorted so the ones needing an answer are the ones you see. A page that
  // leads with six months of rejections buries the one that is waiting.
  const live = offers.filter((o) => offerIsLive(o));
  const done = offers.filter((o) => !offerIsLive(o)).slice(0, 25);

  const body = !req.user
    ? `<p class="dim">Sign in to see what people have offered for your names.</p>
       <p><a class="btn acid" href="/">Sign in →</a></p>`
    : `
    ${live.length
      ? live.map((o) => offerCard(req, o)).join("")
      : `<p class="dim">Nothing on the table. Offers land here when somebody asks about a name you hold —
         they arrive by mail too, so you do not have to watch this page.</p>`}
    ${done.length ? `
    <h2 class="acid" style="font-size:.9rem;margin-top:26px">Settled</h2>
    ${done.map((o) => offerCard(req, o)).join("")}` : ""}
    ${leases.length ? `
    <h2 class="acid" style="font-size:.9rem;margin-top:26px">Names you are renting</h2>
    <ul class="pit-dir">${leases.map((l) => `<li>
      <a class="mono acid" href="/n/${esc(l.label)}.${esc(l.tld)}">${esc(l.label)}.${esc(l.tld)}</a>
      <span class="faint mono"> &rarr; ${l.expires_at > Date.now()
        ? `yours until ${esc(new Date(l.expires_at).toISOString().slice(0, 10))}`
        : `ended ${esc(new Date(l.expires_at).toISOString().slice(0, 10))}`}</span></li>`).join("")}</ul>` : ""}`;

  res.type("html").send(page({
    title: "moshcode ▸ the pit ▸ offers",
    head: `<style>${PIT_CSS}</style>`,
    body: `${appBar(req.user, bal, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px">
  <p class="label">what people will pay</p>
  <h1 style="font-size:clamp(1.6rem,5vw,2.6rem)">Offers on <span class="acid">your names</span></h1>
  <p class="dim" style="max-width:62ch">
    Anyone can offer on a name you hold, whether or not you put a price on it. Only you see them.
    Accept, refuse, or name a different number — nothing moves until the money confirms.
  </p>
  ${pitTabs("offers")}
  ${msg}
  <section class="pit-panel">${body}</section>
</main>${footer}`,
  }));
});

/** POST /pit/offers/:id — the holder answers. */
moshpitRouter.post("/pit/offers/:id", requireAuth, async (req, res) => {
  const action = String(req.body?.action ?? "");
  const result = await respondToOffer({
    id: req.params.id, userId: req.user.id, action,
    counterAmount: req.body?.counter_amount, counterMonths: req.body?.counter_months,
  });
  if (!result.ok) return res.redirect(`/pit/offers?err=${encodeURIComponent(result.error)}`);

  // The offerer is told by mail, because they may have no account here at all
  // and this page is the only place the answer exists otherwise.
  const url = `${config.pitOrigin}/offers/${result.offer.id}?t=${encodeURIComponent(result.offer.verify_token)}`;
  await sendOfferAnswer(result.offer, url);

  const said = action === "accept" ? "Accepted. They have been sent a bill — the name moves when it confirms."
    : action === "counter" ? "Countered. They have been told."
      : "Refused. They have been told.";
  res.redirect(`/pit/offers?ok=${encodeURIComponent(said)}`);
});

/* ---- the market ---- */

/** TLDs other people hold. `?for_sale=1` narrows to the buyable ones. */
moshpitRouter.get("/api/moshpit/market", async (req, res) => {
  const tlds = await listTldsNotOwnedBy(req.user?.id ?? null, { forSale: Boolean(req.query.for_sale) });
  res.json({
    tlds: tlds.map((t) => ({
      tld: t.tld, alias_of: t.alias_of, price_usd: t.price_usd,
      for_sale: t.price_usd !== null && t.price_usd !== undefined,
    })),
  });
});

/** What a name would cost, and whether it can be bought at all. */
moshpitRouter.get("/api/moshpit/tlds/:tld/quote", async (req, res) => {
  const q = await quoteName({ tld: req.params.tld, label: req.query.label, buyerId: req.user?.id ?? null });
  if (!q.ok) return bad(res, q.error, q.taken ? 409 : 400);
  res.json({ tld: q.tld, label: q.label, price_usd: q.priceUsd });
});

moshpitRouter.put("/api/moshpit/tlds/:tld/price", async (req, res) => {
  if (!req.user) return unauthorized(res);
  const result = await setTldPrice({ tld: req.params.tld, userId: req.user.id, priceUsd: req.body?.price_usd });
  if (!result.ok) return bad(res, result.error || "could not set that price");
  res.json({ tld: result.tld, price_usd: result.priceUsd });
});

/**
 * Start a CoinPay checkout for `label.tld`.
 *
 * The quote is taken again here rather than trusted from the page the buyer was
 * looking at: prices change, and names get taken, between rendering and
 * clicking. settleNamePurchase checks a third time, because the gap between
 * paying and confirming is where the last race lives.
 */
async function startCheckout(req, res, { json }) {
  const q = await quoteName({ tld: req.params.tld, label: req.body?.label, buyerId: req.user.id });
  if (!q.ok) {
    return json ? bad(res, q.error, q.taken ? 409 : 400) : back(res, { err: q.error }, "theirs");
  }
  if (!checkoutConfigured()) {
    const msg = "payments are not configured yet";
    return json ? bad(res, msg, 503) : back(res, { err: msg }, "theirs");
  }
  const email = checkoutEmail(req);
  if (!email) {
    const msg = "add an email to your account to check out";
    return json ? bad(res, msg, 400) : back(res, { err: msg }, "theirs");
  }

  try {
    const name = `${q.label}.${q.tld}`;
    const ses = await createCheckoutSession({
      amountUsd: q.priceUsd,
      description: `Moshpit name: ${name}`,
      email,
      accountId: req.user.id,
      metadata: { kind: "moshpit_name", user_id: req.user.id, tld: q.tld, label: q.label },
      successUrl: `${config.origin}/pit?bought=${encodeURIComponent(name)}`,
      cancelUrl: `${config.origin}/pit`,
    });

    // Recorded before the buyer leaves for the payment page: the webhook can
    // arrive before they are redirected back, and with no row it has nothing
    // to settle. Keyed by the session id (the webhook's checkout_session_id).
    await openNamePurchase({ paymentId: ses.id, tld: q.tld, label: q.label, userId: req.user.id, amountUsd: q.priceUsd });

    return json
      ? res.status(201).json({ payment_id: ses.id, checkout_session_id: ses.id, checkout_url: ses.url, price_usd: q.priceUsd })
      : res.redirect(ses.url);
  } catch (e) {
    console.error("[moshpit] checkout failed:", e.message);
    const msg = "could not start checkout";
    return json ? bad(res, msg, 502) : back(res, { err: msg }, "theirs");
  }
}

moshpitRouter.post("/api/moshpit/tlds/:tld/buy", async (req, res) => {
  if (!req.user) return unauthorized(res);
  return startCheckout(req, res, { json: true });
});

/**
 * Resolve a name, and say what a resolver should DO with the answer.
 *
 * `mode` is the tronbrowser.dev setting: "clearnet" (default) keeps legacy DNS
 * authoritative and uses the pit only to fill gaps; "moshpit" lets a registered
 * name outrank DNS, which is how a squatted `profullstack.ai` gets backfilled
 * by the pit's own `profullstack.ai`.
 *
 * We do not check whether clearnet answers -- the extension is the thing
 * holding the DNS result, and an ICANN TLD list baked in here would be stale
 * within the week. The server states the rule; the client applies it.
 */
moshpitRouter.get("/api/moshpit/resolve", async (req, res) => {
  const mode = normalizeMode(req.query.mode);
  const resolution = await resolveMoshpitName(req.query.name);
  if (!resolution) {
    return res.status(400).json({
      error: "not a valid moshpit name — expected <label>.<tld>",
      name: String(req.query.name ?? ""), mode,
    });
  }
  // `?records=1` only. Every DNS query on the network lands here, and the
  // records are a second query against a second table — a resolver that only
  // wants an address (which is all the bridge and the DoH server ask for) must
  // not pay for a lookup it will throw away. Callers that want the whole set
  // ask for it, or use /api/moshpit/records.
  const resolved = parseMoshpitName(resolution.resolved);
  const records = req.query.records && resolution.name_registered && resolved
    ? await listRecords(resolved.tld, resolved.label)
    : null;

  // `?twin=1`, gated for the same reason records are: a second table, and the
  // bridge and the DoH server only ever want an address.
  const twin = req.query.twin && resolution.name_registered && resolved
    ? await twinForName(resolution.resolved)
    : null;

  res.json({
    ...resolution,
    ...(records ? { records: records.map((r) => ({ type: r.type, value: r.value, ttl: r.ttl, ...(r.priority === null ? {} : { priority: r.priority }) })) } : {}),
    // A place to reach this name from the legacy internet, and nothing more.
    //
    // Deliberately NOT an input to `prefer`, and this is the line to hold. A
    // twin is a domain that already answers in the legacy root, so folding it
    // into precedence would have the pit start outranking DNS for names it was
    // handed by DNS in the first place — which is indistinguishable from the
    // hijack the clearnet-wins default exists to prevent. The client decides
    // what to do with a twin; `prefer` still answers only "may the pit outrank
    // real DNS for this name", and the answer does not change because somebody
    // bought a domain.
    ...(twin ? { twin: twin.domain, twin_expires_at: twin.expires_at } : {}),
    mode,
    prefer: resolutionPreference({ registered: resolution.registered, mode }),
  });
});

/* ---------- the human page ---------- */

/**
 * The settings applied to everything a single submission claims.
 *
 * Optional, and blank means "leave it alone" rather than "clear it" — the same
 * two knobs a claimed ending already has on its own row, offered at the moment
 * you claim it so a list of forty does not need forty follow-up edits.
 */
const claimDefaults = (req) => `
<div class="pit-defaults">
  <label>Price each
    <span class="pit-dot">$</span><input name="price_usd" type="number" min="0.01" step="0.01" max="${MAX_LISTING_PRICE_USD}"
      value="${DEFAULT_TLD_PRICE_USD}" placeholder="unlisted" autocomplete="off"
      aria-label="price per name, in dollars — what you charge is yours to set; clear it to keep them off the market"></label>
  <label>Point at
    <span class="pit-dot">.</span><input name="alias_of" placeholder="nothing"
      autocomplete="off" spellcheck="false" aria-label="an ending you already hold"></label>
</div>`;

const claimForm = (req, prefill = "") => `
<form method="post" action="/pit/claim" class="pit-form">
  ${csrfInput(req)}
  <label class="pit-field"><span class="pit-dot">.</span
    ><input name="tld" placeholder="eggs — or scrambled.eggs"
      aria-label="the ending you want, or a whole name under it" autocomplete="off" spellcheck="false"
      value="${esc(prefill)}" required></label>
  ${claimDefaults(req)}
  <button class="btn acid" type="submit">Claim it</button>
</form>`;

/**
 * The same claim, for a list.
 *
 * Behind a <details> because one ending at a time is the common case and a
 * textarea would otherwise be the loudest thing on the page. Open, it accepts
 * whatever shape the list arrived in — a pasted column, a comma-separated
 * export, dots on or off.
 */
const bulkClaimForm = (req) => `
<details class="pit-bulk">
  <summary>…or paste a list</summary>
  <form method="post" action="/pit/claim-bulk">
    ${csrfInput(req)}
    <textarea name="tlds" rows="8" spellcheck="false" autocomplete="off" required
      aria-label="endings to claim, one per line"
      placeholder=".eggs
.yeah $5USD
.toplevel .redirect $2.00USD
oranges, pears, plums
# one per line · dots optional · add a price and/or an ending to point at
# anything on a line beats the defaults below · # comments ignored"></textarea>
    ${claimDefaults(req)}
    <p class="mono faint" style="font-size:.7rem;margin:8px 0 10px">
      Up to ${shortCount(MAX_BULK_TLDS)} at a time. Ones already taken are reported, not fatal —
      the rest still land. The price and target below apply to every ending that
      lands, unless a line says otherwise.
    </p>
    <button class="btn acid" type="submit">Claim them all</button>
  </form>
</details>`;

/**
 * The card someone lands on after typing `mosh.whatever` somewhere.
 *
 * A resolver or the gateway sent them here because the name did not resolve to
 * a site. They have just demonstrated demand for a name, so the page opens
 * with the shortest path from wanting it to holding it — and says plainly when
 * there is no such path, rather than inviting them into a flow that does not
 * exist.
 */
const landingCard = (req, landing) => {
  if (!landing || landing.kind === "none") return "";
  const name = `<span class="mono acid">${esc(landing.name)}</span>`;
  const tld = `<span class="mono acid">.${esc(landing.tld)}</span>`;

  if (landing.kind === "claim-tld") {
    return `<div class="pit-land">
      <p class="label">you asked for ${esc(landing.name)}</p>
      <h2>Nobody holds ${tld}.</h2>
      <p class="pit-copy">Claim the ending and ${name} — plus every other name under it — is yours to
        point wherever you like. First come, first served, and nobody can take it back.</p>
      ${req.user ? claimForm(req, landing.tld)
        : `<p class="pit-copy">Sign in with your moshcode account to claim it — the same login the CLI uses.</p>
           <p><a class="btn acid" href="/">Sign in →</a></p>`}
    </div>`;
  }

  if (landing.kind === "mint-name") {
    return `<div class="pit-land">
      <p class="label">you asked for ${esc(landing.name)}</p>
      <h2>${tld} is yours. ${name} is one click away.</h2>
      <p class="pit-copy">Register the name and point it at whatever should answer for it — a host, an
        address, or nothing yet.</p>
      <form method="post" action="/pit/${esc(landing.tld)}/names" class="pit-row">
        ${csrfInput(req)}
        <input type="hidden" name="label" value="${esc(landing.label)}">
        <span class="mono acid">${esc(landing.name)}</span>
        <input name="target" placeholder="points at… (IPv6 or hostname, optional)" autocomplete="off">
        <button class="btn acid" type="submit">Register it</button>
      </form>
    </div>`;
  }

  if (landing.kind === "yours") {
    return `<div class="pit-land">
      <p class="label">you asked for ${esc(landing.name)}</p>
      <h2>${name} is already yours.</h2>
      <p class="pit-copy">It is in your list below — change where it points, or release it.
        Nothing at it yet? <a class="acid" href="${BUILD_URL}">We build and host it</a> — $${BUILD_PRICE_USD}, then $${HOSTING_PRICE_USD} a month.</p>
    </div>`;
  }

  if (landing.kind === "taken") {
    return `<div class="pit-land">
      <p class="label">you asked for ${esc(landing.name)}</p>
      <h2>${name} is taken.</h2>
      <p class="pit-copy">Someone else holds ${tld} and has minted this name${
        landing.target ? `, pointing it at <span class="mono">${esc(landing.target)}</span>` : ""
      }. Claim an ending of your own below and you will never have to ask anyone for a name again.</p>
    </div>`;
  }

  if (landing.kind === "buy") {
    const price = esc(String(landing.priceUsd));
    return `<div class="pit-land">
      <p class="label">you asked for ${esc(landing.name)}</p>
      <h2>${name} is free. ${tld} sells names at $${price}.</h2>
      <p class="pit-copy">Buy it and it is yours to point wherever you like — the operator of the ending
        keeps the money, and nobody can take the name back.</p>
      ${req.user ? `
      <form method="post" action="/pit/${esc(landing.tld)}/buy" class="pit-row">
        ${csrfInput(req)}
        <input type="hidden" name="label" value="${esc(landing.label)}">
        <span class="mono acid">${esc(landing.name)}</span>
        <button class="btn acid" type="submit">Buy for $${price}</button>
      </form>`
      : `<p class="pit-copy">Sign in with your moshcode account to buy it — the same login the CLI uses.</p>
         <p><a class="btn acid" href="/">Sign in →</a></p>`}
    </div>`;
  }

  // not-for-sale: the name is free, but the operator has not put a price on
  // names under their ending, and `quoteName` refuses without one. Saying so
  // beats a checkout button that dead-ends.
  return `<div class="pit-land">
    <p class="label">you asked for ${esc(landing.name)}</p>
    <h2>${name} is free, but ${tld} is not selling.</h2>
    <p class="pit-copy">Whoever holds the ending has not put a price on names under it. Claim an ending
      of your own below — or take the same label under one that is selling.</p>
  </div>`;
};

// The bulk-publish page. Kept apart from PIT_CSS because only one page loads it.
const PUBLISH_CSS = `
.pub-form{display:flex;flex-direction:column;gap:12px;margin:18px 0 8px;max-width:56ch}
.pub-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.pub-row>span{min-width:9ch;color:var(--dim)}
.pub-row select,.pub-row input[type=file]{background:var(--surface);border:1px solid var(--line-2);
  border-radius:var(--r);padding:9px 12px;color:inherit;font:inherit;flex:1 1 220px}
.pub-row select:focus,.pub-row input:focus{border-color:var(--acid);outline:none}
.pub-bar{height:12px;background:var(--surface);border:1px solid var(--line-2);border-radius:999px;
  overflow:hidden;margin:20px 0 8px;max-width:56ch}
/* Width is the only thing that animates. A transition on the fill's colour or
   size would lag behind a stream that lands hundreds of items a second. */
.pub-bar-fill{height:100%;width:0;background:var(--acid);transition:width .12s linear}
.pub-stat{color:var(--dim);font-size:.9rem;margin:0 0 10px}
.pub-log{list-style:none;padding:0;margin:0;max-height:34vh;overflow:auto;font-size:.82rem;
  max-width:56ch;border-left:2px solid var(--line-2)}
.pub-log li{padding:3px 10px;color:var(--dim)}
.pub-log li.err{color:#ff0050}
.pub-log li.ok{color:var(--acid)}
`;

const PIT_CSS = `
.pit-form{display:flex;gap:10px;flex-wrap:wrap;align-items:stretch;margin:18px 0 8px}
.pit-field{display:flex;align-items:center;gap:2px;background:var(--surface);border:1px solid var(--line-2);
  border-radius:var(--r);padding:0 14px;min-width:240px;flex:1 1 240px}
.pit-field:focus-within{border-color:var(--acid)}
.pit-dot{font-family:var(--mono);color:var(--acid);font-size:1.2rem}
.pit-field input{flex:1;background:transparent;border:0;outline:0;color:var(--text);
  font-family:var(--mono);font-size:1.2rem;padding:13px 0}
.pit-field input::placeholder{color:var(--faint)}
.pit-tld{border:1px solid var(--line);border-radius:var(--r);background:var(--surface);padding:14px 16px;margin-bottom:10px}
.pit-tld h3{font-family:var(--mono);font-size:1.1rem;text-transform:none}
.pit-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}
.pit-row input{background:var(--bg-tint);border:1px solid var(--line-2);border-radius:8px;color:var(--text);
  font-family:var(--mono);font-size:.82rem;padding:8px 10px;min-width:120px}
.pit-names{margin-top:12px;padding-top:10px;border-top:1px dashed var(--line)}
.pit-name{background:var(--bg-tint);border-radius:8px;padding:6px 10px;margin-bottom:6px}
.pit-name .mono{min-width:150px}
.pit-feed-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;flex-basis:100%;
  margin-top:6px;padding-top:6px;border-top:1px dashed var(--line)}
.pit-feed-row input{flex:1 1 220px}
.pit-feed-row select{width:auto;padding:8px 10px;font-size:.78rem;background:var(--bg-tint);
  border:1px solid var(--line-2);border-radius:8px}
.pit-forsale{border-color:color-mix(in srgb,var(--acid) 35%,var(--line))}
.pit-tab .count{font-size:.68rem;color:var(--faint);margin-left:6px}
.pit-tab.on .count{color:var(--acid)}
/* The one claim worth making above the fold, so it reads as a fact about the
   namespace rather than as a banner. Bordered on one side only — a full box
   here would sit next to the error and success boxes and be mistaken for one. */
.pit-forever{border-left:2px solid var(--acid);padding:2px 0 2px 14px;margin:18px 0 0;max-width:62ch}
.pit-forever b{color:var(--acid);font-weight:600}
.pit-forever .mono{color:var(--acid)}
.pit-msg{border-radius:8px;padding:10px 14px;margin:14px 0;font-family:var(--mono);font-size:.84rem}
.pit-msg.err{border:1px solid var(--danger);color:var(--danger)}
.pit-msg.ok{border:1px solid var(--acid);color:var(--acid)}
/* A failure stated inline, next to the thing that failed, rather than in the
   banner at the top — the contact tab can have one row broken and the rest fine. */
.pit-fail{color:var(--danger)}
/* The offer form stacks its two rows rather than wrapping into one long line:
   it carries six fields on a page that is mostly read on a phone. */
.pit-offer{margin:10px 0 0}
.pit-offer .pit-row{margin:8px 0 0;flex-wrap:wrap}
.pit-defaults{display:flex;gap:12px;flex-wrap:wrap;margin:10px 0 4px}
.pit-defaults label{display:flex;align-items:center;gap:6px;font-family:var(--mono);
  font-size:.72rem;letter-spacing:.06em;color:var(--dim);white-space:nowrap}
.pit-defaults input{width:11ch;padding:7px 9px;font-size:.78rem}
.pit-buy{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:16px 0 4px;
  padding:14px;border:1px solid var(--line);border-radius:8px;background:var(--bg)}
.pit-dir{list-style:none;padding:0;margin:10px 0;display:grid;gap:4px}
.pit-dir li{font-size:.82rem}
.pit-dir-row{line-height:2;max-width:70ch}
.pit-dir-row a{color:var(--dim);text-decoration:none}
.pit-dir-row a:hover{color:var(--acid)}
.pit-bulk{margin:0 0 18px;max-width:62ch}
.pit-bulk summary{font-family:var(--mono);font-size:.74rem;letter-spacing:.08em;color:var(--dim);cursor:pointer;padding:6px 0}
.pit-bulk summary:hover{color:var(--acid)}
.pit-bulk textarea{width:100%;box-sizing:border-box;background:var(--bg);color:var(--text);
  border:1px solid var(--line);border-radius:6px;padding:10px 12px;font-family:var(--mono);
  font-size:.8rem;line-height:1.55;resize:vertical;min-height:9em}
.pit-bulk textarea:focus{outline:none;border-color:var(--acid)}
.pit-tabs{display:flex;gap:4px;margin:22px 0 26px;border-bottom:1px solid var(--line)}
.pit-filter{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 16px}
.pit-filter input[name=q]{flex:1;min-width:220px}
.pit-hits{display:flex;flex-direction:column;gap:2px;margin:0 0 18px}
.pit-hit{display:flex;justify-content:space-between;gap:12px;padding:7px 10px;border:1px solid var(--line);border-radius:6px;text-decoration:none;font-size:.78rem}
.pit-hit:hover{border-color:var(--acid)}
.pit-pager{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:22px 0 4px;font-size:.72rem}
.pit-pager .btn[aria-disabled]{opacity:.4;pointer-events:none}
.pit-tab{font-family:var(--mono);font-size:.76rem;letter-spacing:.12em;text-transform:uppercase;color:var(--dim);
  padding:11px 15px;border-bottom:2px solid transparent;margin-bottom:-1px}
.pit-tab:hover{color:var(--text)}
.pit-tab.on{color:var(--acid);border-bottom-color:var(--acid)}
.pit-addrs{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 12px;padding:0;list-style:none}
.pit-addrs li{background:var(--surface);border:1px solid var(--line);border-left:3px solid var(--acid);
  border-radius:var(--r);padding:12px 16px;display:flex;flex-direction:column;gap:3px}
/* The address is what people copy, so it gets the size and the contrast. */
.pit-addrs .ip{font-family:var(--mono);font-size:1.2rem;color:var(--acid);user-select:all}
.pit-addrs .host{font-family:var(--mono);font-size:.7rem;color:var(--faint)}
.pit-pre{background:var(--bg-tint);border:1px solid var(--line);border-left:3px solid var(--acid);border-radius:var(--r);
  padding:14px 16px;overflow-x:auto;font-family:var(--mono);font-size:.8rem;line-height:1.75;color:var(--text);margin:14px 0}
.pit-steps{margin:0;padding-left:20px;line-height:1.8;max-width:66ch}
.pit-steps li{margin-bottom:10px}
.pit-steps code,.pit-copy code{font-family:var(--mono);color:var(--acid);font-size:.86em}
.pit-copy{max-width:66ch;color:var(--dim)}
.pit-land{border:1px solid var(--line-2);border-left:3px solid var(--acid);border-radius:var(--r);
  background:linear-gradient(180deg,var(--surface),var(--bg-tint));padding:20px 22px;margin:0 0 26px}
.pit-land h2{font-size:1.35rem;text-transform:none;margin:6px 0 10px}
.pit-land .pit-form,.pit-land .pit-row{margin-bottom:0}

/* ---- DNS Records ---- */
/* A zone is a table, and the reason to draw it as one is scanning: an owner
   checking a name reads down the type column, not across four labelled fields
   per row. It stays a table on a phone by scrolling in its own box rather than
   collapsing to cards -- a wrapped record is a record you cannot compare. */
.pit-zone{width:100%;border-collapse:collapse;font-family:var(--mono);font-size:.8rem;margin:8px 0 0}
.pit-zone th{text-align:left;font-size:.66rem;letter-spacing:.12em;text-transform:uppercase;
  color:var(--faint);font-weight:400;padding:0 10px 6px 0;white-space:nowrap}
.pit-zone td{padding:7px 10px 7px 0;border-top:1px solid var(--line);vertical-align:middle}
.pit-zone tr:first-child td{border-top:1px solid var(--line-2)}
.pit-zone .rtype{color:var(--acid);white-space:nowrap}
/* The value is the long one and the only one worth selecting whole. */
.pit-zone .rvalue{word-break:break-all;user-select:all;min-width:22ch}
.pit-zone .rnum{color:var(--dim);text-align:right;white-space:nowrap;font-size:.74rem}
.pit-zone .ract{text-align:right;width:1%;white-space:nowrap}
.pit-zone form{display:inline}
.pit-scroll{overflow-x:auto}
.pit-rec{border:1px solid var(--line);border-radius:var(--r);background:var(--surface);padding:14px 16px;margin-bottom:10px}
.pit-rec.empty{border-style:dashed}
.pit-rec h3{font-family:var(--mono);font-size:1rem;text-transform:none;margin:0}
.pit-rec-head{display:flex;gap:12px;align-items:baseline;justify-content:space-between;flex-wrap:wrap}
.pit-rec-add{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px;padding-top:10px;
  border-top:1px dashed var(--line)}
.pit-rec-add select,.pit-rec-add input{background:var(--bg-tint);border:1px solid var(--line-2);border-radius:8px;
  color:var(--text);font-family:var(--mono);font-size:.82rem;padding:8px 10px}
.pit-rec-add select:focus,.pit-rec-add input:focus{outline:none;border-color:var(--acid)}
.pit-rec-add .value{flex:1 1 22ch;min-width:16ch}
.pit-rec-add .ttl,.pit-rec-add .prio{width:9ch}
/* Priority belongs to MX alone. Hidden by script for the other three; without
   the script it stays visible and labelled, which is honest rather than broken. */
.pit-rec-add [data-prio][hidden]{display:none}
.pit-hint{font-family:var(--mono);font-size:.7rem;color:var(--faint);margin:6px 0 0;max-width:66ch}
.pit-btn-x{background:transparent;border:1px solid var(--line-2);border-radius:6px;color:var(--dim);
  font-family:var(--mono);font-size:.7rem;padding:5px 9px;cursor:pointer}
.pit-btn-x:hover{border-color:var(--danger);color:var(--danger)}
.pit-empty{font-family:var(--mono);font-size:.74rem;color:var(--faint);margin:10px 0 0}
.pit-c0{margin-top:12px;padding-top:10px;border-top:1px dashed var(--line)}
.pit-c0 .pit-rec-add{margin-top:8px;padding-top:0;border-top:0}
.pit-c0-on{font-family:var(--mono);font-size:.82rem;margin:0;word-break:break-all}`;

/**
 * The tab strip: the endings you hold, the ones you can buy from, and how to
 * reach any of them from a machine. One strip rather than tabs inside tabs --
 * these are three views of the same namespace, and a link buried in a paragraph
 * is not how anyone finds the last one.
 *
 * `counts` is omitted on /pit/dns, which does not load the registry.
 */
const pitTabs = (active, counts = null, query = "") => {
  // Switching tabs keeps the filter: having typed `def*` once, being handed the
  // unfiltered other half is the surprising outcome, not the helpful one.
  const q = query ? `&q=${encodeURIComponent(query)}` : "";
  return `
<nav class="pit-tabs">
  <a class="pit-tab${active === "yours" ? " on" : ""}" href="/pit?tab=yours${q}">Yours${
    counts?.yours === undefined ? "" : `<span class="count">${counts.yours}</span>`}</a>
  <a class="pit-tab${active === "theirs" ? " on" : ""}" href="/pit?tab=theirs${q}">Theirs${
    counts?.theirs === undefined ? "" : `<span class="count">${counts.theirs}${counts.forSale ? ` · ${counts.forSale} for sale` : ""}</span>`}</a>
  <a class="pit-tab${active === "records" ? " on" : ""}" href="/pit/records${query ? `?q=${encodeURIComponent(query)}` : ""}">DNS Records${
    counts?.records === undefined ? "" : `<span class="count">${counts.records}</span>`}</a>
  <a class="pit-tab${active === "offers" ? " on" : ""}" href="/pit/offers">Offers${
    counts?.offers === undefined ? "" : `<span class="count">${counts.offers}</span>`}</a>
  <a class="pit-tab${active === "contact" ? " on" : ""}" href="/pit/contact">Contact</a>
  <a class="pit-tab${active === "publish" ? " on" : ""}" href="/pit/publish">Bulk publish</a>
  <a class="pit-tab${active === "dns" ? " on" : ""}" href="/pit/dns">Use it (DNS)</a>
</nav>`;
};

/**
 * The filter box.
 *
 * A real GET form, so it works with the script blocked, on a browser that never
 * ran it, and in a bookmark. The script below upgrades it to filter as you
 * type; everything it does, submitting the form also does, just with a page
 * load in the middle.
 */
const filterBox = (tab, query, scope) => `
<form class="pit-filter" method="get" action="/pit" role="search" data-pit-filter data-scope="${esc(scope)}">
  <input type="hidden" name="tab" value="${esc(tab)}">
  <input name="q" value="${esc(query)}" autocomplete="off" spellcheck="false"
         placeholder="filter endings — eggs, .def*" aria-label="Filter endings"
         data-pit-filter-input>
  <button class="btn" type="submit">Filter</button>
  ${query ? `<a class="btn" href="/pit?tab=${esc(tab)}">Clear</a>` : ""}
  <span class="mono faint" style="font-size:.7rem">
    <code>eggs</code> anywhere in the name · <code>def*</code> starts with
  </span>
</form>
<div class="pit-hits" data-pit-hits hidden></div>`;

/**
 * The live half of the filter.
 *
 * Deliberately small, and the only script this page carries -- /pit locked
 * browsers up once already and it managed that with no JavaScript at all, so
 * the bar for adding some is that it makes the DOM smaller rather than larger.
 * This does: it answers "which endings match" in a dozen rows instead of a page
 * load.
 *
 * Debounced at 200ms, and the in-flight request is aborted when the next
 * keystroke lands. Without the abort a slow answer for `de` can arrive after
 * the fast one for `def*` and overwrite it, so the list flickers back to a
 * query nobody is typing any more.
 *
 * Plain ES5-ish JS with no template literals: it is embedded in a template
 * literal, and a backtick in here would end the string it lives in.
 */
const PIT_FILTER_JS = String.raw`
(function () {
  var form = document.querySelector('[data-pit-filter]');
  var input = document.querySelector('[data-pit-filter-input]');
  var out = document.querySelector('[data-pit-hits]');
  if (!form || !input || !out) return;

  var scope = form.getAttribute('data-scope') || 'all';
  var DEBOUNCE_MS = 200;
  var timer = null, inflight = null, rendered = null;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function hide() { out.hidden = true; out.innerHTML = ''; rendered = null; }

  function row(t) {
    // Yours opens on its own; anybody else's filters Theirs down to it, which
    // is the panel that carries the buy form.
    var href = t.mine
      ? '/pit?tld=' + encodeURIComponent(t.tld)
      : '/pit?tab=theirs&q=' + encodeURIComponent(t.tld);
    var note = t.mine
      ? t.name_count + (t.name_count === 1 ? ' name' : ' names')
      : (t.price_usd === null || t.price_usd === undefined ? 'not for sale' : '$' + t.price_usd + ' a name');
    var alias = t.alias_of ? '<span class="faint"> to .' + esc(t.alias_of) + '</span>' : '';
    return '<a class="pit-hit" href="' + href + '">' +
      '<span class="mono acid">.' + esc(t.tld) + alias + '</span>' +
      '<span class="mono faint">' + esc(note) + '</span></a>';
  }

  function render(data) {
    var tlds = data.tlds || [];
    if (!tlds.length) {
      out.innerHTML = '<p class="mono faint" style="margin:0;font-size:.72rem">nothing here matches ' +
        esc(data.query) + '</p>';
      out.hidden = false;
      return;
    }
    var more = data.total > tlds.length
      ? '<p class="mono faint" style="margin:8px 0 0;font-size:.72rem">' + tlds.length + ' of ' +
        data.total + ' shown - press Enter for all of them</p>'
      : '';
    out.innerHTML = tlds.map(row).join('') + more;
    out.hidden = false;
  }

  function run() {
    var q = input.value.trim();
    if (!q) { hide(); return; }
    if (q === rendered) return;
    if (inflight) inflight.abort();
    var ctl = new AbortController();
    inflight = ctl;
    fetch('/api/moshpit/tlds?limit=12&scope=' + encodeURIComponent(scope) + '&q=' + encodeURIComponent(q),
      { signal: ctl.signal, headers: { accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (ctl.signal.aborted || !data) return;
        rendered = q;
        render(data);
      })
      .catch(function () { /* aborted, or offline: leave the last answer up */ });
  }

  function schedule() { clearTimeout(timer); timer = setTimeout(run, DEBOUNCE_MS); }

  input.addEventListener('keyup', schedule);
  input.addEventListener('input', schedule);   // paste and IME never fire keyup
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { input.value = ''; hide(); }
  });
})();
`;

const forSale = (t) => t.price_usd !== null && t.price_usd !== undefined;

/**
 * How much of the namespace one page may draw.
 *
 * /pit ships no script at all, and it still locked browsers up: the page grew
 * as endings x names-under-them, and neither end was bounded. Every name is a
 * form with a CSRF field, two inputs and two buttons, so an account holding 50
 * endings with 100 names each rendered 3 MiB of HTML and 36k elements. Nothing
 * has to be slow for that to jam -- it is the DOM, and the sticky blurred app
 * bar repainting over it on every scroll frame.
 *
 * So the page shows a window and says what it is not showing. `?tld=` opens one
 * ending in full, which is also where the "show all N" links go -- and where
 * TronBrowser's `mosh.<tld>` already pointed, on a page that until now ignored
 * the parameter and drew everything anyway.
 */
const TLDS_PER_PAGE = 20;
const NAMES_PER_TLD = 10;
const NAMES_FOCUSED = 250;

/** `?page=` as a 1-based page number; anything unreadable is page 1. */
const pageParam = (value) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 1 ? n : 1;
};

/** Prev/next for a window into `total` rows, or nothing when it all fits. */
const pager = ({ page, total, perPage, href }) => {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (pages <= 1) return "";
  const link = (n, label) => `<a class="btn" href="${href(n)}">${label}</a>`;
  return `<nav class="pit-pager">
    ${page > 1 ? link(page - 1, "← Newer") : `<span class="btn faint" aria-disabled="true">← Newer</span>`}
    <span class="mono faint">page ${page} of ${pages} · ${total} endings</span>
    ${page < pages ? link(page + 1, "Older →") : `<span class="btn faint" aria-disabled="true">Older →</span>`}
  </nav>`;
};

/**
 * What to put in "points at", and what has to be listening at the other end.
 *
 * This sits next to the field rather than on a docs page because the field is
 * a bare text input whose one hint is a placeholder, and the thing it wants —
 * an address that a web server is already virtual-hosting the name on — is not
 * guessable from "points at…". Collapsed by default: the answer is three lines
 * once you know it, and this list is only in the way afterwards.
 */
function hostingHelp() {
  return `<details class="pit-bulk">
  <summary>how do I host a site at a name I hold?</summary>
  <ol class="pit-steps dim">
    <li><strong>Put your server's IPv6 address in "points at".</strong> Just the address —
      <code>2606:4700:4700::1111</code>. IPv4 literals are refused: an A record on a small host
      is usually leased or NATed and goes stale without telling anyone. A hostname
      (<code>box.example.com</code>) works too.</li>
    <li><strong>Turn the resolver on, on any machine that should reach the name:</strong>
      <code>sudo moshcode dns enable</code>. Moshpit endings are not in the public DNS root, so
      nothing resolves them until this is running — it answers <code>AAAA</code> for your names
      out of the registry and leaves every other lookup alone.</li>
    <li><strong>Serve the name on that address, port 80.</strong> The browser connects straight to
      your box and sends <code>Host: name.ending</code> — nothing proxies, nothing redirects, so
      your web server needs a block that answers to the name.</li>
  </ol>
  <p class="pit-copy" style="font-size:.84rem">Caddy — the <code>http://</code> is required, not a
    typo: no public CA will issue a certificate for an ending that is not in the DNS root, so
    automatic HTTPS has to stay off.</p>
  <div class="pit-pre">http://seo.rank {
    root * /var/www/seo.rank
    file_server
}</div>
  <p class="pit-copy" style="font-size:.84rem">nginx:</p>
  <div class="pit-pre">server {
    listen [::]:80;
    server_name seo.rank;
    root /var/www/seo.rank;
}</div>
  <p class="pit-copy" style="font-size:.84rem">Or skip the typing —
    <code>moshcode template install bun-caddy-sqlite</code> writes the Caddyfile, the systemd
    units and a Bun + SQLite service already wired up this way.
    <code>moshcode template list</code> shows what there is.</p>
  <p class="pit-copy" style="font-size:.84rem">No server, or no time? <a class="acid" href="${BUILD_URL}">We build the
    app and host it for you</a> — $${BUILD_PRICE_USD} to build, then $${HOSTING_PRICE_USD} a month.</p>
  <p class="pit-copy" style="font-size:.84rem">Check it with <code>moshcode dns resolve seo.rank</code>,
    then <code>curl -6 http://seo.rank/</code>. A port other than 80 only works in the
    <code>/n/</code> view — DNS carries an address and has nowhere to put a port, so the browser
    goes to 80 whatever the target says.</p>
</details>`;
}

/**
 * What the feed field is for.
 *
 * Sits beside the hosting steps because it is the answer for everyone those
 * steps do not fit: the three of them assume you have a machine, and most
 * people claiming a name have something to publish and nothing to publish it
 * from. Kept short — the whole feature is "paste the URL you already have".
 */
function feedHelp() {
  return `<details class="pit-bulk">
  <summary>I don't run a server — can a name still be a site?</summary>
  <p class="pit-copy" style="font-size:.84rem">Yes. Paste an RSS or Atom URL into the
    <strong>feed</strong> box on any name you hold and the pit draws the site for you — the name's
    page becomes your posts or your episodes, hosted nowhere, updated whenever your feed is.</p>
  <ul class="pit-steps dim">
    <li><strong>A blog feed</strong> renders as posts: date, headline, the opening lines, and a link
      out to the real article. Anything that emits RSS works — a static site generator, Substack,
      Ghost, WordPress, a Mastodon account's <code>.rss</code>.</li>
    <li><strong>A podcast feed</strong> renders as episodes, with cover art and a player on each one,
      so the name is somewhere people can actually listen rather than a page of links. Paste the
      same URL your show is submitted to Apple and Spotify with.</li>
    <li><strong>auto / blog / podcast</strong> picks the layout. Auto looks at whether the entries
      carry audio, which is right nearly always — set it by hand when it is not.</li>
  </ul>
  <p class="pit-copy" style="font-size:.84rem">A name that has <em>both</em> a target and a feed
    serves the target: a server you have stood up beats a page we drew. Clear the target and the
    feed takes over, which also makes the feed a soft landing for a site that has gone down.</p>
  <p class="pit-copy" style="font-size:.84rem">The feed is fetched by the pit and cached for a few
    minutes, so a name that gets linked somewhere busy does not turn into traffic on your feed
    host.</p>
</details>`;
}

/**
 * How to publish to a name without opening this page again.
 *
 * The feature is an API before it is a screen — the whole point is that
 * whatever already produces the thing being published can post it — so what
 * belongs beside the field is the call, not a description of one.
 */
function publishHelp() {
  return `<details class="pit-bulk">
  <summary>how do I publish posts to a name from a script?</summary>
  <p class="pit-copy" style="font-size:.84rem">One endpoint, one call. It takes your existing
    moshcode API key as a bearer token, and it <strong>upserts on the slug</strong> — so a webhook
    that fires twice updates one post rather than making two.</p>
  <div class="pit-pre">curl -X POST ${esc(config.pitOrigin)}/api/moshpit/sites/blue.eggs/content \\
  -H "authorization: Bearer $MOSHCODE_API_KEY" \\
  -H "content-type: application/json" \\
  -d '{"kind":"link","title":"Worth reading","url":"https://example.com/post"}'</div>
  <ul class="pit-steps dim">
    <li><strong>kind</strong> is one of <code>${CONTENT_KINDS.join("</code>, <code>")}</code> —
      <code>section</code> and <code>page</code> are the nav, the rest are posts.</li>
    <li><strong>slug</strong> is the URL and the identity. Leave it out and one is made from the
      title; send it to update something you posted before.</li>
    <li><strong>published_at</strong> takes epoch seconds, milliseconds or a date string. Send
      <code>null</code> for a draft — written, addressable by you, absent from the site.</li>
    <li>Post an <strong>array</strong> to publish up to 50 at once. Each item reports its own
      outcome, so one bad entry does not discard the good ones.</li>
    <li><code>PUT</code> and <code>DELETE</code> the same path plus <code>/&lt;slug&gt;</code> to
      replace or take one down. <code>GET</code> it to read the site back out.</li>
  </ul>
  <p class="pit-copy" style="font-size:.84rem">A name that publishes anything serves its site at
    <code>/n/&lt;name&gt;</code>, with sections and pages as the nav and each post at
    <code>/n/&lt;name&gt;/&lt;slug&gt;</code>. Publish a <code>page</code> with the slug
    <code>home</code> to give the site a title and a tagline.</p>
  <p class="pit-copy" style="font-size:.84rem">Order of precedence for a name:
    <strong>target</strong> (your server) → <strong>posts published here</strong> →
    <strong>feed</strong> → the ending's directory.</p>
</details>`;
}

moshpitRouter.get("/pit", async (req, res) => {
  // An unknown ?tab= falls back to Yours rather than rendering an empty page.
  const tab = req.query.tab === "theirs" ? "theirs" : "yours";
  const pageNo = pageParam(req.query.page);

  // `?tld=` opens a single ending in full. Only meaningful for one you hold --
  // Theirs is one row per ending and has nothing to expand.
  const wanted = normalizeTld(req.query.tld) || null;
  const focused = tab === "yours" && req.user && wanted
    ? await getTld(wanted).then((t) => (t && t.user_id === req.user.id ? t : null))
    : null;

  // `?q=` filters the panel. The live filter is a script talking to the JSON
  // API, but the query still belongs in the URL: without it the filter would be
  // unbookmarkable, unshareable, and gone the moment the script failed to load.
  const filter = tldQuery(req.query.q);
  const offset = (pageNo - 1) * TLDS_PER_PAGE;
  const window = { limit: TLDS_PER_PAGE, offset };
  const search = (scope) => searchTlds(filter.like, { scope, userId: req.user?.id ?? null, exact: filter.exact, ...window });
  const searchTotal = (scope) => countSearchTlds(filter.like, { scope, userId: req.user?.id ?? null });

  const [theirs, theirsTotal, mine, mineTotal, bal] = await Promise.all([
    tab !== "theirs" ? []
      : filter ? search("theirs")
      : listTldsNotOwnedBy(req.user?.id ?? null, window),
    filter ? searchTotal("theirs") : countTldsNotOwnedBy(req.user?.id ?? null),
    !req.user || focused ? []
      : filter ? search("mine")
      : listTldsForUser(req.user.id, window),
    req.user ? (filter ? searchTotal("mine") : countTldsForUser(req.user.id)) : 0,
    req.user ? balance(req.user.id) : 0,
  ]);
  const shown = focused ? [focused] : mine;
  const qs = filter ? `&q=${encodeURIComponent(filter.query)}` : "";

  // `?name=mosh.whatever` — somebody typed a Moshpit name and ended up here
  // instead of at a site. Work out what they can actually do about it.
  const asked = parseMoshpitName(req.query.name);
  let landing = { kind: "none" };
  if (asked) {
    // With the price: a stranger can buy a name under an ending that is listed
    // for sale (#127), so the card has to know whether this one is.
    const owner = await getTldWithPrice(asked.tld);
    const entry = owner ? await getName(asked.tld, asked.label) : null;
    landing = landingFor(req.query.name, {
      tldOwned: Boolean(owner),
      ownedByViewer: Boolean(owner && req.user && owner.user_id === req.user.id),
      nameRegistered: Boolean(entry),
      target: entry?.target ?? null,
      priceUsd: owner?.price_usd ?? null,
    });
  }

  const forSaleCount = await countTldsNotOwnedBy(req.user?.id ?? null, { forSale: true });

  // Per-TLD detail is only needed by the endings actually on screen, and only
  // Yours has any: Theirs is one row per ending. That is the whole fix -- this
  // used to run one listNames per ending the account held, however many that
  // was, and then render every row it got back.
  const exemptions = new Map();
  const names = new Map();
  const nameTotals = new Map();
  const published = new Map();
  if (tab === "yours") {
    // Exemptions are only meaningful for a TLD that points somewhere.
    await Promise.all(shown.filter((t) => t.alias_of).map(async (t) => exemptions.set(t.tld, await listExempt(t.tld))));
    await Promise.all(shown.map(async (t) => {
      names.set(t.tld, await listNames(t.tld, focused ? NAMES_FOCUSED : NAMES_PER_TLD));
      nameTotals.set(t.tld, await countNames(t.tld));
    }));
    // How much each name publishes here, in one query rather than one per row.
    const drawn = [...names.values()].flat();
    for (const [key, count] of await countContentForNames(drawn)) published.set(key, count);
  }

  const msg = req.query.err ? `<p class="pit-msg err">${esc(req.query.err)}</p>`
    : req.query.ok ? `<p class="pit-msg ok">${esc(req.query.ok)}</p>` : "";

  const mineHtml = !req.user
    ? `<p class="dim">Sign in with your moshcode account to claim one — the same login the CLI uses.</p>
       <p><a class="btn acid" href="/">Sign in →</a></p>`
    : shown.length
      ? shown.map((t) => `
        <div class="pit-tld">
          <h3 class="acid">.${esc(t.tld)}</h3>
          <div class="mono faint" style="font-size:.72rem">
            ${t.alias_of ? `points at <span class="acid">.${esc(t.alias_of)}</span>` : "stands on its own"}
            · ${nameTotals.get(t.tld) ?? 0} name${(nameTotals.get(t.tld) ?? 0) === 1 ? "" : "s"}
          </div>
          <div class="pit-names">
            ${(names.get(t.tld) || []).length
              ? (names.get(t.tld) || []).map((n) => `
                <form method="post" action="/pit/${esc(t.tld)}/names" class="pit-row pit-name">
                  ${csrfInput(req)}
                  <input type="hidden" name="label" value="${esc(n.label)}">
                  <span class="mono acid">${esc(n.label)}.${esc(t.tld)}</span>
                  <input name="target" placeholder="points at… (IPv6 or hostname)" value="${esc(n.target || "")}" autocomplete="off">
                  <button class="btn" type="submit" name="retarget" value="1">Save</button>
                  <button class="btn" type="submit" name="release" value="1">Release</button>
                  <span class="pit-feed-row">
                    <input name="feed" placeholder="…or a feed (RSS/Atom URL)" value="${esc(n.feed_url || "")}" autocomplete="off">
                    <select name="feed_kind" aria-label="how to draw ${esc(n.label)}.${esc(t.tld)}">
                      <option value=""${n.feed_kind ? "" : " selected"}>auto</option>
                      ${FEED_KINDS.map((k) =>
                        `<option value="${k}"${n.feed_kind === k ? " selected" : ""}>${k}</option>`).join("")}
                    </select>
                    <button class="btn" type="submit" name="refeed" value="1">Save feed</button>
                    ${n.feed_url && !n.target
                      ? `<a class="btn" href="/n/${esc(n.label)}.${esc(t.tld)}">View →</a>`
                      : n.feed_url
                        ? `<span class="mono faint" style="font-size:.68rem">the target wins — clear it to serve this feed</span>`
                        : ""}
                    ${published.get(`${n.label}.${t.tld}`)
                      ? `<a class="mono acid" style="font-size:.68rem" href="/n/${esc(n.label)}.${esc(t.tld)}"
                          >${published.get(`${n.label}.${t.tld}`)} published here →</a>`
                      : ""}
                  </span>
                </form>`).join("")
              : `<p class="mono faint" style="font-size:.72rem;margin:6px 0">no names under .${esc(t.tld)} yet</p>`}
            ${(nameTotals.get(t.tld) ?? 0) > (names.get(t.tld) || []).length ? `
            <p class="mono faint" style="font-size:.72rem;margin:6px 0">
              ${(names.get(t.tld) || []).length} of ${nameTotals.get(t.tld)} shown${focused
                ? ` — this ending holds more than the ${NAMES_FOCUSED} a page will draw`
                : ` · <a class="acid" href="/pit?tld=${encodeURIComponent(t.tld)}">open .${esc(t.tld)} on its own →</a>`}
            </p>` : ""}
            <form method="post" action="/pit/${esc(t.tld)}/names" class="pit-row">
              ${csrfInput(req)}
              <input name="label" placeholder="new name" autocomplete="off" required>
              <span class="mono faint">.${esc(t.tld)}</span>
              <input name="target" placeholder="points at… (IPv6 or hostname, optional)" autocomplete="off">
              <input name="feed" placeholder="…or a feed URL (optional)" autocomplete="off">
              <button class="btn acid" type="submit">Add name</button>
            </form>
          </div>
          <form method="post" action="/pit/${esc(t.tld)}/alias" class="pit-row">
            ${csrfInput(req)}
            <input name="to" placeholder="point at .tld" value="${esc(t.alias_of || "")}" autocomplete="off">
            <button class="btn" type="submit">${t.alias_of ? "Repoint" : "Point"}</button>
            ${t.alias_of ? `<button class="btn" type="submit" name="clear" value="1">Unpoint</button>` : ""}
          </form>
          ${t.alias_of ? `
          <form method="post" action="/pit/${esc(t.tld)}/exempt" class="pit-row">
            ${csrfInput(req)}
            <input name="label" placeholder="name to hold back" autocomplete="off">
            <button class="btn" type="submit">Exempt</button>
            <span class="mono faint" style="font-size:.72rem">${
              (exemptions.get(t.tld) || []).map((l) => `${esc(l)}.${esc(t.tld)}`).join(" · ") || "none held back"
            }</span>
          </form>` : ""}
          <form method="post" action="/pit/${esc(t.tld)}/price" class="pit-row">
            ${csrfInput(req)}
            <span class="mono faint" style="font-size:.72rem">sell names for $</span>
            <input name="price_usd" inputmode="decimal" placeholder="0.00"
                   value="${t.price_usd === null || t.price_usd === undefined ? "" : esc(String(t.price_usd))}"
                   autocomplete="off" style="min-width:90px">
            <button class="btn" type="submit">${forSale(t) ? "Update price" : "List for sale"}</button>
            ${forSale(t) ? `<button class="btn" type="submit" name="unlist" value="1">Unlist</button>` : ""}
            <span class="mono ${forSale(t) ? "acid" : "faint"}" style="font-size:.72rem">${
              forSale(t) ? `anyone can buy a name under .${esc(t.tld)}` : "closed — only you can mint here"
            }</span>
          </form>
        </div>`).join("")
      : `<p class="dim">You don't hold a TLD yet. Claim one above.</p>`;

  // Sorted so the ones you can actually act on come first.
  const theirsHtml = theirs.length
    ? theirs.map((t) => `
      <div class="pit-tld${forSale(t) ? " pit-forsale" : ""}">
        <div class="pit-row" style="margin:0;justify-content:space-between">
          <h3 class="${forSale(t) ? "acid" : "dim"}" style="font-family:var(--mono);font-size:1.05rem;text-transform:none">
            .${esc(t.tld)}${t.alias_of ? `<span class="faint"> → .${esc(t.alias_of)}</span>` : ""}
          </h3>
          <span class="pill${forSale(t) ? " on" : ""}">${forSale(t) ? `$${esc(String(t.price_usd))} a name` : "not for sale"}</span>
        </div>
        ${forSale(t) ? (req.user ? `
        <form method="post" action="/pit/${esc(t.tld)}/buy" class="pit-row">
          ${csrfInput(req)}
          <input name="label" placeholder="the name you want" autocomplete="off" spellcheck="false" required>
          <span class="mono faint">.${esc(t.tld)}</span>
          <button class="btn acid" type="submit">Buy for $${esc(String(t.price_usd))}</button>
        </form>`
        : `<p class="mono faint" style="font-size:.72rem;margin:8px 0 0"><a class="acid" href="/">Sign in</a> to buy a name here.</p>`)
        : ""}
      </div>`).join("")
    : `<p class="dim">Nobody else holds a TLD yet.</p>`;

  res.type("html").send(page({
    title: "moshcode ▸ the pit",
    head: `<style>${PIT_CSS}${BUILD_PROMO_CSS}</style>`,
    body: `${appBar(req.user, bal, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px">
  <p class="label">the moshpit namespace</p>
  <h1 style="font-size:clamp(2rem,6vw,3.4rem)">Claim <span class="acid">.anything</span></h1>
  <p class="dim" style="max-width:62ch">
    One level deep, first come first served. Hold <span class="mono acid">.eggs</span> and every
    <span class="mono">name.eggs</span> under it is yours. Point a TLD at another one you own and the
    whole namespace follows — <span class="mono">.agentic → .agent</span> makes
    <span class="mono">foo.agentic</span> resolve to <span class="mono">foo.agent</span> — while any name
    you exempt stays exactly where it is.
  </p>
  <p class="pit-forever dim">
    <b>Bought once. Yours for good.</b><br>
    <span class="mono">$${ENDING_PRICE_USD}</span> an ending, <span class="mono">$${CHILD_PRICE_USD}</span> a name —
    paid one time, not every year. Nothing here renews, nothing lapses, and no name you hold can drop
    because an invoice went to an address you stopped reading.
  </p>
  ${landingCard(req, landing)}
  ${msg}
  ${buildPromo({ name: boughtName(req.query.ok) })}
  ${req.user ? claimForm(req) + bulkClaimForm(req) : ""}
  ${pitTabs(tab, { yours: mineTotal, theirs: theirsTotal, forSale: filter ? 0 : forSaleCount }, filter?.query ?? "")}
  ${filterBox(tab, filter?.query ?? "", req.user ? (tab === "theirs" ? "theirs" : "mine") : "all")}

  <section class="pit-panel">
  ${tab === "yours" ? `
    ${focused ? `
    <p class="dim" style="max-width:62ch;margin:0 0 14px">
      <a class="acid" href="/pit">← all ${mineTotal} of your endings</a> · showing
      <span class="mono acid">.${esc(focused.tld)}</span> on its own.
    </p>` : `
    <p class="dim" style="max-width:62ch;margin:0 0 14px">
      Endings you hold. Names under them are yours to mint for nothing — or put a price on the
      ending and let anyone buy one.
    </p>`}
    ${hostingHelp()}
    ${feedHelp()}
    ${publishHelp()}
    ${mineHtml}
    ${focused ? "" : pager({
      page: pageNo, total: mineTotal, perPage: TLDS_PER_PAGE,
      href: (n) => `/pit?tab=yours&page=${n}${qs}`,
    })}
  ` : `
    <p class="dim" style="max-width:62ch;margin:0 0 14px">
      Endings somebody else holds. Where the operator has set a price you can buy a name under it —
      <span class="mono">foo.whatever</span> without owning <span class="mono">.whatever</span>. Paid in crypto
      through CoinPay; the name lands the moment the payment confirms, and it is yours from then on —
      there is no renewal and no expiry date.
    </p>
    ${theirsHtml}
    ${pager({
      page: pageNo, total: theirsTotal, perPage: TLDS_PER_PAGE,
      href: (n) => `/pit?tab=theirs&page=${n}${qs}`,
    })}
  `}
  </section>
</main>${footer}
<script>${PIT_FILTER_JS}</script>`,
  }));
});

/* ---------- the DNS Records tab ---------- */

/**
 * How many names one page of records may draw.
 *
 * Smaller than TLDS_PER_PAGE because each row here is a table of records plus a
 * form, not a line — and /pit already learned once what an unbounded list of
 * forms does to a browser.
 */
const NAMES_PER_RECORDS_PAGE = 25;

/**
 * The filter and page carried through a form post.
 *
 * Without them, publishing a record from a filtered page nine drops you back on
 * an unfiltered page one, hunting for the name you were just looking at. The
 * redirect can only put you back where you were if the form says where that
 * was.
 */
const whereYouWere = ({ q = "", page = 1 } = {}) =>
  `${q ? `<input type="hidden" name="q" value="${esc(q)}">` : ""}${
    page > 1 ? `<input type="hidden" name="page" value="${esc(String(page))}">` : ""}`;

/** The type picker, with the current choice kept across a failed submit. */
const typeSelect = (selected = "AAAA", attrs = "") => `
<select name="type" aria-label="Record type" ${attrs}>
  ${RECORD_TYPES.map((t) => `<option value="${t}"${t === selected ? " selected" : ""}>${t}</option>`).join("")}
</select>`;

/**
 * The row that publishes a record, drawn under every name.
 *
 * Per name rather than one form at the top with a name picker: the question
 * "which name is this record for" is already answered by where the form is, and
 * a picker is one more thing to get wrong on a page whose whole job is getting
 * four fields right.
 */
const addRecordRow = (req, name, ctx, { type = "AAAA", value = "", ttl = "", priority = "" } = {}) => `
<form method="post" action="/pit/records" class="pit-rec-add" data-rec-add>
  ${csrfInput(req)}
  ${whereYouWere(ctx)}
  <input type="hidden" name="name" value="${esc(name)}">
  ${typeSelect(type, "data-rec-type")}
  <input class="value" name="value" value="${esc(value)}" autocomplete="off" spellcheck="false"
         placeholder="${esc(RECORD_HELP[type].hint)}" aria-label="Record value" data-rec-value required>
  <input class="ttl" name="ttl" value="${esc(String(ttl))}" inputmode="numeric" autocomplete="off"
         placeholder="ttl" aria-label="TTL in seconds" title="Seconds. ${MIN_TTL}–${MAX_TTL}, default 300.">
  <span data-prio${type === "MX" ? "" : " hidden"}>
    <input class="prio" name="priority" value="${esc(String(priority))}" inputmode="numeric" autocomplete="off"
           placeholder="prio" aria-label="MX priority" title="Lowest priority wins. 10 if left blank.">
  </span>
  <button class="btn acid" type="submit">Publish</button>
</form>`;

/**
 * One name and everything it publishes.
 *
 * A name with no records still gets its box and its form. The empty state is
 * the one this tab exists for — an owner arrives here precisely because there
 * is nothing published yet — so hiding it behind "names with records" would
 * leave the page blank for exactly the person who came to fill it.
 */
/**
 * The c0mpute half of a name's card: which c0mpute site serves it, and the
 * form that sets or clears it.
 *
 * One field, the site id. The copies of the site live on c0mpute hosting nodes
 * (d1sks), but which nodes is c0mpute's business, not the name's: any c0mpute
 * gateway serves any site, so the id is all the registry needs.
 *
 * Writes through setNameC0mpute, the function behind
 * PUT /api/moshpit/tlds/:tld/names/c0mpute and `moshcode name c0mpute`, so the
 * page cannot drift from the CLI.
 */
const C0MPUTE_GATEWAY = "https://gateway.c0mpute.com";

const c0mputeBlock = (req, label, site, records, ctx) => {
  const edge = c0mputeEdgeHost();
  // What the bridge and the DoH server actually do (src/dns.mjs addressAnswer):
  // an address question is answered from published A/AAAA records first, then a
  // CNAME, and only then by following the target, which is where the edge is.
  // So these records shadow the c0mpute site for every Moshpit resolver.
  const shadowing = records.filter((r) => r.type === "A" || r.type === "AAAA" || r.type === "CNAME");
  const action = `<input type="hidden" name="name" value="${esc(label)}">${csrfInput(req)}${whereYouWere(ctx)}`;
  const status = site
    ? `<p class="pit-c0-on">c0mpute site: <a class="acid mono" href="${C0MPUTE_GATEWAY}/s/${esc(site)}/"
         rel="noopener" target="_blank">${esc(site)}</a> ${
        edge ? `<span class="dim">(served by <span class="mono">${esc(edge)}</span>)</span>`
          : `<span class="dim">(stored; no c0mpute edge is configured, so nothing serves it yet)</span>`}</p>
       <p class="pit-hint">While a c0mpute site is set, the name resolves to
         ${edge ? `<span class="mono">${esc(edge)}</span>` : "the c0mpute edge"}, which holds a Moshpit
         certificate for it and fetches the site from healthy c0mpute gateways. Moshpit resolvers still
         answer an address question from A, AAAA or CNAME records published here before they follow the
         edge, so remove those or visitors reach them instead of the site. MX and TXT records keep working.
         Setting a target with <span class="mono">moshcode name point</span> clears the site.</p>${
        shadowing.length && edge ? `
       <p class="pit-msg err" style="margin:8px 0 0">This name also publishes ${
          [...new Set(shadowing.map((r) => r.type))].join(", ")}: Moshpit resolvers answer with
         ${shadowing.length === 1 ? "that record" : "those records"}, not the c0mpute edge.</p>` : ""}`
    : `<p class="pit-hint">Serve this name from a static site on c0mpute: paste the 20-character site id
         <span class="mono">c0mpute hosting publish</span> printed. The name then resolves to the c0mpute
         edge instead of its stored target.</p>`;
  return `
  <div class="pit-c0" data-c0mpute>
    ${status}
    <form method="post" action="/pit/records/c0mpute" class="pit-rec-add">
      ${action}
      <input class="value" name="site" value="" autocomplete="off" spellcheck="false" required
             pattern="\\s*(?:site=)?[0-9a-fA-F]{20}\\s*|.*/s/[0-9a-fA-F]{20}/?\\s*"
             placeholder="${site ? "another c0mpute site id" : "c0mpute site id, e.g. 53021d6e8d5a0e1aac48"}"
             aria-label="c0mpute site id" title="20 hex characters, as printed by c0mpute hosting publish">
      <button class="btn acid" type="submit">${site ? "Change" : "Save"}</button>
    </form>${site ? `
    <form method="post" action="/pit/records/c0mpute" style="margin-top:6px">
      ${action}
      <input type="hidden" name="site" value="">
      <button class="pit-btn-x" type="submit" aria-label="Stop serving ${esc(label)} from c0mpute">Clear c0mpute site</button>
    </form>` : ""}
  </div>`;
};

const recordCard = (req, name, records, target, ctx) => {
  const label = `${name.label}.${name.tld}`;
  const site = name.c0mpute_site || null;
  // What resolvers are told, not the stored column: a c0mpute site wins over a
  // stored target while an edge is configured, and the card should say where
  // the name actually goes.
  target = effectiveC0mputeTarget({ target, site });
  const rows = records.map((r) => `
    <tr>
      <td class="rtype">${r.type}</td>
      <td class="rvalue">${esc(r.value)}</td>
      <td class="rnum">${r.priority === null ? "—" : r.priority}</td>
      <td class="rnum">${r.ttl}s</td>
      <td class="ract">
        <form method="post" action="/pit/records/delete">
          ${csrfInput(req)}
          ${whereYouWere(ctx)}
          <input type="hidden" name="name" value="${esc(label)}">
          <input type="hidden" name="type" value="${esc(r.type)}">
          <input type="hidden" name="value" value="${esc(r.value)}">
          <button class="pit-btn-x" type="submit" aria-label="Remove this ${r.type} record">Remove</button>
        </form>
      </td>
    </tr>`).join("");

  return `
<div class="pit-rec${records.length || site ? "" : " empty"}">
  <div class="pit-rec-head">
    <h3 class="acid">${esc(label)}</h3>
    <span class="mono faint" style="font-size:.7rem">${
      records.length ? `${records.length} record${records.length === 1 ? "" : "s"}` : "nothing published"
    }${target ? ` · resolves to <span class="acid">${esc(target)}</span>` : " · parked"}</span>
  </div>
  ${records.length ? `
  <div class="pit-scroll">
    <table class="pit-zone">
      <thead><tr><th>type</th><th>value</th><th>prio</th><th>ttl</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
  <details class="pit-bulk" style="margin:10px 0 0">
    <summary>as a zone file</summary>
    <div class="pit-pre">${esc(records.map((r) => zoneLine(label, r)).join("\n"))}</div>
  </details>` : `
  <p class="pit-empty">No records yet — ${site
    ? "none needed, the c0mpute site below serves this name."
    : "an AAAA pointing at the box that serves it is the usual first one."}</p>`}
  ${addRecordRow(req, label, ctx)}
  ${c0mputeBlock(req, label, site, records, ctx)}
</div>`;
};

/**
 * Swap the placeholder to match the chosen type, and hide the priority box for
 * the three types that have no priority.
 *
 * Progressive enhancement, and small enough to stay inline: every field it
 * touches works without it, so a browser that never runs this gets a form with
 * a generic placeholder and one field it should leave alone — not a broken page.
 *
 * Plain ES5-ish, no template literals: it lives inside one.
 */
const RECORDS_JS = String.raw`
(function () {
  var HINTS = __HINTS__;
  var forms = document.querySelectorAll('[data-rec-add]');
  for (var i = 0; i < forms.length; i++) (function (form) {
    var select = form.querySelector('[data-rec-type]');
    var value = form.querySelector('[data-rec-value]');
    var prio = form.querySelector('[data-prio]');
    if (!select || !value) return;
    function sync() {
      var hint = HINTS[select.value];
      if (hint) value.setAttribute('placeholder', hint);
      if (prio) prio.hidden = select.value !== 'MX';
    }
    select.addEventListener('change', sync);
    sync();
  })(forms[i]);
})();
`;

/**
 * GET /pit/records — the records on every name you hold.
 *
 * The tab exists because "points at" was the only thing a name could say, and
 * one address is not a zone: a name that cannot publish a second address, a
 * mail exchanger or a proof-of-ownership string is a name you cannot actually
 * run anything on.
 *
 * Filtered over whole names rather than endings, because the thing an owner is
 * looking for here is a domain — `blue.eggs`, not `.eggs`. Paged for the reason
 * /pit is paged: this draws a table and a form per name.
 */
moshpitRouter.get("/pit/records", async (req, res) => {
  const bal = req.user ? await balance(req.user.id) : 0;
  const filter = nameQuery(req.query.q);
  const pageNo = pageParam(req.query.page);
  const offset = (pageNo - 1) * NAMES_PER_RECORDS_PAGE;

  const [names, total] = req.user
    ? await Promise.all([
      listRecordNames(req.user.id, {
        like: filter?.like ?? null, exact: filter?.exact ?? "",
        limit: NAMES_PER_RECORDS_PAGE, offset,
      }),
      countRecordNames(req.user.id, { like: filter?.like ?? null }),
    ])
    : [[], 0];

  const records = await listRecordsForNames(names);
  const published = names.reduce((n, name) => n + (name.record_count || 0), 0);
  const ctx = { q: filter?.query ?? "", page: pageNo };

  const msg = req.query.err ? `<p class="pit-msg err">${esc(req.query.err)}</p>`
    : req.query.ok ? `<p class="pit-msg ok">${esc(req.query.ok)}</p>` : "";

  const qs = filter ? `&q=${encodeURIComponent(filter.query)}` : "";

  const body = !req.user
    ? `<p class="dim">Sign in to publish records on the names you hold — the same login the CLI uses.</p>
       <p><a class="btn acid" href="/">Sign in →</a></p>`
    : names.length
      ? names.map((n) => recordCard(req, n, records.get(`${n.label}.${n.tld}`) || [], n.target, ctx)).join("")
      : filter
        ? `<p class="dim">No name of yours matches <span class="mono acid">${esc(filter.query)}</span>.
           <a class="acid" href="/pit/records">Show all of them →</a></p>`
        : `<p class="dim">You don't hold a name yet. Names live under an ending —
           <a class="acid" href="/pit">claim one in the pit</a>, then mint a name under it and it appears here.</p>`;

  res.type("html").send(page({
    title: "moshcode ▸ the pit ▸ dns records",
    head: `<style>${PIT_CSS}</style>`,
    body: `${appBar(req.user, bal, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px">
  <p class="label">the moshpit namespace</p>
  <h1 style="font-size:clamp(2rem,6vw,3.4rem)">DNS <span class="acid">records</span></h1>
  <p class="dim" style="max-width:66ch">
    Real records on the names you hold: <span class="mono acid">AAAA</span> for the box that serves it,
    <span class="mono acid">CNAME</span> to send it somewhere else, <span class="mono acid">MX</span> for
    mail, <span class="mono acid">TXT</span> for everything that has to be proved. Published the moment
    you hit the button — no zone transfer, no propagation wait.
  </p>
  <p class="dim" style="max-width:66ch;font-size:.9rem">
    ${/* Which resolver answers what, said here rather than discovered from a dig
         that comes back empty. All four types are served now; the caveat that is
         left is a machine still running an older bridge, which answers addresses
         and NODATA for the rest. */""}
    <span class="acid mono">All four resolve.</span> <span class="mono">dig MX blue.eggs</span> through
    a Moshpit resolver answers from what you publish here, as do
    <span class="mono">TXT</span>, <span class="mono">CNAME</span> and <span class="mono">AAAA</span>.
    A machine running a bridge from before records existed answers addresses and nothing else —
    <span class="mono">moshcode update</span> is the fix, and
    <span class="mono">moshcode dns resolve blue.eggs</span> says which one you are talking to.
  </p>
  ${/* Only the count this page actually knows. Yours and Theirs would each cost
       a query to state truthfully, and a confident `0` next to an account
       holding forty endings is worse than no number at all. */""}
  ${pitTabs("records", { records: published }, filter?.query ?? "")}
  ${msg}

  <form class="pit-filter" method="get" action="/pit/records" role="search">
    <input name="q" value="${esc(filter?.query ?? "")}" autocomplete="off" spellcheck="false"
           placeholder="filter domains — blue.eggs, eggs, blue.*" aria-label="Filter your names">
    <button class="btn" type="submit">Filter</button>
    ${filter ? `<a class="btn" href="/pit/records">Clear</a>` : ""}
    <span class="mono faint" style="font-size:.7rem">
      <code>eggs</code> anywhere in the name · <code>blue.*</code> starts with
    </span>
  </form>

  <section class="pit-panel">
    ${req.user ? `
    <p class="dim" style="max-width:66ch;margin:0 0 14px">
      ${total} name${total === 1 ? "" : "s"}${filter ? " matching" : ""} · ${published} record${published === 1 ? "" : "s"}
      on this page. Records attach to the name itself: the namespace is one level deep, so there is no
      <span class="mono">www.</span> to put in front of one.
    </p>` : ""}
    ${body}
    ${pager({
      page: pageNo, total, perPage: NAMES_PER_RECORDS_PAGE,
      href: (n) => `/pit/records?page=${n}${qs}`,
    })}
  </section>

  ${recordsApiHelp()}
</main>${footer}
<script>${RECORDS_JS.replace("__HINTS__", JSON.stringify(Object.fromEntries(RECORD_TYPES.map((t) => [t, RECORD_HELP[t].hint]))))}</script>`,
  }));
});

/**
 * The same thing from a script.
 *
 * On the page rather than in a docs file because the person who wants it is the
 * person who just added the fourth record by hand and is wondering whether they
 * have to do the next forty the same way. `moshcode` already holds an API key
 * that this router accepts, so this is a real cut-and-paste, not an outline.
 */
function recordsApiHelp() {
  return `<details class="pit-bulk" style="margin-top:28px">
  <summary>publish records from a script</summary>
  <p class="pit-copy" style="font-size:.84rem">Every button on this page is an API call. The key is the one
    in <a class="acid" href="/settings">settings</a> — the same one <code>moshcode</code> uses.</p>
  <div class="pit-pre">export MOSH_KEY=mk_...

# publish an address
curl -X POST ${esc(config.pitOrigin)}/api/moshpit/tlds/eggs/records \\
  -H "authorization: Bearer $MOSH_KEY" -H 'content-type: application/json' \\
  -d '{"label":"blue","type":"AAAA","value":"2606:4700:4700::1111","ttl":300}'

# mail
curl -X POST ${esc(config.pitOrigin)}/api/moshpit/tlds/eggs/records \\
  -H "authorization: Bearer $MOSH_KEY" -H 'content-type: application/json' \\
  -d '{"label":"blue","type":"MX","value":"mx.example.com","priority":10}'

# read them back — no key needed, DNS is public
curl ${esc(config.pitOrigin)}/api/moshpit/records?name=blue.eggs

# serve the name from a c0mpute site ("site":"" clears it)
curl -X PUT ${esc(config.pitOrigin)}/api/moshpit/tlds/eggs/names/c0mpute \\
  -H "authorization: Bearer $MOSH_KEY" -H 'content-type: application/json' \\
  -d '{"label":"blue","site":"53021d6e8d5a0e1aac48"}'

# withdraw one
curl -X DELETE ${esc(config.pitOrigin)}/api/moshpit/tlds/eggs/records \\
  -H "authorization: Bearer $MOSH_KEY" -H 'content-type: application/json' \\
  -d '{"label":"blue","type":"MX","value":"mx.example.com"}'</div>
  <p class="pit-copy" style="font-size:.84rem"><code>/api/moshpit/records</code> is what a resolver
    reads, and <code>/api/moshpit/resolve?name=…&amp;records=1</code> returns the address and the record
    set in one call — which is the one the bridge and the DoH server use when the question is a
    <code>CNAME</code>, <code>MX</code> or <code>TXT</code>. <code>moshcode dns resolve blue.eggs</code>
    shows what a machine actually gets.</p>
</details>`;
}

/** Back to the records tab, keeping the filter and the page you were on. */
const backToRecords = (req, res, params) =>
  res.redirect(`/pit/records?${new URLSearchParams({
    ...params,
    ...(req.body?.q ? { q: req.body.q } : {}),
    ...(req.body?.page && req.body.page !== "1" ? { page: req.body.page } : {}),
  })}`);

moshpitRouter.post("/pit/records", requireAuth, async (req, res) => {
  const parsed = parseMoshpitName(req.body?.name);
  if (!parsed) return backToRecords(req, res, { err: "which name? that is not one." });

  const result = await addRecord({
    tld: parsed.tld, label: parsed.label, userId: req.user.id,
    type: req.body?.type, value: req.body?.value, ttl: req.body?.ttl, priority: req.body?.priority,
  });
  if (!result.ok) return backToRecords(req, res, { err: result.error || "could not publish that record" });

  const record = result.record;
  backToRecords(req, res, {
    ok: `${parsed.label}.${parsed.tld} now publishes ${record.type} ${record.value}${
      record.priority === null || record.priority === undefined ? "" : ` (priority ${record.priority})`}.`,
  });
});

/**
 * Set or clear the c0mpute site on a name, from the records tab.
 *
 * The same write as PUT /api/moshpit/tlds/:tld/names/c0mpute (setNameC0mpute),
 * behind a form so an owner does not need the CLI for it. An empty `site`
 * clears it.
 */
moshpitRouter.post("/pit/records/c0mpute", requireAuth, async (req, res) => {
  const parsed = parseMoshpitName(req.body?.name);
  if (!parsed) return backToRecords(req, res, { err: "which name? that is not one." });
  const name = `${parsed.label}.${parsed.tld}`;
  const raw = String(req.body?.site ?? "").trim();

  const result = await setNameC0mpute({ tld: parsed.tld, label: parsed.label, userId: req.user.id, site: raw });
  if (!result.ok) return backToRecords(req, res, { err: result.error || "could not set that c0mpute site" });
  if (!result.site) return backToRecords(req, res, { ok: `${name} no longer points at a c0mpute site.` });
  const edge = c0mputeEdgeHost();
  backToRecords(req, res, {
    ok: edge
      ? `${name} is now served from c0mpute site ${result.site} by ${edge}.`
      : `${name} points at c0mpute site ${result.site}. No c0mpute edge is configured yet, so nothing serves it until one is.`,
  });
});

moshpitRouter.post("/pit/records/delete", requireAuth, async (req, res) => {
  const parsed = parseMoshpitName(req.body?.name);
  if (!parsed) return backToRecords(req, res, { err: "which name? that is not one." });

  const result = await removeRecord({
    tld: parsed.tld, label: parsed.label, userId: req.user.id,
    type: req.body?.type, value: req.body?.value,
  });
  if (!result.ok) return backToRecords(req, res, { err: result.error || "could not withdraw that record" });
  backToRecords(req, res, { ok: `${parsed.label}.${parsed.tld} no longer publishes that ${String(req.body?.type ?? "").toUpperCase()} record.` });
});

/**
 * GET /pit/dns — how to actually reach these names from a machine.
 *
 * A namespace nobody can resolve is a list of words. The resolvers answer
 * Moshpit names from this registry and forward everything else to the ordinary
 * internet, so the instruction is "change one setting", not "install a
 * browser".
 *
 * There is a second route, and leaving it off this page was a hole: TronBrowser
 * asks this registry over ordinary HTTPS before every navigation, so it needs no
 * network settings at all. It is listed after the resolvers because it only
 * fixes the browser -- curl, git and everything else on the machine still
 * resolve through DNS -- but it is the only route that works where DNS is
 * somebody else's to configure, and the only one that does not warn on https://.
 *
 * The addresses come from the environment (lib/moshpit-resolvers.mjs). When
 * none are configured this page says so and explains how to run one, rather
 * than inventing an address for a stranger to paste into their network
 * settings.
 */
/**
 * Bulk publish, with a progress bar.
 *
 * The streaming endpoint reports every item as it lands, which is only useful
 * if something is watching. This is that something: pick a name, pick an NDJSON
 * file, and watch it fill.
 *
 * The upload is the File object handed straight to fetch, so the browser
 * streams it from disk — the page never holds the payload in memory either, and
 * a file bigger than the tab's heap uploads fine. The response is read as it
 * arrives, which is the whole reason the endpoint speaks NDJSON rather than
 * answering once at the end.
 */
/* ---------- the Contact tab ---------- */

/**
 * Where a holder opts in to being reachable.
 *
 * Deliberately not a form drawn next to every name, which is how the DNS
 * records tab works and would be wrong here. One account on this registry holds
 * over five thousand endings; drawing a contact form under each of them would
 * be five thousand forms to say what almost all of them will keep saying, which
 * is nothing. A contact is sparse by nature, so the page is shaped around the
 * few that exist: one form to add or change one, and a list of the ones you
 * have.
 */
const backToContact = (req, res, params) => {
  const qs = new URLSearchParams(params).toString();
  res.redirect(`/pit/contact${qs ? `?${qs}` : ""}`);
};

/**
 * `blue.eggs` or `.eggs` -- a name or the ending itself.
 *
 * Both are legitimate subjects and they are typed into the same box, because
 * asking someone to pick "name" or "ending" from a dropdown first is asking
 * them to classify a string they already know how to write.
 */
function contactScope(input) {
  const raw = String(input ?? "").trim().replace(/^\.+/, "");
  if (!raw) return null;
  const parsed = parseMoshpitName(raw);
  if (parsed) return { tld: parsed.tld, label: parsed.label };
  const tld = normalizeTld(raw);
  return tld ? { tld, label: "" } : null;
}

const scopeName = (row) => (row.label ? `${row.label}.${row.tld}` : `.${row.tld}`);

/** One contact you hold, and what can be done to it. */
function contactRow(req, row) {
  const name = scopeName(row);
  const address = guardAddress(row.guard_token, config.forwardEmail.domain);
  const live = row.alias_status === "live";
  const showing = row.visibility === "guard" ? address
    : row.visibility === "public" ? "your own address, as you typed it"
      : "nothing";

  // The status line is the only place a holder can find out why an address they
  // set up is not on their name's page, so it says the reason rather than the
  // state name.
  const status = row.visibility === "none"
    ? `<span class="mono faint">Hidden. The address is held and can be switched back on.</span>`
    : live
      ? `<span class="mono acid">Live.</span> <span class="mono faint">Mail sent here reaches you and nothing published says where.</span>`
      : row.alias_status === "failed"
        ? `<span class="mono pit-fail">The mail host refused: ${esc(row.alias_error || "no reason given")}</span>`
        : `<span class="mono faint">Waiting on the mail host. Nothing is published until it answers.</span>`;

  return `
<div class="pit-tld">
  <div class="pit-row" style="margin:0;justify-content:space-between">
    <h3 class="acid" style="font-family:var(--mono);font-size:1.05rem;text-transform:none">
      <a class="acid" href="/n/${esc(name.replace(/^\./, ""))}">${esc(name)}</a>
    </h3>
    <span class="pill${live && row.visibility !== "none" ? " on" : ""}">${esc(row.visibility)}</span>
  </div>
  <p class="mono faint" style="font-size:.72rem;margin:8px 0 0">Shows: <span class="acid">${esc(showing)}</span></p>
  <p style="font-size:.72rem;margin:6px 0 0">${status}</p>

  <form method="post" action="/pit/contact" class="pit-row">
    ${csrfInput(req)}
    <input type="hidden" name="name" value="${esc(name)}">
    <input name="email" type="email" placeholder="where you read mail" autocomplete="off" spellcheck="false" required
           aria-label="Where mail to ${esc(name)} should go">
    ${visibilitySelect(row.visibility)}
    <button class="btn" type="submit">Update</button>
  </form>

  <form method="post" action="/pit/contact/remove" class="pit-row">
    ${csrfInput(req)}
    <input type="hidden" name="name" value="${esc(name)}">
    ${row.alias_status === "failed" || row.alias_status === "pending" ? `
    <button class="btn" type="submit" formaction="/pit/contact/retry">Try the mail host again</button>` : ""}
    <button class="btn" type="submit">Remove contact</button>
    <span class="mono faint" style="font-size:.7rem">removing destroys the forwarding address for good</span>
  </form>
</div>`;
}

const visibilitySelect = (selected = DEFAULT_VISIBILITY) => `
<select name="visibility" aria-label="What to publish">
  ${CONTACT_VISIBILITY.map((v) => `<option value="${v}"${v === selected ? " selected" : ""}>${
    v === "guard" ? "forwarding address" : v === "public" ? "my real address" : "nothing (keep the address)"
  }</option>`).join("")}
</select>`;

moshpitRouter.get("/pit/contact", async (req, res) => {
  const bal = req.user ? await balance(req.user.id) : 0;
  const contacts = req.user ? await listContactsForUser(req.user.id) : [];

  const msg = req.query.err ? `<p class="pit-msg err">${esc(req.query.err)}</p>`
    : req.query.ok ? `<p class="pit-msg ok">${esc(req.query.ok)}</p>` : "";

  const body = !req.user
    ? `<p class="dim">Sign in to say how you can be reached — the same login the CLI uses.</p>
       <p><a class="btn acid" href="/">Sign in →</a></p>`
    : `
  <form method="post" action="/pit/contact" class="pit-row" style="margin-bottom:22px">
    ${csrfInput(req)}
    <input name="name" placeholder="blue.eggs — or .eggs for the ending" autocomplete="off" spellcheck="false" required
           aria-label="The name or ending this contact is for">
    <input name="email" type="email" placeholder="where you read mail" autocomplete="off" spellcheck="false" required
           aria-label="Where mail should go">
    ${visibilitySelect()}
    <button class="btn acid" type="submit">Add contact</button>
  </form>
  ${contacts.length
    ? contacts.map((row) => contactRow(req, row)).join("")
    : `<p class="dim">Nothing of yours publishes a contact. That is the default, and it stays that way until you add one above.</p>`}`;

  res.type("html").send(page({
    title: "moshcode ▸ the pit ▸ contact",
    head: `<style>${PIT_CSS}</style>`,
    body: `${appBar(req.user, bal, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px">
  <p class="label">how people reach you</p>
  <h1 style="font-size:clamp(1.6rem,5vw,2.6rem)">A contact, <span class="acid">without a WHOIS</span></h1>
  <p class="dim" style="max-width:62ch">
    Say where you read mail and the registry publishes
    <span class="mono acid">something@${esc(config.forwardEmail.domain)}</span> on your name instead — an address
    that forwards to you. Your own address is never in a page, an API response, or the log.
    Nothing is published for a name until you add one here.
  </p>
  <p class="mono faint" style="font-size:.72rem;max-width:62ch">
    The mail host sends one confirmation link to the address you give, and forwards nothing until you click it.
    That is what stops anyone typing a stranger's address in here and pointing our domain at them.
  </p>
  ${config.guardMailEnabled ? "" : `
  <p class="pit-msg err">No mail host is configured on this deployment yet, so forwarding addresses cannot be
  minted. A contact you add is recorded and stays unpublished until one is.</p>`}
  ${pitTabs("contact")}
  ${msg}
  <section class="pit-panel">${body}</section>
</main>${footer}`,
  }));
});

moshpitRouter.post("/pit/contact", requireAuth, async (req, res) => {
  const scope = contactScope(req.body?.name);
  if (!scope) return backToContact(req, res, { err: "which name? that is not one, and not an ending either." });

  const result = await setContact({
    tld: scope.tld, label: scope.label, userId: req.user.id,
    email: req.body?.email, visibility: req.body?.visibility ?? DEFAULT_VISIBILITY,
  });
  if (!result.ok) return backToContact(req, res, { err: result.error || "could not save that contact" });

  const name = scopeName(result.contact);
  const address = guardAddress(result.contact.guard_token, config.forwardEmail.domain);
  // Told plainly when the address is not live yet, because the holder is about
  // to go and look at their name's page for an address that is not on it.
  return backToContact(req, res, {
    ok: result.contact.alias_status === "live"
      ? `${name} now publishes ${address}. Mail to it reaches you.`
      : `${name} is saved. ${address} is not published yet — the mail host has not confirmed it.`,
  });
});

moshpitRouter.post("/pit/contact/remove", requireAuth, async (req, res) => {
  const scope = contactScope(req.body?.name);
  if (!scope) return backToContact(req, res, { err: "which name? that is not one, and not an ending either." });

  const result = await removeContact({ tld: scope.tld, label: scope.label, userId: req.user.id });
  if (!result.ok) return backToContact(req, res, { err: result.error || "could not remove that contact" });
  return backToContact(req, res, {
    ok: `${scope.label ? `${scope.label}.${scope.tld}` : `.${scope.tld}`} no longer publishes a contact, and its forwarding address is gone.`,
  });
});

moshpitRouter.post("/pit/contact/retry", requireAuth, async (req, res) => {
  const scope = contactScope(req.body?.name);
  if (!scope) return backToContact(req, res, { err: "which name? that is not one, and not an ending either." });

  const result = await retryContactAlias({ tld: scope.tld, label: scope.label, userId: req.user.id });
  return result.ok
    ? backToContact(req, res, { ok: "The mail host has the address. It is live." })
    : backToContact(req, res, { err: result.error || "the mail host still did not answer" });
});

moshpitRouter.get("/pit/publish", async (req, res) => {
  const bal = req.user ? await balance(req.user.id) : 0;
  const names = req.user ? await listNamesForUser(req.user.id) : [];

  const body = !req.user
    ? `<p class="dim">Sign in to publish to the names you hold — the same login the CLI uses.</p>
       <p><a class="btn acid" href="/">Sign in →</a></p>`
    : !names.length
      ? `<p class="dim">You don't hold a name yet. Names live under an ending —
         <a class="acid" href="/pit">claim one in the pit</a>, then mint a name under it.</p>`
      : `
  <form id="pub" class="pub-form" onsubmit="return false">
    <label class="pub-row">
      <span>Publish to</span>
      <select id="pub-name">${names.map((n) => {
        const full = `${n.label}.${n.tld}`;
        return `<option value="${esc(full)}">${esc(full)}</option>`;
      }).join("")}</select>
    </label>
    <label class="pub-row">
      <span>NDJSON file</span>
      <input id="pub-file" type="file" accept=".ndjson,.jsonl,.json,application/x-ndjson,application/jsonl">
    </label>
    <p class="dim" style="font-size:.85rem;margin:2px 0 0">
      One JSON object per line, up to ${MAX_STREAM_ITEMS} of them —
      <span class="mono">{"kind":"link","title":"Worth reading","url":"https://example.com"}</span>
    </p>
    <p><button id="pub-go" class="btn acid" type="button">Publish</button>
       <button id="pub-stop" class="btn" type="button" hidden>Stop</button></p>
  </form>

  <div id="pub-progress" hidden>
    <div class="pub-bar"><div class="pub-bar-fill" id="pub-fill"></div></div>
    <p class="pub-stat mono" id="pub-stat">starting…</p>
    <ul class="pub-log mono" id="pub-log"></ul>
  </div>

  <script>
  (() => {
    const $ = (id) => document.getElementById(id);
    const fill = $("pub-fill"), stat = $("pub-stat"), log = $("pub-log");
    let abort = null;

    // The item count is not known until the upload finishes, so the bar is
    // driven by the file's line count -- counted locally, before sending. A bar
    // that cannot say "of what" is a spinner with extra steps.
    const countLines = async (file) => {
      const text = await file.text();
      return text.split("\\n").filter((l) => l.trim()).length;
    };

    const note = (text, cls) => {
      const li = document.createElement("li");
      if (cls) li.className = cls;
      li.textContent = text;
      log.prepend(li);
      while (log.children.length > 40) log.lastChild.remove();
    };

    $("pub-stop").addEventListener("click", () => abort && abort.abort());

    $("pub-go").addEventListener("click", async () => {
      const name = $("pub-name").value;
      const file = $("pub-file").files[0];
      if (!file) { alert("Pick an NDJSON file first."); return; }

      $("pub-progress").hidden = false;
      $("pub-go").disabled = true;
      $("pub-stop").hidden = false;
      log.textContent = "";
      fill.style.width = "0%";

      const total = await countLines(file);
      stat.textContent = "uploading " + total + " items…";

      abort = new AbortController();
      let done = 0, created = 0, updated = 0, failed = 0;

      try {
        const res = await fetch("/api/moshpit/sites/" + encodeURIComponent(name) + "/content/stream", {
          method: "POST",
          headers: { "content-type": "application/x-ndjson" },
          // The File itself: the browser streams it from disk rather than
          // reading it into the tab.
          body: file,
          duplex: "half",
          signal: abort.signal,
        });

        // Everything refused before the stream opens -- 401, 400, 503 -- answers
        // as plain JSON with a status. Only a 200 is NDJSON, so this must be
        // read as an object or the reader below waits on a body that is one
        // short error and never a progress line.
        if (!res.ok) {
          const why = await res.json().catch(() => ({}));
          throw new Error(why.error || ("the server refused it (" + res.status + ")"));
        }
        if (!res.body) throw new Error("no response stream");

        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";

        for (;;) {
          const { value, done: end } = await reader.read();
          if (end) break;
          buf += dec.decode(value, { stream: true });
          let nl;
          while ((nl = buf.indexOf("\\n")) !== -1) {
            const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
            if (!line.trim()) continue;
            let msg; try { msg = JSON.parse(line); } catch { continue; }

            if (msg.type === "progress") {
              done += 1;
              if (msg.ok) { msg.created ? created++ : updated++; }
              else { failed++; note(msg.index + ": " + msg.error, "err"); }
              fill.style.width = Math.min(100, total ? (done / total) * 100 : 0) + "%";
              stat.textContent = done + (total ? " / " + total : "") + " — " +
                created + " created, " + updated + " updated, " + failed + " failed";
            } else if (msg.type === "done") {
              fill.style.width = "100%";
              stat.textContent = "done — " + msg.created + " created, " + msg.updated +
                " updated, " + msg.failed + " failed in " + msg.ms + "ms";
              note("finished", "ok");
            } else if (msg.type === "error") {
              stat.textContent = "stopped — " + msg.error;
              note(msg.error, "err");
            }
          }
        }
      } catch (err) {
        stat.textContent = err.name === "AbortError" ? "stopped" : ("failed — " + err.message);
      } finally {
        $("pub-go").disabled = false;
        $("pub-stop").hidden = true;
        abort = null;
      }
    });
  })();
  </script>`;

  res.type("html").send(page({
    title: "moshcode ▸ the pit ▸ bulk publish",
    head: `<style>${PIT_CSS}${PUBLISH_CSS}</style>`,
    body: `${appBar(req.user, bal, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px">
  <p class="label">the moshpit namespace</p>
  <h1 style="font-size:clamp(2rem,6vw,3.4rem)">Bulk <span class="acid">publish</span></h1>
  <p class="dim" style="max-width:66ch">
    Upload a whole site at once. One JSON object per line, streamed as it goes — items land while the
    rest is still uploading, so a large import shows progress instead of a stalled request. It upserts
    on the slug, so re-running the same file updates rather than duplicates.
  </p>
  ${pitTabs("publish")}
  ${body}
</main>${footer}`,
  }));
});

moshpitRouter.get("/pit/dns", async (req, res) => {
  const bal = req.user ? await balance(req.user.id) : 0;
  const { resolvers, doh, published } = resolverConfig();
  const first = resolvers[0]?.address ?? "<resolver address>";
  // The opt-in root, when this registry signs: what makes https:// on a pit
  // name stop warning. Absent, the page says so instead of linking a 503.
  const ca = await caMaterial().catch(() => null);

  const addresses = published
    ? `<ul class="pit-addrs">${resolvers.map((r) => `
        <li><span class="ip">${esc(r.address)}</span>${r.name ? `<span class="host">${esc(r.name)}</span>` : ""}</li>`).join("")}
       </ul>
       <p class="pit-copy">
         Use both, in that order — the second exists so the first can be rebooted without the
         namespace going with it. You type the <em>addresses</em>: a resolver's own name cannot be
         looked up until you already have a working resolver.
       </p>`
    : `<p class="pit-copy">
         <span class="acid mono">Not published yet.</span> The resolver is built and tested, but no
         public instance is announced here — and this page will not invent an address for you to
         paste into your network settings. Run your own below; it serves every name in the
         namespace, not just yours.
       </p>`;

  res.type("html").send(page({
    title: "moshcode ▸ the pit ▸ dns",
    head: `<style>${PIT_CSS}</style>`,
    body: `${appBar(req.user, bal, req.csrfToken)}
<main class="wrap" style="padding:38px 24px 64px">
  <p class="label">the moshpit namespace</p>
  <h1 style="font-size:clamp(2rem,6vw,3.4rem)">One setting. <span class="acid">.anything</span> resolves.</h1>
  <p class="dim" style="max-width:66ch">
    These names live outside the traditional DNS root, so a normal browser has nowhere to look them
    up. These resolvers know where. Point a laptop, a phone or a whole router at one and
    <span class="mono acid">.eggs</span>, <span class="mono acid">.moshpit</span>,
    <span class="mono acid">.yeah</span> resolve like any other name — while
    <span class="mono">.com</span>, <span class="mono">.org</span> and the rest of the internet keep
    working exactly as before, forwarded on to 8.8.8.8 and 1.1.1.1.
    If the DNS settings on the machine are not yours to change,
    <a class="acid" href="#tron">TronBrowser</a> resolves the same namespace without touching them.
  </p>
  ${pitTabs("dns")}

  <h2 id="connect" style="font-size:1.2rem">Ways to connect</h2>
  <p class="pit-copy">Pick by how much of the machine you want to change. Most people want the first one.</p>
  <ol class="pit-steps dim">
    <li><b class="acid">Just your browser — two minutes, no admin rights.</b> Turn on DNS over HTTPS with
      this registry as the provider. Chrome / Edge / Brave: Settings → Privacy and security → Security →
      Use secure DNS → <em>With: Custom</em>. Firefox: Settings → Privacy &amp; Security → DNS over HTTPS →
      <em>Max Protection</em> → <em>Custom</em>.
      ${doh ? `Paste <code>${esc(doh)}</code>.` : "The endpoint appears here once a resolver is up."}
      Moshpit names now open in that browser; every other site resolves as before.</li>
    <li><b class="acid">https:// without the warning</b> — ${ca
      ? `trust the <a class="acid" href="/api/moshpit/ca.crt">Moshpit Root CA</a> (SHA-256
      <code style="word-break:break-all">${esc(ca.rootFingerprint)}</code>). Easiest:
      <code>moshcode dns ca --user-only</code> (browser store, no prompt) or <code>moshcode dns ca</code>
      (every store). By hand: Firefox → Settings → Privacy &amp; Security → Certificates → View
      Certificates → Authorities → Import, tick <em>trust this CA to identify websites</em>; Chrome and
      Edge use the system store — macOS Keychain Access → System → import, then <em>Always Trust</em>;
      Windows: open the file → Install Certificate → Local Machine → Trusted Root Certification
      Authorities. Its promise to sign only Moshpit names is a policy, not a technical limit, so trust it
      only if you trust this registry.`
      : "this registry does not sign certificates yet, so <code>https://</code> on a Moshpit name will warn; plain <code>http://</code> works."}</li>
    <li><b class="acid">Change nothing at all</b> — <a class="acid" href="#tron">TronBrowser</a> resolves
      the namespace itself over ordinary HTTPS, with no setting to touch.</li>
    <li><b class="acid">The whole machine, or the whole network</b> — <code>moshcode dns enable</code> sets
      up a local resolver, routing and the root in one step (it asks for sudo; it never runs on its own).
      Or point the machine's or router's DNS at a resolver below, so <code>curl</code>, <code>git</code>
      and every app see the names too.</li>
  </ol>

  <h2 style="margin-top:34px;font-size:1.2rem">The addresses</h2>
  ${addresses}

  <h2 style="margin-top:34px;font-size:1.2rem">Set it</h2>
  <ol class="pit-steps dim">
    <li><b class="acid">macOS</b> — System Settings → Network → your connection → Details → DNS, add it
      with <code>+</code>, drag it to the top, Save. Or:
      <code>networksetup -setdnsservers Wi-Fi ${esc(first)}</code></li>
    <li><b class="acid">Windows</b> — Settings → Network &amp; Internet → your adapter → DNS server
      assignment → Edit → Manual, IPv4 on, preferred server.</li>
    <li><b class="acid">Linux</b> — <code>resolvectl dns &lt;interface&gt; ${esc(first)}</code>, or a
      <code>nameserver</code> line in <code>/etc/resolv.conf</code>.</li>
    <li><b class="acid">Router</b> — hand it out over DHCP and every device on the network gets the
      namespace. This is the setup it is really for.</li>
    <li><b class="acid">A locked-down machine</b> where DNS is not yours to change — the browser route in
      <a class="acid" href="#connect">Ways to connect</a>, or <a class="acid" href="#tron">TronBrowser</a>.</li>
  </ol>

  <h2 id="tron" style="margin-top:34px;font-size:1.2rem">Or change nothing: <span class="acid">TronBrowser</span></h2>
  <p class="pit-copy">
    <a class="acid" href="https://tronbrowser.dev" target="_blank" rel="noopener noreferrer">TronBrowser</a>
    resolves these names itself. Before every navigation it asks this registry, over ordinary HTTPS, who
    holds the name you typed. Nothing in your network settings changes, nothing needs admin rights, and
    it works on a machine where DNS is somebody else's to configure.
  </p>
  <pre class="pit-pre"><code>curl -fsSL https://tronbrowser.dev/install.sh | sh   <span class="faint"># macOS, Linux — Windows: the releases page</span>
tron http://scrambled.eggs                          <span class="faint"># or type it in the address bar</span></code></pre>
  <ol class="pit-steps dim">
    <li><b class="acid">Nothing to configure for a new ending.</b> <span class="mono">.eggs</span>,
      <span class="mono">.moshpit</span>, <span class="mono">.yeah</span> resolve out of the box — the
      legacy root has never heard of them, so there is nothing to conflict with.</li>
    <li><b class="acid">Contested names are a setting.</b> Settings → Name resolution → <em>When a name
      exists in both</em>. <b>Clearnet wins</b> is the default and never redirects a domain that already
      works; <b>Moshpit wins</b> lets a registered name override the clearnet one. It is the same
      decision the resolvers make with <code>MOSHPIT_RESOLVE_MODE</code>, taken per browser instead of
      per network.</li>
    <li><b class="acid">Claim from the address bar.</b> <code>mosh.eggs</code> opens the Pit for
      <span class="mono acid">.eggs</span>. <code>mosh.</code><em>anything</em> is reserved, so nobody
      can register that label and impersonate the page you register on.</li>
    <li><b class="acid">Your own pit</b> — Settings → Name resolution → Registry (advanced). Point it at
      the registry you run and it is looked up exactly like this one.</li>
    <li><b class="acid">Needs 3.8.8 or newer.</b> Older builds sent a claimed-but-unpointed name to a URL
      that has never existed, so parking 404'd. <code>tron upgrade</code> — and a stale address left in
      settings by one of those builds is discarded on the way, rather than outliving the fix.</li>
  </ol>
  <p class="pit-copy" style="font-size:.9rem">
    It fixes the browser, not the machine: <code>curl</code>, <code>git</code> and everything else still
    go through DNS. On a machine you control, run both.
  </p>

  <h2 style="margin-top:34px;font-size:1.2rem">Check it worked</h2>
  <pre class="pit-pre"><code>dig +short anything.moshpit     <span class="faint"># an address, not an error</span>
dig +short example.com          <span class="faint"># the ordinary internet, still fine</span>
nslookup anything.moshpit       <span class="faint"># the Windows spelling</span></code></pre>
  <p class="pit-copy" style="font-size:.9rem">
    A <code>TXT</code> lookup on any Moshpit name reports which registry and gateway answered — the
    fastest way to tell a resolver problem from a site problem.
  </p>
  <p class="pit-copy" style="font-size:.9rem">
    On the browser route there is nothing to <code>dig</code>: resolution never touches DNS. Open
    <code>mosh.eggs</code> — if the Pit loads, the browser is talking to this registry.
  </p>

  <h2 style="margin-top:34px;font-size:1.2rem">What still breaks</h2>
  <p class="pit-copy">
    <code>https://</code> on a Moshpit name will warn <em>on the resolver route</em> until you opt in.
    No public certificate authority will issue for <span class="mono">scrambled.eggs</span>, because none
    of them recognise a namespace that does not descend from the ICANN root. Plain <code>http://</code>
    works, and so does this site. ${ca
      ? `The answer is a root you opt into — <a class="acid" href="#connect">Ways to connect</a>, step two.`
      : "A certificate authority you opt into is the real answer; this registry does not run one yet."}
  </p>
  <p class="pit-copy" style="font-size:.9rem">
    TronBrowser sidesteps it rather than solving it: it rewrites the navigation to this registry's own
    <code>https://</code> host, so the certificate is one the browser already trusts. The address bar
    shows where it landed, not what you typed — an honest trade, and the reason the two routes are
    documented separately.
  </p>
  <p class="pit-copy" style="font-size:.9rem">
    Clearnet lookups are forwarded to Google and Cloudflare, which is what a forwarder does. Run your
    own and point it wherever you like if that trade is wrong for you.
  </p>

  <h2 style="margin-top:34px;font-size:1.2rem">Run your own</h2>
  <p class="pit-copy">
    No dependencies, no database, reads this registry over ordinary HTTPS. Nothing about it privileges
    ours — a private pit points at a different registry, a household one runs on whatever is already
    on the shelf.
  </p>
  <pre class="pit-pre"><code>git clone https://github.com/moshcoder/moshcoding
cd moshcoding &amp;&amp; bun run dns    <span class="faint"># port 5354, no privileges needed</span>

dig @127.0.0.1 -p 5354 +short anything.moshpit</code></pre>
  <p class="pit-copy" style="font-size:.9rem">
    Setup, deployment and the operating notes:
    <a class="acid" href="https://github.com/moshcoder/moshcoding/blob/master/docs/moshpit-dns.md"
       target="_blank" rel="noopener noreferrer">docs/moshpit-dns.md</a>.
    Claim a name first over on <a class="acid" href="/pit">the namespace tab</a>.
  </p>
</main>${footer}`,
  }));
});

/* ---------- form posts (browser, CSRF-guarded) ---------- */

// Every form post lands back on /pit, so it has to say which tab it came from
// -- otherwise buying a name in Theirs bounces you to Yours to read the result.
const back = (res, params, tab = "yours") =>
  res.redirect(`/pit?${new URLSearchParams({ ...params, tab })}`);

/**
 * Claim a pasted list.
 *
 * Reported as `ok` when anything landed at all, even alongside collisions —
 * a list where 38 of 40 were claimed succeeded, and colouring it as an error
 * because two were taken would misread the normal case as a failure.
 *
 * A name counts as landing. Pasting `blue.eggs` under an ending you already
 * hold claims no ending at all, and judging that paste by the ending count
 * alone would flash red over a registration that worked.
 */
moshpitRouter.post("/pit/claim-bulk", requireAuth, async (req, res) => {
  const result = await registerTlds({
    input: req.body?.tlds, userId: req.user.id, ownerEmail: req.user.email ?? null,
    priceUsd: req.body?.price_usd, aliasOf: req.body?.alias_of,
  });
  // The flash rides back in the query string, so it has to stay short enough
  // to survive a URL.
  const summary = summarizeBulkClaim(result).slice(0, 500);
  const landed = result.claimed.length || result.names.length;
  return back(res, landed ? { ok: summary } : { err: summary });
});

/**
 * `scrambled.eggs` typed into the claim box, rather than the bare `eggs` it
 * was built for.
 *
 * Someone who wants a name should not have to know that holding it is two
 * steps — claim the ending, then mint the name under it. Do both, in that
 * order, and report the name they actually asked for.
 *
 * Someone else's ending is the one case this cannot finish: minting under it
 * is not ours to do, and whether it is for sale, taken, or simply unlisted is
 * a question `landingFor` already answers. Hand them that card instead of
 * inventing a second, thinner version of it here.
 */
async function claimFullName(req, res, { label, tld }) {
  const owner = await getTld(tld);
  if (owner && owner.user_id !== req.user.id) {
    return res.redirect(`/pit?${new URLSearchParams({ name: `${label}.${tld}` })}`);
  }

  if (!owner) {
    const claim = await registerTlds({
      input: tld, userId: req.user.id, ownerEmail: req.user.email ?? null,
      priceUsd: req.body?.price_usd, aliasOf: req.body?.alias_of,
    });
    // Lost the ending to a race, or it was reserved/malformed — either way the
    // name underneath it cannot follow.
    if (!claim.claimed.length) return back(res, { err: summarizeBulkClaim(claim).slice(0, 500) });
  }

  const minted = await registerName({ tld, label, userId: req.user.id, target: null });
  if (!minted.ok) return back(res, { err: minted.error || "could not register that name" });
  back(res, { ok: `${label}.${tld} is yours.` });
}

moshpitRouter.post("/pit/claim", requireAuth, async (req, res) => {
  // A whole name reaches registerTlds() as a dotted token it can only reject,
  // so it forks off before the list path rather than failing as a bad ending.
  const asked = parseMoshpitName(req.body?.tld);
  if (asked) return claimFullName(req, res, asked);

  // One ending goes through the same path as a list of one, so the settings
  // behave identically either way rather than being a bulk-only feature.
  const result = await registerTlds({
    input: req.body?.tld, userId: req.user.id, ownerEmail: req.user.email ?? null,
    priceUsd: req.body?.price_usd, aliasOf: req.body?.alias_of,
  });
  if (!result.claimed.length && !result.names.length) {
    return back(res, { err: summarizeBulkClaim(result).slice(0, 500) });
  }
  back(res, { ok: summarizeBulkClaim(result).slice(0, 500) });
});

moshpitRouter.post("/pit/:tld/alias", requireAuth, async (req, res) => {
  const result = req.body?.clear
    ? await clearAlias(req.params.tld, req.user.id)
    : await setAlias({ from: req.params.tld, to: req.body?.to, userId: req.user.id });
  if (!result.ok) return back(res, { err: result.error || "could not update that alias" });
  back(res, { ok: req.body?.clear ? `.${req.params.tld} stands on its own again.` : `.${req.params.tld} now points at .${normalizeTld(req.body?.to)}.` });
});

// One endpoint for add / retarget / release: all three are the same row, and a
// single form per name keeps the buttons next to the value they act on.
moshpitRouter.post("/pit/:tld/names", requireAuth, async (req, res) => {
  const tld = req.params.tld;
  const label = req.body?.label;
  const args = { tld, label, userId: req.user.id };

  const full = `${normalizeLabel(label)}.${normalizeTld(tld)}`;

  let result, done;
  if (req.body?.release) {
    result = await releaseName(args);
    done = `${full} released.`;
  } else if (req.body?.refeed) {
    result = await setNameFeed({ ...args, feed: req.body?.feed, kind: req.body?.feed_kind });
    // Said differently for the two outcomes: clearing a feed is an action
    // people take deliberately, and "updated" would leave them wondering
    // whether the empty field took.
    done = result.feed ? `${full} now serves its feed.` : `${full} no longer serves a feed.`;
  } else if (req.body?.retarget) {
    result = await setNameTarget({ ...args, target: req.body?.target });
    done = `${full} updated.`;
  } else {
    result = await registerName({ ...args, target: req.body?.target, feed: req.body?.feed, feedKind: req.body?.feed_kind });
    done = `${full} is yours.`;
  }

  if (!result.ok) return back(res, { err: result.error || "could not update that name" });
  back(res, { ok: done });
});

moshpitRouter.post("/pit/:tld/price", requireAuth, async (req, res) => {
  const result = await setTldPrice({
    tld: req.params.tld, userId: req.user.id,
    priceUsd: req.body?.unlist ? null : req.body?.price_usd,
  });
  if (!result.ok) return back(res, { err: result.error || "could not set that price" });
  back(res, {
    ok: result.priceUsd === null
      ? `.${result.tld} is no longer for sale.`
      : `.${result.tld} names now cost $${result.priceUsd}.`,
  });
});

moshpitRouter.post("/pit/:tld/buy", requireAuth, (req, res) => startCheckout(req, res, { json: false }));

moshpitRouter.post("/pit/:tld/exempt", requireAuth, async (req, res) => {
  const result = await setExempt({ tld: req.params.tld, label: req.body?.label, userId: req.user.id });
  if (!result.ok) return back(res, { err: result.error || "could not exempt that name" });
  back(res, { ok: `${normalizeLabel(req.body?.label)}.${req.params.tld} stays put.` });
});
