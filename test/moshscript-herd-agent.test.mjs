// herdStart(engine, { agent: true }) from a script must start ONE autonomous
// session, never the engine's agents overview. In the overview a typed prompt
// starts a background job elsewhere, or lands in another of the user's
// sessions, so herdPrompt() would type into the wrong place.
import test from "node:test";
import assert from "node:assert/strict";

import { moshVocabulary } from "../src/commands.mjs";
import { runScript } from "../src/runtime.mjs";
import { ENGINES } from "../src/engines.mjs";

async function narrate(src) {
  const lines = [];
  await runScript(src, { commands: moshVocabulary(), dryRun: true, out: (s) => lines.push(s) });
  return lines.join("\n");
}

test("herdStart({ agent: true }) passes the engine's autonomous flags, not --agent", async () => {
  const out = await narrate('herdStart("claude", { name: "a", agent: true })');
  assert.match(out, /moshcode herd start claude --json --name a --dangerously-skip-permissions/);
  assert.doesNotMatch(out, /--agent\b/);
  assert.ok(ENGINES.claude.agentsView, "claude still has an agents overview; this test guards against it");
});

test("an engine alias resolves to its flags too", async () => {
  const out = await narrate('herdStart("codex", { name: "b", agent: true })');
  for (const flag of ENGINES.codex.agentArgs) assert.ok(out.includes(flag), `missing ${flag}`);
  assert.doesNotMatch(out, / agents\b/);
});

test("without agent the launch is raw", async () => {
  const out = await narrate('herdStart("claude", { name: "c" })');
  assert.match(out, /moshcode herd start claude --json --name c$/m);
});
