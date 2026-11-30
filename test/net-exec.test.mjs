// moshscript on the c0mpute network: the $(cmd) rewrite, shell quoting, the
// API request shape, the network client against a fake c0mpute.com, and the
// local / auto backends through a real script run.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

import {
  buildExecRequest, capInfo, chomp, createNet, execNetwork, execSettings, ExecUnavailable, p2pArgs,
  rewriteSubstitutions, runExec, shellQuote, templateCommand,
} from "../src/net-exec.mjs";
import { runScript } from "../src/runtime.mjs";
import { createRegistry } from "../src/registry.mjs";

const NOKEY = { HOME: "/nonexistent-moshscript-test" };

test("$(cmd) becomes a call with the shell text as one JSON string", () => {
  assert.equal(rewriteSubstitutions("const a = $(uname -m)"), 'const a = $("uname -m")');
  assert.equal(rewriteSubstitutions("x = $( echo  'a b' \"c\" )"), `x = $(${JSON.stringify("echo  'a b' \"c\"")})`);
  // nested $( ) and parens inside the shell text stay in the one command
  assert.equal(rewriteSubstitutions("$(echo $(date +%s) (x))"), `$(${JSON.stringify("echo $(date +%s) (x)")})`);
  // a ) inside shell quotes does not end it
  assert.equal(rewriteSubstitutions("$(printf ')' ; echo \")\")"), `$(${JSON.stringify("printf ')' ; echo \")\"")})`);
  // inside a template expression it is code too
  assert.equal(rewriteSubstitutions("`arch ${$(uname -m)} ok`"), '`arch ${$("uname -m")} ok`');
});

test("strings, template text, comments, regexes and other identifiers are left alone", () => {
  for (const src of [
    `const s = "$(not this)"`,
    `const s = '$(nor this)'`,
    "const t = `text $(stays) ${1 + 1} $(too)`",
    "// $(comment)\nconst x = 1",
    "/* $(block) */ const y = 2",
    "const r = /\\$(x)/g",
    "jq$(x)",
    "obj.$(x)",
    '$("uname -m")',
    "$('uname -m')",
    "$`uname -m`",
  ]) {
    assert.equal(rewriteSubstitutions(src), src, src);
  }
  // division is not a regex: the $( after it is still rewritten
  assert.equal(rewriteSubstitutions("const h = n / 2; const a = $(nproc)"), 'const h = n / 2; const a = $("nproc")');
  // a template whose ${} holds an object literal keeps its braces straight
  assert.equal(rewriteSubstitutions("`${JSON.stringify({a: 1})}` + $(id -u)"), '`${JSON.stringify({a: 1})}` + $("id -u")');
});

test("a comment or a property access just before does not hide the next $(cmd)", () => {
  assert.equal(rewriteSubstitutions("// see $.last.\n$(ls /nope)"), '// see $.last.\n$("ls /nope")');
  assert.equal(rewriteSubstitutions("x = a.b\n$(id)"), 'x = a.b\n$("id")');
});

test("a multi-line command keeps the file's line numbers", () => {
  const out = rewriteSubstitutions("const a = $(echo one\n  two)\nboom()");
  assert.equal(out.split("\n").length, 3);
  assert.equal(out.split("\n")[2], "boom()");
});

test("shellQuote makes every value exactly one word, never a command", () => {
  assert.equal(shellQuote("simple"), "simple");
  assert.equal(shellQuote("a b"), "'a b'");
  assert.equal(shellQuote("it's"), `'it'\\''s'`);
  assert.equal(shellQuote("$(rm -rf /)"), "'$(rm -rf /)'");
  assert.equal(shellQuote("`id`; reboot"), "'`id`; reboot'");
  assert.equal(shellQuote(""), "''");
  assert.equal(shellQuote(null), "''");
  assert.equal(shellQuote(["a", "b c"]), "a 'b c'");
  const evil = `x'; echo pwned; '$(id)`;
  // the shell hands the value back unchanged
  assert.equal(execFileSync("sh", ["-c", `printf %s ${shellQuote(evil)}`], { encoding: "utf8" }), evil);
  const strings = Object.assign(["grep ", " ", ""], { raw: ["grep ", " ", ""] });
  assert.equal(templateCommand(strings, ["a b", "/etc/hosts"]), "grep 'a b' /etc/hosts");
});

