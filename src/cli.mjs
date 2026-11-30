// The CLI-scripting seam: moshscript verbs that are "just" the moshcode CLI.
//
// moshscript is scripting the moshcode command line. A verb like `agents("claude")`
// runs `moshcode agents claude` — the exact same command a human would type — so
// there is one implementation of every capability (the CLI) and moshscript is a
// second caller of it, not a reimplementation.
//
// cliVerb(name) builds a vocabulary command whose run() shells out to
//   moshcode <name> <...args>
//
// It uses spawnSync with inherited stdio, so the call BLOCKS until the CLI
// finishes — which is exactly right for "scripting the CLI":
//   - the simple no-`await` style works: `install("claude"); agents("claude");`
//     runs one after the other, in order;
//   - interactive engine/tool sessions own the real terminal and hand control
//     back to the script when they exit.
// Under --dry-run it narrates the argv instead of spawning.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { API_ENGINES, ENGINES, aiExecArgs, apiEngineAvailable, pickAiEngine, resolveAnyEngine, runApiEngine } from "./engines.mjs";
import { apiEngineConfig, buildChatRequest } from "./api-engines.mjs";

// Resolve THIS package's own moshcode entrypoint, so scripting stays
// self-referential and doesn't depend on `moshcode` being on PATH.
const MOSHCODE_BIN = fileURLToPath(new URL("../bin/moshcode.mjs", import.meta.url));

/**
 * Run `moshcode <cmd> ...args`, blocking until it exits.
 *
 * Returns { ok, code } — always. A non-zero exit returns { ok: false, code }
 * so scripts can branch on outcomes (`if (!install("foo").ok) …`) without a
 * try/catch. Only truly fatal errors (spawn failures like ENOENT) throw.
 * This is the R8 convention from PRD 0004.
 */
export function runMoshcode(cmd, args, ctx) {
  const argv = [cmd, ...args.map(String)];
  const printable = `moshcode ${argv.join(" ")}`.trimEnd();

  if (ctx.dryRun) {
    ctx.out(`  ▶ ${cmd}(${args.join(", ")}) → would run: ${printable}`);
    // `code` is part of the R8 contract above ("always"), so dry-run has to
    // carry it too — otherwise `if (install("x").code !== 0)` reads undefined
    // and takes the failure branch on a run where nothing was even spawned.
    return { ok: true, code: 0, dryRun: true };
  }

  ctx.out(`  ▶ ${printable}`);
  const res = spawnSync(process.execPath, [MOSHCODE_BIN, ...argv], {
    stdio: "inherit",
    env: { ...process.env, MOSHCODE_NESTED: "1" },
  });
  if (res.error) throw res.error; // truly fatal: spawn itself failed (ENOENT etc.)

  const code = res.status ?? 1;
  if (code !== 0) {
    ctx.out(`  ✗ ${cmd}() exited ${res.signal || code}`);
    return { ok: false, code, signal: res.signal || null };
  }
  return { ok: true, code: 0 };
}

/** A vocabulary command mapping `name(...args)` → `moshcode name ...args`. */
export function cliVerb(name, summary) {
  // `usage` is the call signature `moshcode help <verb>` renders (PRD 0006
  // R14). Every CLI verb has the same one — it forwards its arguments to
  // `moshcode <name>` — so deriving it here means a verb added below is
  // documented by the act of adding it.
  return {
    name,
    summary,
    usage: `${name}(...args)`,
    detail: `runs \`moshcode ${name} ...args\` and returns { ok, code }`,
    run: (ctx, ...args) => runMoshcode(name, args, ctx),
  };
}

/** Who answered a c0mpute ai() call, and what it cost: the network at its rates, or a paid fallback at 2x. */
export function aiAnsweredBy(r) {
  if (r.billed?.by === "fallback") {
    return `${r.provider} ${r.model} (the c0mpute network was busy): $${Number(r.billed.chargedUsd).toFixed(6)} charged to your c0mpute balance, 2x its $${Number(r.billed.costUsd).toFixed(6)} cost`;
  }
  return `c0mpute network${r.model ? ` (${r.model})` : ""}, billed at network rates`;
}

