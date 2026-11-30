// Harness patterns from the coding-agent source study (arXiv 2609.00006):
// classified failure handling, automatic compaction with file restore, and
// verify-on-stop. These drive runAgent with a scripted provider.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { autoCompact, classifyFailure, createSession, isVerifyCommand, runAgent } from "../src/c0agent.mjs";
import { harnessNotice } from "../src/c0agent-repl.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "c0agent-harness-"));

/** Replies from a script; an entry may be a string, a function of the request, or an Error to throw. */
function scripted(replies) {
  const calls = [];
  return {
    calls,
    async stream(req, onToken) {
      calls.push(req);
      let next = replies.shift();
      if (typeof next === "function") next = next(req);
      if (next instanceof Error) throw next;
      const text = next ?? "done";
      onToken(text);
      return { text, model: "fake" };
    },
  };
}

const err = (message, extra = {}) => Object.assign(new Error(message), extra);

test("classifyFailure sorts provider errors into what to do next", () => {
  assert.equal(classifyFailure(err("Network is busy", { code: "network_busy", status: 503 })), "busy");
  assert.equal(classifyFailure(err("c0mpute 429: free daily limit reached")), "billing");
  assert.equal(classifyFailure(err("insufficient balance", { status: 402 })), "billing");
  assert.equal(classifyFailure(err("bad key", { status: 401 })), "auth");
  assert.equal(classifyFailure(err("prompt exceeds the context window of 8192 tokens")), "context");
  assert.equal(classifyFailure(err("payload", { status: 413 })), "context");
  assert.equal(classifyFailure(err("qwen3:4b: stopped streaming for 120s mid-answer", { status: 504, kind: "capacity" })), "capacity");
  assert.equal(classifyFailure(err("fetch failed")), "capacity");
  assert.equal(classifyFailure(err("slow down", { status: 429 })), "capacity");
  assert.equal(classifyFailure(err("empty answer", { kind: "output" })), "output");
  assert.equal(classifyFailure(err("modelName must be a string", { status: 400 })), "invalid");
});

test("isVerifyCommand: tests, builds and running the code count; looking does not", () => {
  for (const c of ["npm test", "pnpm run build", "node --test test/a.test.mjs", "cargo clippy", "go vet ./...", "pytest -q", "node src/a.js", "python3 app.py", "make", "npx tsc --noEmit", "cd app && node index.js"]) {
    assert.ok(isVerifyCommand(c), c);
  }
  for (const c of ["ls -la", "cat a.js", "git diff", "node --version", "echo hi", "grep -rn foo src"]) {
    assert.ok(!isVerifyCommand(c), c);
  }
});

test("runAgent retries a capacity failure and carries on", async () => {
  const provider = scripted([err("no answer for 120s", { status: 504, kind: "capacity" }), "All good."]);
  const session = createSession({ provider, cwd: tmp() });
  session.retryDelayMs = 0;
  const events = [];
  const res = await runAgent({ session, messages: [{ role: "user", content: "hi" }], onEvent: (e) => events.push(e) });
  assert.equal(res.text, "All good.");
  assert.equal(res.error, undefined);
  assert.equal(provider.calls.length, 2);
  const retry = events.find((e) => e.type === "retry_turn");
  assert.equal(retry.reason, "capacity");
  assert.match(harnessNotice(retry), /retrying \(1\)/);
});

test("runAgent gives up on capacity after two retries, and never retries billing", async () => {
  const always = { calls: 0, async stream() { this.calls++; throw err("fetch failed"); } };
  const s1 = createSession({ provider: always, cwd: tmp() });
  s1.retryDelayMs = 0;
  const r1 = await runAgent({ session: s1, messages: [{ role: "user", content: "hi" }] });
  assert.equal(always.calls, 3);
  assert.equal(r1.reason, "capacity");
  assert.match(r1.error, /fetch failed/);

  const broke = { calls: 0, async stream() { this.calls++; throw err("c0mpute 429: free daily limit reached"); } };
  const s2 = createSession({ provider: broke, cwd: tmp() });
  s2.retryDelayMs = 0;
  const r2 = await runAgent({ session: s2, messages: [{ role: "user", content: "hi" }] });
  assert.equal(broke.calls, 1);
  assert.equal(r2.reason, "billing");
});

test("verify-on-stop: an edit with no check since gets one nudge to run something", async () => {
  const dir = tmp();
  const provider = scripted([
    '<tool name="write">{"path": "a.js", "content": "console.log(1)\\n"}</tool>',
    "Done, wrote a.js.",
    (req) => {
      assert.match(req.messages.at(-1).content, /You changed a\.js but have not run anything/);
      return '<tool name="bash">{"command": "node a.js"}</tool>';
    },
    "Ran it: prints 1.",
  ]);
  const session = createSession({ provider, cwd: dir, permissionMode: "yolo" });
  const events = [];
  const res = await runAgent({ session, messages: [{ role: "user", content: "write a.js" }], onEvent: (e) => events.push(e) });
  assert.equal(res.text, "Ran it: prints 1.");
  assert.equal(events.filter((e) => e.type === "verify_nudge").length, 1);
  assert.equal(provider.calls.length, 4);
});

