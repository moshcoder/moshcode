// moshscript on the c0mpute network: `$(cmd)`, `` $`cmd ${v}` `` and net.exec().
//
// `$(uname -m)` in a .mosh file is shell-style command substitution, except the
// command runs ON the c0mpute network (c0mpute DIP 0040): c0mpute.com queues it,
// one of its exec hosts runs it in a fresh locked-down container (`sh -c`, no
// network unless asked), and the stdout comes back. Each run is paid from the
// caller's c0mpute balance: $0.001 plus $0.0001 a second, capped per call by
// max_usd. Nothing is charged when nothing ran.
//
//   $(cmd)            literal shell text, rewritten before the script runs
//                     (see rewriteSubstitutions); returns stdout without the
//                     trailing newlines, like a shell. Blocking, so it works
//                     anywhere an expression does, await or not.
//   $`cmd ${v}`       tagged template: every interpolated value is shell-quoted,
//                     so a value can never become a command. Blocking.
//   $.last            { stdout, stderr, code, ok, cost_usd, ... } of the last run
//   net.exec(cmd, o)  the full result as a Promise (for Promise.all fan-out)
//
// Backends: "network" (default: c0mpute.com, needs a c0k_ key from `c0mpute
// login` or /login), "local" (sh -c here, no charge), "p2p" (`c0mpute run`, a
// container.run auction, DIP 0033), "auto" (network when signed in and
// reachable, else local). `moshcode run --exec <backend>` / MOSH_EXEC picks.
//
// The command never passes through a shell on THIS machine for the network and
// p2p backends: it is JSON to the API and one argv element (`sh -c <cmd>`) on
// the host.

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const C0MPUTE_URL = "https://c0mpute.com";
export const BACKENDS = ["network", "local", "p2p", "auto"];
export const IMAGES = ["alpine", "python", "node", "debian"];
export const DEFAULT_MAX_USD = 0.01;
export const BASE_USD = 0.001;
export const PER_SECOND_USD = 0.0001;

const CHILD = fileURLToPath(new URL("./net-exec-child.mjs", import.meta.url));
const nonEmpty = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, "utf8")) || {}; } catch { return {}; } };