/**
 * ai(prompt, opts?) — run a coding engine HEADLESSLY on `prompt` and RETURN its
 * output as a string (unlike agents()/start(), which hand over the terminal and
 * return nothing). Blocking (spawnSync, stdout captured). opts.engine picks the
 * engine; otherwise the first installed one. Honors dry-run (returns "").
 */
export function runAi(ctx, prompt, opts = {}) {
  if (ctx.dryRun) {
    // narrate without requiring an installed engine — so the fallback has to
    // resolve an alias itself: with nothing installed pickAiEngine() returns
    // null, and handing the raw alias to aiExecArgs threw instead of narrating.
    const engine = (!opts.engine && apiEngineAvailable("c0mpute").available ? "c0mpute" : null) || pickAiEngine(opts.engine) || resolveAnyEngine(opts.engine)?.key || opts.engine || "claude";
    if (Object.hasOwn(API_ENGINES, engine)) {
      const { url } = buildChatRequest(apiEngineConfig(engine), prompt);
      ctx.out(`  🧠 ai(${JSON.stringify(String(prompt).slice(0, 48))}) → would POST: ${url} (${apiEngineConfig(engine).model})`);
      return "";
    }
    const args = aiExecArgs(engine, prompt); // throws only on an unknown engine name
    ctx.out(`  🧠 ai(${JSON.stringify(String(prompt).slice(0, 48))}) → would run: ${engine} ${args.join(" ")}`);
    return "";
  }

  // With no engine named, a signed-in c0mpute account wins: ai() runs on the
  // same network as $(cmd). Otherwise the first installed engine, as before.
  const engine = !opts.engine && apiEngineAvailable("c0mpute").available ? "c0mpute" : pickAiEngine(opts.engine);
  if (!engine) {
    throw new Error(`moshscript: ai() needs an engine: sign in to c0mpute (c0mpute login) for the network's AI, try install("claude"), or set ZAI_API_KEY / PERPLEXITY_API_KEY / FUGU_API_KEY`);
  }
  if (Object.hasOwn(API_ENGINES, engine)) {
    // An API engine is a fetch, so this branch is a promise; ai() is
    // documented as needing await, which is what makes that safe.
    ctx.out(`  🧠 ai() → ${engine}: ${String(prompt).slice(0, 60)}${String(prompt).length > 60 ? "…" : ""}`);
    return runApiEngine(engine, prompt).then((r) => {
      if (!r.ok) throw new Error(`moshscript: ai() → ${engine}: ${r.error}`);
      if (r.provider) ctx.out(`  🧠 ai() ← ${aiAnsweredBy(r)}`);
      return r.output;
    });
  }
  const e = ENGINES[engine];
  const args = aiExecArgs(engine, prompt);
  ctx.out(`  🧠 ai() → ${engine}: ${String(prompt).slice(0, 60)}${String(prompt).length > 60 ? "…" : ""}`);

  const env = { ...process.env };
  for (const k of e.stripEnv || []) delete env[k];
  const res = spawnSync(e.bin, args, { encoding: "utf8", env, maxBuffer: 16 * 1024 * 1024 });
  if (res.error) throw res.error;
  if (res.status !== 0) {
    throw new Error(`moshscript: ai() → ${engine} exited with ${res.signal || res.status}${res.stderr ? `: ${res.stderr.trim().slice(0, 200)}` : ""}`);
  }
  return (res.stdout || "").trim();
}

/** The ai() shortcut as a vocabulary command. */
export const aiVerb = {
  name: "ai",
  summary: "run a coding engine on a prompt and return its output (shortcut)",
  usage: "ai(prompt, { engine })",
  detail: "blocking; returns the engine's stdout as a string. engine defaults to the first installed one. needs await",
  run: (ctx, prompt, opts) => runAi(ctx, prompt, opts),
};