test("verify-on-stop: no nudge after a check, at most one nudge, none in plan mode", async () => {
  const dir = tmp();
  const checked = scripted([
    '<tool name="write">{"path": "b.js", "content": "1\\n"}</tool><tool name="bash">{"command": "node b.js"}</tool>',
    "Done.",
  ]);
  const s1 = createSession({ provider: checked, cwd: dir, permissionMode: "yolo" });
  const ev1 = [];
  await runAgent({ session: s1, messages: [{ role: "user", content: "go" }], onEvent: (e) => ev1.push(e) });
  assert.equal(ev1.filter((e) => e.type === "verify_nudge").length, 0);

  // Ignores the nudge: the second plain answer ends the turn.
  const stubborn = scripted(['<tool name="write">{"path": "c.js", "content": "1\\n"}</tool>', "Done.", "Nothing to run."]);
  const s2 = createSession({ provider: stubborn, cwd: dir, permissionMode: "yolo" });
  const r2 = await runAgent({ session: s2, messages: [{ role: "user", content: "go" }] });
  assert.equal(r2.text, "Nothing to run.");
  assert.equal(stubborn.calls.length, 3);

  // An edit after the check, in the same reply, is unverified again.
  const late = scripted(['<tool name="bash">{"command": "npm test"}</tool><tool name="write">{"path": "d.js", "content": "1\\n"}</tool>', "Done.", "ok"]);
  const s3 = createSession({ provider: late, cwd: dir, permissionMode: "yolo" });
  const ev3 = [];
  await runAgent({ session: s3, messages: [{ role: "user", content: "go" }], onEvent: (e) => ev3.push(e) });
  assert.equal(ev3.filter((e) => e.type === "verify_nudge").length, 1);
});

test("autoCompact summarizes the middle, keeps the task and the tail, and restores edited files", async () => {
  const dir = tmp();
  const file = path.join(dir, "app.js");
  fs.writeFileSync(file, "export const answer = 42;\n");
  const provider = scripted(["Goal: fix app.js. Changed the answer constant. Left: run tests."]);
  const session = createSession({ provider, cwd: dir });
  session.edited.push(file);
  const big = "y".repeat(3000);
  const messages = [{ role: "user", content: "fix app.js" }];
  for (let i = 0; i < 6; i++) messages.push({ role: "assistant", content: `step ${i} ${big}` }, { role: "user", content: `result ${i} ${big}` });
  const events = [];
  const did = await autoCompact(session, messages, { max: 10_000, onEvent: (e) => events.push(e) });
  assert.equal(did, true);
  assert.match(messages[0].content, /^fix app\.js/);
  assert.match(messages[0].content, /Summary so far:\nGoal: fix app\.js/);
  assert.match(messages[0].content, /<file path="app\.js">\nexport const answer = 42;/);
  assert.equal(messages[1].role, "assistant");
  assert.match(messages.at(-1).content, /^result 5/, "the newest exchange stays verbatim");
  for (let i = 1; i < messages.length; i++) assert.notEqual(messages[i].role, messages[i - 1].role, "roles still alternate");
  assert.ok(events[0].after < events[0].before);
  assert.match(provider.calls[0].messages[0].content, /USER: fix app\.js/);
});

test("autoCompact leaves the conversation alone when it fits or the summary fails", async () => {
  const small = [{ role: "user", content: "a" }, { role: "assistant", content: "b" }];
  assert.equal(await autoCompact(createSession({ provider: scripted([]) }), small, { max: 100 }), false);

  const big = "z".repeat(4000);
  const messages = [{ role: "user", content: "task" }];
  for (let i = 0; i < 4; i++) messages.push({ role: "assistant", content: big }, { role: "user", content: big });
  const before = JSON.stringify(messages);
  const events = [];
  const failing = createSession({ provider: scripted([err("fetch failed")]) });
  assert.equal(await autoCompact(failing, messages, { max: 5000, onEvent: (e) => events.push(e) }), false);
  assert.equal(JSON.stringify(messages), before);
  assert.equal(events[0].type, "compact_failed");
});

test("a context-length failure compacts the conversation and retries", async () => {
  const big = "q".repeat(3000);
  const history = [{ role: "user", content: "the task" }];
  for (let i = 0; i < 4; i++) history.push({ role: "assistant", content: `a${i} ${big}` }, { role: "user", content: `u${i} ${big}` });
  const provider = scripted([
    err("prompt exceeds the context window of 4096 tokens"),
    "Summary: working on the task.",
    (req) => {
      assert.match(req.messages[0].content, /Summary so far:\nSummary: working on the task\./);
      return "Finished.";
    },
  ]);
  const session = createSession({ provider, cwd: tmp() });
  const events = [];
  const res = await runAgent({ session, messages: history, onEvent: (e) => events.push(e) });
  assert.equal(res.text, "Finished.");
  assert.deepEqual(events.filter((e) => ["retry_turn", "compacted"].includes(e.type)).map((e) => e.type), ["retry_turn", "compacted"]);
});