test("settings: defaults, env, flags and per-call options", () => {
  const s = execSettings({}, {}, {});
  assert.deepEqual(s, { backend: "network", maxUsd: 0.01, image: "alpine", timeout: null, network: false, stdin: "", env: {} });
  assert.equal(execSettings({}, {}, { MOSH_EXEC: "local", MOSH_EXEC_MAX_USD: "0.05" }).backend, "local");
  assert.equal(execSettings({}, {}, { MOSH_EXEC_MAX_USD: "0.05" }).maxUsd, 0.05);
  assert.equal(execSettings({ backend: "auto" }, { backend: "p2p" }, { MOSH_EXEC: "local" }).backend, "p2p");
  assert.deepEqual(execSettings({}, { env: { N: 3 }, stdin: 7 }, {}).env, { N: "3" });
  assert.throws(() => execSettings({ backend: "cloud" }, {}, {}), /backend must be one of/);
  assert.throws(() => execSettings({ maxUsd: -1 }, {}, {}), /maxUsd/);
  assert.deepEqual(capInfo(0.01), { maxSecs: 90, minCost: 0.0011 });
  assert.equal(capInfo(5).maxSecs, 600);
});

test("the API request: JSON body with the command as data, the c0k_ key as Bearer", () => {
  const s = execSettings({}, { image: "python", stdin: "in", env: { A: "1" } }, {});
  const r = buildExecRequest(`python3 -c 'print(1)'`, s, { key: "c0k_test", url: "https://c0mpute.test" });
  assert.equal(r.url, "https://c0mpute.test/api/v1/exec");
  assert.equal(r.init.method, "POST");
  assert.equal(r.init.headers.authorization, "Bearer c0k_test");
  assert.deepEqual(JSON.parse(r.init.body), { cmd: "python3 -c 'print(1)'", image: "python", max_usd: 0.01, network: false, wait: true, stdin: "in", env: { A: "1" } });
});

test("p2p args put the command after -- as one argv element", () => {
  assert.deepEqual(p2pArgs("echo a; echo b", execSettings({}, {}, {})), ["run", "--stdout", "--json", "--max-price", "0.01", "--", "sh", "-c", "echo a; echo b"]);
});

function fakeApi(responses) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const [status, body] = responses.shift();
    return { status, ok: status >= 200 && status < 300, text: async () => JSON.stringify(body) };
  };
  return { calls, fetch };
}

const env = { C0MPUTE_CHAT_KEY: "c0k_test", C0MPUTE_CHAT_URL: "https://c0mpute.test", HOME: "/nonexistent-moshscript-test" };
const done = { id: "exec_abcdef12", status: "done", exit_code: 0, stdout: "Linux x86_64\n", stderr: "", duration_ms: 412, cost_usd: 0.0011, host: "12D3KooWHost" };

test("network: one POST when it finishes inside the wait, polling the id on 202", async () => {
  const a = fakeApi([[200, done]]);
  const r = await execNetwork("uname -sm", execSettings({}, {}, env), { env, fetch: a.fetch });
  assert.equal(r.stdout, "Linux x86_64\n");
  assert.equal(r.code, 0);
  assert.equal(r.ok, true);
  assert.equal(r.cost_usd, 0.0011);
  assert.equal(r.backend, "network");
  assert.equal(a.calls.length, 1);

  const b = fakeApi([[202, { id: "exec_abcdef12", status: "queued" }], [200, { id: "exec_abcdef12", status: "running" }], [200, { ...done, exit_code: 2 }]]);
  const r2 = await execNetwork("false", execSettings({}, {}, env), { env, fetch: b.fetch });
  assert.equal(r2.code, 2);
  assert.equal(r2.ok, false);
  assert.equal(b.calls[1].url, "https://c0mpute.test/api/v1/exec/exec_abcdef12?wait=25");
  assert.equal(b.calls[1].init.headers.authorization, "Bearer c0k_test");
});