/** POSIX shell single-quoting: the value comes out as exactly one word. */
export function shellQuote(v) {
  if (Array.isArray(v)) return v.map(shellQuote).join(" ");
  const s = v === null || v === undefined ? "" : String(v);
  if (s !== "" && /^[A-Za-z0-9_@%+=:,./-]+$/.test(s)) return s;
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

/** The command a `$` tagged template stands for: literal parts as written, values quoted. */
export function templateCommand(strings, values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += shellQuote(values[i]) + strings[i + 1];
  return out;
}

/** The c0mpute.com key (c0k_) and site: C0MPUTE_CHAT_KEY, /login's copy, `c0mpute login`'s copy. */
export function c0mputeKey(env = process.env) {
  const home = env.HOME || (env === process.env ? os.homedir() : null);
  const mosh = home ? readJson(path.join(home, ".moshcode", "c0mpute.json")) : {};
  const cli = home ? readJson(path.join(home, ".c0mpute", "chat.json")) : {};
  const url = (nonEmpty(env.C0MPUTE_CHAT_URL) || nonEmpty(mosh.chatUrl) || nonEmpty(cli.url) || C0MPUTE_URL).replace(/\/+$/, "");
  const isKey = (k) => typeof k === "string" && /^c0[ks]_/.test(k.trim());
  for (const [k, source] of [[env.C0MPUTE_CHAT_KEY, "C0MPUTE_CHAT_KEY"], [mosh.chatKey, "~/.moshcode/c0mpute.json"], [cli.key, "~/.c0mpute/chat.json"]]) {
    if (isKey(k)) return { key: k.trim(), url, source };
  }
  return { key: null, url, source: null };
}

/** Settings for one run: per-call opts over script config over CLI flags/env. */
export function execSettings(base = {}, opts = {}, env = process.env) {
  const pick = (k, envName) => opts[k] ?? base[k] ?? (envName ? nonEmpty(env[envName]) : null);
  const backend = String(pick("backend", "MOSH_EXEC") || "network").toLowerCase();
  if (!BACKENDS.includes(backend)) throw new Error(`moshscript: exec backend must be one of ${BACKENDS.join(", ")}, got ${JSON.stringify(backend)}`);
  const maxUsd = Number(pick("maxUsd", "MOSH_EXEC_MAX_USD") ?? DEFAULT_MAX_USD);
  if (!Number.isFinite(maxUsd) || maxUsd <= 0) throw new Error(`moshscript: maxUsd must be a positive number of dollars`);
  const image = String(pick("image", "MOSH_EXEC_IMAGE") || "alpine");
  const timeout = pick("timeout", "MOSH_EXEC_TIMEOUT");
  return {
    backend,
    maxUsd,
    image,
    timeout: timeout === null || timeout === undefined ? null : Number(timeout),
    network: Boolean(opts.network ?? base.network ?? false),
    stdin: opts.stdin === undefined || opts.stdin === null ? "" : String(opts.stdin),
    env: opts.env && typeof opts.env === "object" ? Object.fromEntries(Object.entries(opts.env).map(([k, v]) => [k, String(v)])) : {},
  };
}

/** The most the cap lets one run last, and what a 1 s run costs. */
export function capInfo(maxUsd) {
  const secs = Math.max(0, Math.floor(Math.round(((maxUsd - BASE_USD) / PER_SECOND_USD) * 1e6) / 1e6));
  return { maxSecs: Math.min(600, secs), minCost: Math.round((BASE_USD + PER_SECOND_USD) * 1e6) / 1e6 };
}

/** The POST /api/v1/exec request. Pure, so the wire shape is tested without a network. */
export function buildExecRequest(cmd, s, { key, url }) {
  const body = { cmd: String(cmd), image: s.image, max_usd: s.maxUsd, network: s.network, wait: true };
  if (s.stdin) body.stdin = s.stdin;
  if (Object.keys(s.env).length) body.env = s.env;
  if (s.timeout) body.timeout_secs = s.timeout;
  return {
    url: `${url}/api/v1/exec`,
    init: {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${key}`, "user-agent": "moshscript" },
      body: JSON.stringify(body),
    },
    body,
  };
}

/** A network/API failure the `auto` backend may fall back to local for. */
export class ExecUnavailable extends Error {}

function normalize(v, backend, extra = {}) {
  const code = Number.isInteger(v.exit_code) ? v.exit_code : null;
  return {
    ok: v.status === "done" ? code === 0 : false,
    code,
    stdout: v.stdout ?? "",
    stderr: v.stderr ?? "",
    stdout_truncated: Boolean(v.stdout_truncated),
    stderr_truncated: Boolean(v.stderr_truncated),
    duration_ms: v.duration_ms ?? null,
    timed_out: Boolean(v.timed_out),
    cost_usd: Number(v.cost_usd ?? 0),
    balance_usd: v.balance_usd ?? null,
    status: v.status ?? null,
    id: v.id ?? null,
    host: v.host ?? null,
    image: v.image ?? null,
    error: v.error ?? null,
    backend,
    ...extra,
  };
}

const TERMINAL = new Set(["done", "failed", "unpaid"]);

/** Run `cmd` on the c0mpute network (c0mpute.com /api/v1/exec). */
export async function execNetwork(cmd, s, { env = process.env, fetch: fetchImpl = globalThis.fetch, deadlineMs = 15 * 60_000 } = {}) {
  const auth = c0mputeKey(env);
  if (!auth.key) throw new ExecUnavailable("not signed in to c0mpute.com: run `c0mpute login` (or /login in moshcode), or set C0MPUTE_CHAT_KEY");
  const { url, init } = buildExecRequest(cmd, s, auth);
  const started = Date.now();
  const call = async (u, i) => {
    let res;
    try {
      res = await fetchImpl(u, { ...i, signal: AbortSignal.timeout(120_000) });
    } catch (e) {
      throw new ExecUnavailable(`c0mpute.com did not answer: ${e?.cause?.code || e?.message || e}`);
    }
    const text = await res.text();
    let body = null;
    try { body = JSON.parse(text); } catch { /* below */ }
    if (res.status === 503 && body?.error?.code === "no_host") throw new ExecUnavailable(`no exec host is online: ${body.error.message}`);
    if (!res.ok && res.status !== 202) {
      const e = body?.error || {};
      const top = e.top_up_url ? ` (top up: ${e.top_up_url})` : "";
      throw new Error(`moshscript: network exec refused (HTTP ${res.status}${e.code ? ` ${e.code}` : ""}): ${e.message || text.slice(0, 200)}${top}`);
    }
    return { status: res.status, body: body || {} };
  };
  let r = await call(url, init);
  while (!TERMINAL.has(r.body.status)) {
    if (!r.body.id) throw new Error(`moshscript: network exec answered without a job id`);
    if (Date.now() - started > deadlineMs) throw new Error(`moshscript: network exec ${r.body.id} is still ${r.body.status} after ${Math.round(deadlineMs / 1000)}s`);
    r = await call(`${auth.url}/api/v1/exec/${encodeURIComponent(r.body.id)}?wait=25`, { method: "GET", headers: { authorization: init.headers.authorization, accept: "application/json" } });
  }
  const v = r.body;
  if (v.status === "unpaid") throw new Error(`moshscript: network exec ran but was not paid for: ${v.error}`);
  if (v.status === "failed") throw new Error(`moshscript: network exec failed (nothing charged): ${v.error}`);
  return normalize(v, "network");
}

/** Run `cmd` here with `sh -c` (the local fallback; free). */
export function execLocalSync(cmd, s) {
  const t = Date.now();
  const res = spawnSync("sh", ["-c", String(cmd)], {
    input: s.stdin,
    encoding: "utf8",
    env: { ...process.env, ...s.env },
    maxBuffer: 64 * 1024 * 1024,
    timeout: (s.timeout || capInfo(s.maxUsd).maxSecs || 60) * 1000,
  });
  if (res.error && res.error.code !== "ETIMEDOUT") throw res.error;
  const timedOut = res.error?.code === "ETIMEDOUT" || res.signal === "SIGTERM";
  const code = res.status ?? (timedOut ? 124 : 1);
  return normalize({ status: "done", exit_code: code, stdout: res.stdout, stderr: res.stderr, duration_ms: Date.now() - t, timed_out: timedOut, cost_usd: 0 }, "local");
}

/** The same, without blocking (for net.exec fan-out). */
export function execLocal(cmd, s) {
  return new Promise((resolve, reject) => {
    const t = Date.now();
    const child = spawn("sh", ["-c", String(cmd)], { env: { ...process.env, ...s.env } });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => { stdout += d; });
    child.stderr.on("data", (d) => { stderr += d; });
    const timer = setTimeout(() => child.kill("SIGTERM"), (s.timeout || capInfo(s.maxUsd).maxSecs || 60) * 1000);
    child.on("error", (e) => { clearTimeout(timer); reject(e); });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      resolve(normalize({ status: "done", exit_code: code ?? (signal ? 124 : 1), stdout, stderr, duration_ms: Date.now() - t, timed_out: signal === "SIGTERM", cost_usd: 0 }, "local"));
    });
    // A command that never reads stdin may exit first: that EPIPE is not an error.
    child.stdin.on("error", () => {});
    if (s.stdin) child.stdin.end(s.stdin);
    else child.stdin.end();
  });
}

/** argv for the p2p backend: `c0mpute run --stdout --json` (container.run auction, DIP 0033). */
export function p2pArgs(cmd, s) {
  const args = ["run", "--stdout", "--json", "--max-price", String(s.maxUsd)];
  for (const [k, v] of Object.entries(s.env)) args.push("-e", `${k}=${v}`);
  args.push("--", "sh", "-c", String(cmd));
  return args;
}

/** Run `cmd` through the local c0mpute node as a container.run job. */
export function execP2p(cmd, s) {
  const res = spawnSync(process.env.C0MPUTE_BIN || "c0mpute", p2pArgs(cmd, s), { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (res.error) throw new ExecUnavailable(res.error.code === "ENOENT" ? "the c0mpute CLI is not installed (curl -fsSL https://c0mpute.com/install.sh | sh)" : res.error.message);
  let j = null;
  try { j = JSON.parse(res.stdout); } catch { /* below */ }
  if (!j) throw new Error(`moshscript: c0mpute run failed (exit ${res.status}): ${(res.stderr || res.stdout || "").trim().slice(-400)}`);
  const r = j.result && typeof j.result === "object" ? { ...j.result, ...j } : j;
  return normalize({
    status: "done",
    exit_code: Number.isInteger(r.exit_code) ? r.exit_code : res.status,
    stdout: typeof r.stdout === "string" ? r.stdout : (r.log_tail ?? ""),
    stderr: typeof r.stderr === "string" ? r.stderr : "",
    duration_ms: r.duration_ms ?? null,
    cost_usd: Number(r.price_usd ?? r.cost_usd ?? 0),
    id: r.job_id ?? r.id ?? null,
  }, "p2p");
}

/** Run one command with the chosen backend (async). `auto` falls back to local when the network is out of reach. */
export async function runExec(cmd, s, deps = {}) {
  if (s.backend === "local") return execLocal(cmd, s);
  if (s.backend === "p2p") return execP2p(cmd, s);
  try {
    return await execNetwork(cmd, s, deps);
  } catch (e) {
    if (s.backend === "auto" && e instanceof ExecUnavailable) {
      const r = await execLocal(cmd, s);
      return { ...r, fallback: e.message };
    }
    throw e;
  }
}

/**
 * Blocking form: the network call runs in a child node process (so `$()`
 * needs no await and works inside plain functions), local runs inline.
 */
export function runExecSync(cmd, s) {
  if (s.backend === "local") return execLocalSync(cmd, s);
  if (s.backend === "p2p") return execP2p(cmd, s);
  const res = spawnSync(process.execPath, [CHILD], {
    input: JSON.stringify({ cmd: String(cmd), settings: s }),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: process.env,
  });
  if (res.error) throw res.error;
  let msg = null;
  try { msg = JSON.parse(res.stdout); } catch { /* below */ }
  if (!msg) throw new Error(`moshscript: network exec helper failed: ${(res.stderr || "").trim().slice(-400)}`);
  if (msg.error) {
    if (s.backend === "auto" && msg.unavailable) return { ...execLocalSync(cmd, s), fallback: msg.error };
    throw new Error(msg.error);
  }
  return msg.result;
}

/** Strip trailing newlines the way a shell's $(...) does. */
export const chomp = (s) => String(s ?? "").replace(/\n+$/, "");

const money = (x) => `$${Number(x || 0).toFixed(4).replace(/0+$/, "").replace(/\.$/, "")}`;

/**
 * The script's `$` and `net` values for one run. `$` is both the tagged
 * template and the target of the `$(...)` rewrite (one string argument).
 */
export function createNet(ctx, deps = {}) {
  let config = {};
  const base = () => ({ ...(ctx.exec || {}), ...config });
  const short = (cmd) => { const t = String(cmd).replace(/\s+/g, " ").trim(); return t.length > 60 ? `${t.slice(0, 57)}...` : t; };

  const narrate = (r, cmd) => {
    const where = r.backend === "network" ? `c0mpute network${r.host ? ` @${String(r.host).slice(-8)}` : ""}` : r.backend;
    const secs = r.duration_ms != null ? ` · ${(r.duration_ms / 1000).toFixed(1)}s` : "";
    const cost = r.backend === "local" ? "" : ` · ${money(r.cost_usd)}`;
    const fb = r.fallback ? ` (fell back to local: ${r.fallback})` : "";
    const code = r.code === 0 ? "" : ` · exit ${r.code}`;
    ctx.out(`  ⚡ $(${short(cmd)}) → ${where}${secs}${cost}${code}${fb}`);
  };

  const dry = (cmd, s) => {
    const cap = capInfo(s.maxUsd);
    const where = s.backend === "local" ? "locally (sh -c, free)" : s.backend === "p2p" ? "on the c0mpute network via c0mpute run (auction)" : `on the c0mpute network (image ${s.image}, cap $${s.maxUsd}, up to ${cap.maxSecs}s, from $${cap.minCost})`;
    ctx.out(`  ⚡ $(${short(cmd)}) → would run ${where}`);
    const r = { ok: true, code: 0, stdout: "", stderr: "", cost_usd: 0, dryRun: true, backend: s.backend, cmd: String(cmd) };
    $.last = r;
    return r;
  };

  const runSync = (cmd) => {
    if (!String(cmd).trim()) throw new Error("moshscript: $() needs a command");
    const s = execSettings(base(), {}, ctx.env || process.env);
    if (ctx.dryRun) return dry(cmd, s);
    const r = runExecSync(cmd, s);
    $.last = r;
    narrate(r, cmd);
    if (r.stderr) process.stderr.write(r.stderr.endsWith("\n") ? r.stderr : `${r.stderr}\n`);
    return r;
  };

  function $(first, ...rest) {
    const cmd = Array.isArray(first) && Array.isArray(first.raw) ? templateCommand(first, rest) : String(first ?? "");
    return chomp(runSync(cmd).stdout);
  }
  $.last = null;
  $.quote = shellQuote;
  /** $.config({ backend, maxUsd, image, timeout, network }) for the rest of the script. */
  $.config = (o = {}) => {
    const next = { ...config, ...o };
    execSettings({ ...(ctx.exec || {}), ...next }, {}, ctx.env || process.env); // throws on a bad value, before it sticks
    config = next;
    return base();
  };
  /** The full result object, blocking. */
  $.run = (cmd, opts = {}) => {
    const s = execSettings(base(), opts, ctx.env || process.env);
    if (ctx.dryRun) return dry(cmd, s);
    const r = runExecSync(cmd, s);
    $.last = r;
    narrate(r, cmd);
    return r;
  };

  const net = {
    /** net.exec(cmd, { image, maxUsd, timeout, network, stdin, env, backend }) → Promise<result>. */
    async exec(cmd, opts = {}) {
      const s = execSettings(base(), opts, ctx.env || process.env);
      if (ctx.dryRun) return dry(cmd, s);
      const r = await runExec(cmd, s, deps);
      $.last = r;
      narrate(r, cmd);
      return r;
    },
    quote: shellQuote,
    config: $.config,
    get last() { return $.last; },
    /** The public price card (GET /api/v1/exec/price). */
    async price() {
      const { url } = c0mputeKey(ctx.env || process.env);
      const res = await (deps.fetch || globalThis.fetch)(`${url}/api/v1/exec/price`, { signal: AbortSignal.timeout(15_000) });
      return res.json();
    },
  };
  return { $, net };
}

// ─── the $( … ) rewrite ──────────────────────────────────────────────────────

const ID_CHAR = /[A-Za-z0-9_$\u0080-￿]/;
const REGEX_AFTER_WORD = new Set(["return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await", "instanceof"]);

/** Read shell text after `$(` up to its matching `)`. Returns the index of that `)` or -1. */
function shellEnd(src, i) {
  let depth = 1;
  while (i < src.length) {
    const c = src[i];
    if (c === "\\") { i += 2; continue; }
    if (c === "'") { const j = src.indexOf("'", i + 1); if (j < 0) return -1; i = j + 1; continue; }
    if (c === '"') {
      i++;
      while (i < src.length && src[i] !== '"') i += src[i] === "\\" ? 2 : 1;
      i++;
      continue;
    }
    if (c === "`") {
      i++;
      while (i < src.length && src[i] !== "`") i += src[i] === "\\" ? 2 : 1;
      i++;
      continue;
    }
    if (c === "(") depth++;
    else if (c === ")") { depth--; if (depth === 0) return i; }
    i++;
  }
  return -1;
}

