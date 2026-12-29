// /pricing on the app leads to the public pricing page on the marketing site,
// for a visitor with no session, and it is wired into the server.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
let express = null;
try { express = require("express"); } catch { express = null; }

test("/pricing redirects a signed-out visitor to moshcode.sh/pricing", { skip: !express && "pwa deps not installed" }, async () => {
  const { pricingRouter, PRICING_URL } = await import("../src/routes/pricing.mjs");
  assert.equal(PRICING_URL, "https://moshcode.sh/pricing");
  const app = express();
  app.use(pricingRouter);
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const path of ["/pricing", "/pricing/", "/pricing?ref=nav"]) {
      const res = await fetch(base + path, { redirect: "manual" });
      assert.equal(res.status, 302, path);
      assert.equal(res.headers.get("location"), PRICING_URL, path);
    }
    // Only the page itself: nothing under it, and no other method.
    assert.equal((await fetch(base + "/pricing/packs", { redirect: "manual" })).status, 404);
    assert.equal((await fetch(base + "/pricing", { method: "POST", redirect: "manual" })).status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("the server mounts the pricing route among the public pages", () => {
  const server = readFileSync(new URL("../src/server.mjs", import.meta.url), "utf8");
  assert.match(server, /import \{ pricingRouter \} from "\.\/routes\/pricing\.mjs";/);
  const mounted = server.indexOf("app.use(pricingRouter);");
  assert.ok(mounted > 0, "pricingRouter is mounted");
  // Ahead of the 404 handler, which is the last app.use((req, res) => …).
  assert.ok(mounted < server.indexOf("no such page in the pit"), "before the 404 handler");
});