test("network: money and failures are errors with the reason; no key or no host is 'unavailable'", async () => {
  await assert.rejects(execNetwork("x", execSettings({}, {}, NOKEY), { env: NOKEY }), ExecUnavailable);
  const poor = fakeApi([[402, { error: { code: "insufficient_balance", message: "cap $0.01, balance $0", top_up_url: "https://c0mpute.com/checkout" } }]]);
  await assert.rejects(execNetwork("x", execSettings({}, {}, env), { env, fetch: poor.fetch }), /insufficient_balance.*top up: https:\/\/c0mpute.com\/checkout/);
  const nohost = fakeApi([[503, { error: { code: "no_host", message: "no exec host is online" } }]]);
  await assert.rejects(execNetwork("x", execSettings({}, {}, env), { env, fetch: nohost.fetch }), ExecUnavailable);
  const unpaid = fakeApi([[200, { id: "exec_abcdef12", status: "unpaid", error: "not charged" }]]);
  await assert.rejects(execNetwork("x", execSettings({}, {}, env), { env, fetch: unpaid.fetch }), /not paid for/);
  const failed = fakeApi([[200, { id: "exec_abcdef12", status: "failed", error: "nothing ran" }]]);
  await assert.rejects(execNetwork("x", execSettings({}, {}, env), { env, fetch: failed.fetch }), /nothing charged/);
  const offline = { fetch: async () => { throw new TypeError("fetch failed"); } };
  await assert.rejects(execNetwork("x", execSettings({}, {}, env), { env, fetch: offline.fetch }), ExecUnavailable);
});

test("auto falls back to local when the network is out of reach, never on money", async () => {
  const r = await runExec("echo local", execSettings({ backend: "auto" }, {}, NOKEY), { env: NOKEY });
  assert.equal(r.backend, "local");
  assert.equal(r.stdout, "local\n");
  assert.match(r.fallback, /not signed in/);
  const poor = fakeApi([[402, { error: { code: "insufficient_balance", message: "no" } }]]);
  await assert.rejects(runExec("echo x", execSettings({ backend: "auto" }, {}, env), { env, fetch: poor.fetch }), /insufficient_balance/);
});

function script(src, opts = {}) {
  const lines = [];
  return runScript(src, { commands: createRegistry([]), out: (s) => lines.push(s), env: NOKEY, ...opts }).then((r) => ({ ...r, lines }));
}

test("a .mosh script: $(cmd), $`...`, $.last and net.exec on the local backend", async () => {
  const seen = [];
  const reg = createRegistry([{ name: "keep", run: (_c, x) => seen.push(x) }]);
  await runScript(
    `const who = "it's me; $(id)"
     keep($(printf 'hi\\n\\n'))
     keep($\`printf %s \${who}\`)
     keep($(sh -c 'echo err >&2; exit 3'))
     keep($.last.code)
     keep($.last.stderr)
     const all = await Promise.all([net.exec("echo a"), net.exec("echo b")])
     keep(all.map((r) => r.stdout.trim()).join(","))`,
    { commands: reg, out: () => {}, env: NOKEY, exec: { backend: "local" } },
  );
  assert.deepEqual(seen, ["hi", "it's me; $(id)", "", 3, "err\n", "a,b"]);
});

test("--dry-run: $(cmd) narrates where it would run and its price cap, runs nothing", async () => {
  const { lines } = await script(`const x = $(rm -rf /tmp/should-not-run); if (x !== "") throw new Error("ran")`, { dryRun: true, exec: { maxUsd: 0.05 } });
  assert.equal(lines.length, 1);
  assert.match(lines[0], /would run on the c0mpute network \(image alpine, cap \$0.05, up to 490s, from \$0.0011\)/);
});

test("the script's own $ and net shadow ours", async () => {
  const seen = [];
  const reg = createRegistry([{ name: "keep", run: (_c, x) => seen.push(x) }]);
  await runScript(`const $ = (x) => "mine:" + x; keep($("a"))`, { commands: reg, out: () => {}, env: NOKEY });
  assert.deepEqual(seen, ["mine:a"]);
});

test("createNet: $.config changes later calls, bad config throws", () => {
  const ctx = { out: () => {}, env: NOKEY, exec: { backend: "local" }, dryRun: false };
  const { $ } = createNet(ctx);
  assert.equal($("echo one"), "one");
  assert.equal($.last.backend, "local");
  assert.throws(() => $.config({ backend: "moon" }), /backend/);
  assert.equal(chomp("a\n\n"), "a");
});
