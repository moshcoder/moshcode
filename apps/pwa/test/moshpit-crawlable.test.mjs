// Whether a crawler can find the network.
//
// `/n/<name>` is the whole point of the pit being on the clearnet: a name
// nobody holds is a page somebody should be able to *find*. Before this there
// was no robots.txt, no sitemap and no canonical — the pages existed and
// nothing advertised them.
//
// Same harness as moshpit-pit-page.test.mjs: the real router against a
// throwaway libsql file, skipped cleanly when the PWA deps are not installed.
import assert from "node:assert/strict";
import fs from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
let deps = null;
try {
  // express can resolve from a node_modules above the repo, so probe what the
  // router's import graph needs too. The notifications package is import-only
  // (no "require" export condition), hence resolve rather than require.
  require("@libsql/client");
  import.meta.resolve("@profullstack/notifications/server");
  deps = { express: require("express") };
} catch {
  deps = null;
}

const workdir = mkdtempSync(path.join(tmpdir(), "moshcode-crawl-test-"));
process.env.DATABASE_URL = `file:${path.join(workdir, "test.db")}`;
process.env.SESSION_SECRET = "test-secret";
// The app and the pit are different hosts serving the same pages; the pit's
// public face is what these URLs must name.
process.env.PUBLIC_ORIGIN = "https://app.example.test";
process.env.PIT_ORIGIN = "https://pit.example.test";

const ORIGIN = "https://pit.example.test";

async function boot() {
  const { migrate } = await import("../src/migrate.mjs");
  await migrate();
  const { run, db } = await import("../src/db.mjs");
  const { moshpitRouter } = await import("../src/routes/moshpit.mjs");

  await run(`INSERT OR REPLACE INTO users (id,email,created_at) VALUES ('u1','a@b.c',1)`);
  await run(`INSERT INTO moshpit_tlds (tld,user_id,owner_email,created_at) VALUES ('eggs','u1','a@b.c',1)`);
  await run(`INSERT INTO moshpit_names (tld,label,user_id,target,created_at) VALUES ('eggs','scrambled','u1',NULL,1)`);
  await run(`INSERT INTO moshpit_names (tld,label,user_id,target,created_at) VALUES ('eggs','poached','u1',NULL,1)`);

  const app = deps.express();
  app.use((req, _res, next) => { req.csrfToken = () => "csrf"; if (req.query.as === "user") req.user = { id: "u1", email: "a@b.c" }; next(); });
  app.use(moshpitRouter);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = async (p) => {
    const res = await fetch(`${base}${p}`);
    return { status: res.status, type: res.headers.get("content-type") || "", body: await res.text() };
  };
  return { server, db, get };
}

let booted = null;
const app = () => (booted ||= boot());

test.after(() => {
  if (!booted) return;
  booted.then(({ server, db }) => { server.close(); db.close?.(); })
    .finally(() => { try { fs.rmSync(workdir, { recursive: true, force: true }); } catch { /* noop */ } });
});

const skip = { skip: !deps && "apps/pwa deps not installed" };

test("robots.txt invites crawlers to /n/ and points at the sitemap", skip, async () => {
  const { get } = await app();
  const { status, type, body } = await get("/robots.txt");

  assert.equal(status, 200);
  assert.match(type, /text\/plain/);
  assert.match(body, /^User-agent: \*/m);
  assert.match(body, /^Allow: \/n\//m);
  assert.match(body, new RegExp(`^Sitemap: ${ORIGIN}/sitemap\\.xml$`, "m"));
  // The private half of the app has no business being indexed.
  assert.match(body, /^Disallow: \/api\//m);
});

test("the sitemap lists every registered name, and the endings too", skip, async () => {
  const { get } = await app();
  const { status, type, body } = await get("/sitemap.xml");

  assert.equal(status, 200);
  assert.match(type, /xml/);
  assert.ok(body.includes(`<loc>${ORIGIN}/n/scrambled.eggs</loc>`), body);
  assert.ok(body.includes(`<loc>${ORIGIN}/n/poached.eggs</loc>`), body);
  assert.ok(body.includes(`<loc>${ORIGIN}/pit</loc>`), body);

  // `/n/eggs` used to 400, so advertising it would have been a broken link.
  // It is a page now — the ending's own directory — and an ending with names
  // under it is the most findable thing the network has.
  assert.ok(body.includes(`<loc>${ORIGIN}/n/eggs</loc>`), "an ending is a page now");
});

test("a name's page canonicalises to itself and describes itself", skip, async () => {
  const { get } = await app();
  const { status, body } = await get("/n/scrambled.eggs");

  assert.equal(status, 200);
  assert.ok(body.includes(`<link rel="canonical" href="${ORIGIN}/n/scrambled.eggs">`), body.slice(0, 600));
  assert.match(body, /<meta name="description" content="scrambled\.eggs [^"]+">/);
  assert.ok(body.includes(`<meta property="og:url" content="${ORIGIN}/n/scrambled.eggs">`));
});

test("every Moshpit page reports to the one crawlproof project", skip, async () => {
  const { get } = await app();
  const { config } = await import("../src/config.mjs");
  const tag = `<script data-site="${config.crawlproofSite}" src="https://crawlproof.com/stats.js" async></script>`;
  assert.ok(config.crawlproofSite, "the network project id is set by default");

  // A held name, an unclaimed one, an ending and the pit itself: the landing
  // pages anyone arrives on from a resolver, a parked domain or a link.
  for (const url of ["/n/scrambled.eggs", "/n/hawaiian.chicken", "/n/eggs", "/pit"]) {
    const { body } = await get(url);
    const head = body.slice(0, body.indexOf("</head>"));
    assert.ok(head.includes(tag), `${url} has no tracker in its head`);
  }
});

test("registry pages for a name or an ending carry one text ad, signed out only", skip, async () => {
  const { get } = await app();
  const ads = (body) => body.match(/crawlproof\.com\/api\/ads\/frame[^"]*/g) ?? [];
  for (const url of ["/n/scrambled.eggs", "/n/hawaiian.chicken", "/n/eggs"]) {
    const { body } = await get(url);
    assert.equal(ads(body).length, 1, url);
    assert.match(ads(body)[0], /format=text_link$/);
    assert.ok(body.indexOf("api/ads/frame") < body.indexOf("the pit &rarr;") || body.indexOf("api/ads/frame") < body.lastIndexOf("the pit →"), `${url}: not in the content`);
    assert.equal(ads((await get(`${url}?as=user`)).body).length, 0, `${url} signed in`);
  }
  for (const url of ["/pit", "/n/not-held-ending"]) assert.equal(ads((await get(url)).body).length, 0, url);
});

test("the app host is never what a pit page canonicalises to", skip, async () => {
  const { get } = await app();
  const { body } = await get("/n/scrambled.eggs");
  // PUBLIC_ORIGIN is a different host that serves identical pages. Naming it
  // here would point every crawler at the duplicate instead of the original.
  assert.ok(!body.includes("app.example.test"), "canonicalised at the app host");
});

test("an unclaimed name still gets indexable head tags", skip, async () => {
  const { get } = await app();
  // Nobody holds `.chicken`, so this name is unregistered — and still a page
  // worth finding, which is the entire pitch.
  const { status, body } = await get("/n/hawaiian.chicken");

  assert.equal(status, 200);
  assert.ok(body.includes(`<link rel="canonical" href="${ORIGIN}/n/hawaiian.chicken">`));
  assert.match(body, /content="hawaiian\.chicken is unclaimed[^"]*"/);
});
