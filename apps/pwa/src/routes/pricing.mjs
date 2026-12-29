// /pricing on the app's hosts leads to the public pricing page.
//
// The page lives on the marketing site, moshcode.sh/pricing. It is generated
// from this app's own constants (PACKS in routes/credits.mjs, CHANNEL_COST and
// SIGNUP_BONUS in lib/credits.mjs), so there is one page to keep right, not two.
// Public: it needs no session and touches no database.
import { Router } from "express";

export const PRICING_URL = "https://moshcode.sh/pricing";

export const pricingRouter = Router();

// 302, not 301: a browser caches a 301 for good, and where the page lives is
// this app's to change.
pricingRouter.get(["/pricing", "/pricing/"], (_req, res) => res.redirect(302, PRICING_URL));