/** A lone JS string literal inside the parens: `$("uname -m")` is already a call. */
function isStringLiteralCall(text) {
  const t = text.trim();
  if (t.length < 2) return false;
  const q = t[0];
  if (q !== "'" && q !== '"' && q !== "`") return false;
  let i = 1;
  while (i < t.length && t[i] !== q) i += t[i] === "\\" ? 2 : 1;
  return i === t.length - 1 && !(q === "`" && t.includes("${"));
}

/**
 * Rewrite shell-style `$(cmd)` in moshscript source into `$("cmd")`, a call
 * to the network-exec global with the command as a JSON string. Only real
 * code positions are rewritten: string literals, template text, comments and
 * regex literals are copied as they are (template `${...}` expressions are
 * code, so `${$(date)}` works). `foo$(`, `x.$(` and `$("literal")` are
 * left alone. Newlines inside a command are kept inside the call's parens, so
 * error line numbers still match the file.
 */
export function rewriteSubstitutions(src) {
  let out = "";
  let i = 0;
  let lastSig = ""; // last significant code character, for regex-vs-divide
  let lastWord = "";
  const stack = []; // open template literals: brace depth at their `${`
  let braces = 0;

  const copyString = (q) => {
    let j = i + 1;
    while (j < src.length && src[j] !== q) {
      if (src[j] === "\\") j++;
      else if (src[j] === "\n") break;
      j++;
    }
    out += src.slice(i, j + 1);
    i = j + 1;
    lastSig = q;
    lastWord = "";
  };

  // Template text up to the closing backtick or a `${`; returns true when it stopped at `${`.
  const copyTemplateText = () => {
    let j = i;
    while (j < src.length) {
      if (src[j] === "\\") { j += 2; continue; }
      if (src[j] === "`") { out += src.slice(i, j + 1); i = j + 1; lastSig = "`"; lastWord = ""; return false; }
      if (src[j] === "$" && src[j + 1] === "{") { out += src.slice(i, j + 2); i = j + 2; return true; }
      j++;
    }
    out += src.slice(i);
    i = src.length;
    return false;
  };

  while (i < src.length) {
    const c = src[i];
    const d = src[i + 1];
    if (c === "/" && d === "/") {
      const j = src.indexOf("\n", i);
      const end = j < 0 ? src.length : j;
      out += src.slice(i, end);
      i = end;
      continue;
    }
    if (c === "/" && d === "*") {
      const j = src.indexOf("*/", i + 2);
      const end = j < 0 ? src.length : j + 2;
      out += src.slice(i, end);
      i = end;
      continue;
    }
    if (c === "'" || c === '"') { copyString(c); continue; }
    if (c === "`") {
      out += c;
      i++;
      if (copyTemplateText()) { stack.push(braces); braces++; lastSig = "{"; lastWord = ""; }
      continue;
    }
    if (c === "/") {
      const regexOk = lastSig === "" || "(,=:[!&|?{};+-*%<>~^".includes(lastSig) || REGEX_AFTER_WORD.has(lastWord);
      if (regexOk) {
        let j = i + 1;
        let cls = false;
        while (j < src.length && src[j] !== "\n") {
          if (src[j] === "\\") { j += 2; continue; }
          if (src[j] === "[") cls = true;
          else if (src[j] === "]") cls = false;
          else if (src[j] === "/" && !cls) break;
          j++;
        }
        j++;
        while (j < src.length && /[a-z]/i.test(src[j])) j++;
        out += src.slice(i, j);
        i = j;
        lastSig = ")";
        lastWord = "";
        continue;
      }
    }
    if (c === "{") { braces++; out += c; i++; lastSig = c; lastWord = ""; continue; }
    if (c === "}") {
      if (stack.length && braces - 1 === stack[stack.length - 1]) {
        // closes a template `${ … }`: back to template text
        braces--;
        stack.pop();
        out += c;
        i++;
        if (copyTemplateText()) { stack.push(braces); braces++; lastSig = "{"; lastWord = ""; }
        continue;
      }
      braces--;
      out += c;
      i++;
      lastSig = c;
      lastWord = "";
      continue;
    }
    if (c === "$" && d === "(") {
      const prev = out.length ? out[out.length - 1] : "";
      if (!(prev && ID_CHAR.test(prev)) && lastSig !== ".") {
        const end = shellEnd(src, i + 2);
        if (end > 0) {
          const text = src.slice(i + 2, end);
          if (isStringLiteralCall(text)) {
            out += "$(";
            i += 2;
            lastSig = "(";
            lastWord = "";
            continue;
          }
          const lines = (text.match(/\n/g) || []).length;
          out += `$(${JSON.stringify(text.trim())}${"\n".repeat(lines)})`;
          i = end + 1;
          lastSig = ")";
          lastWord = "";
          continue;
        }
      }
    }
    if (ID_CHAR.test(c)) {
      let j = i;
      while (j < src.length && ID_CHAR.test(src[j])) j++;
      lastWord = src.slice(i, j);
      out += lastWord;
      i = j;
      lastSig = "a";
      continue;
    }
    out += c;
    i++;
    if (!/\s/.test(c)) { lastSig = c; lastWord = ""; }
  }
  return out;
}
