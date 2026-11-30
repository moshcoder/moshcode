// The terminal surface of the c0mpute agent: `moshcode agents c0mpute`.
//
// Shaped after Claude Code on purpose, so nobody has to learn it:
//   >            type a task; the agent streams, tool calls print as ● Read(…)
//   /agents      list, create (generated or by hand), show, edit, remove subagents
//   @name task   run one subagent directly
//   & task       run a task in the background; /tasks shows every task's state
//                (Needs input · Working · Completed · Failed · Stopped)
//   shift-tab    cycle permission mode: ask → accept edits → plan → ask
//   esc / ^C     interrupt the running turn; ^C twice at an empty prompt exits
//   -p "task"    print mode: run once, answer on stdout, progress on stderr

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { createPasteJoiner, oneLine, PASTE_OFF, PASTE_ON } from "./c0agent-paste.mjs";
import { spawnSync } from "node:child_process";
import {
  LEAD_AGENT, c0mputeConfig, compactConversation, configFile, createProvider, createSession,
  draftAgent, listModels, runAgent, saveConfig,
} from "./c0agent.mjs";
import {
  ALL_TOOLS, READ_ONLY_TOOLS, agentDirs, findAgent, loadAgents, normalizeTool, removeAgent, renderAgentFile, saveAgent, validName,
} from "./c0agent-defs.mjs";
import { createTaskBoard, liveSummary, readTaskContext, readTasks, renderTaskContext, renderTasks, taskItems, tasksFile } from "./c0agent-tasks.mjs";
import { pickList, viewLines } from "./c0agent-picker.mjs";
import { chatKeyConfig, parseChatCommand } from "./c0chat-commands.mjs";
import { CHAT_HELP_ROWS, createChatHandler, runChatPrint } from "./c0chat-handler.mjs";
import { acid, amber, ash, bone, danger, dim, err, info, ok, warn } from "./ui.mjs";

const MODES = ["ask", "auto-edit", "plan"];
const MODE_LABEL = {
  ask: "ask before edits and commands",
  "auto-edit": "accept edits on",
  plan: "plan mode (read-only)",
  yolo: "bypass permissions",
};

export const USAGE = `moshcode agents c0mpute [options] [prompt]

  a Claude-Code-style coding agent whose model runs on the c0mpute peer network

options:
  -p, --print <prompt>        run once and print the answer (stdin works too)
  -m, --model <name>          model for this session (default: ${"saved, else the best house model"})
  -a, --agent <name>          run as one of your agents instead of the lead agent
  -C, --cwd <dir>             work in <dir> instead of the current directory
  --permission-mode <mode>    ask | auto-edit | plan
  -y, --dangerously-skip-permissions   never ask (use in a container)
  agents [list|show|rm] <n>   manage agent definitions without opening a session
  tasks [clear]               every task and its state: Needs input, Working,
                              Completed, Failed, Stopped (across sessions)

agents live in ./.moshcode/agents and ~/.moshcode/agents (markdown + frontmatter);
Claude Code's .claude/agents are picked up too. key: C0MPUTE_API_KEY or /key.`;

// ─── argument parsing ────────────────────────────────────────────────────────

export function parseArgs(argv) {
  const opts = { print: null, model: null, agent: null, mode: null, cwd: null, words: [], manage: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    // Everything after `--` is the prompt, even words that look like flags.
    if (a === "--") { opts.words.push(...argv.slice(i + 1)); break; }
    if (a === "-h" || a === "--help") opts.help = true;
    else if (a === "-p" || a === "--print") { opts.print = argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[++i] : ""; }
    else if (a === "-m" || a === "--model") opts.model = argv[++i];
    else if (a === "-a" || a === "--agent") opts.agent = argv[++i];
    else if (a === "--permission-mode") opts.mode = argv[++i];
    else if (a === "-C" || a === "--cwd") opts.cwd = argv[++i];
    else if (a === "-y" || a === "--yes" || a === "--dangerously-skip-permissions") opts.mode = "yolo";
    // `agents …` as the first word (after any flags) manages definitions; later it's prompt text.
    else if (!opts.words.length && opts.print == null && (a === "agents" || a === "agent")) { opts.manage = argv.slice(i + 1); break; }
    else if (!opts.words.length && opts.print == null && (a === "tasks" || a === "task")) { opts.manage = ["tasks", ...argv.slice(i + 1)]; break; }
    else opts.words.push(a);
  }
  if (opts.print === "" && opts.words.length) opts.print = opts.words.join(" ");
  return opts;
}

// ─── rendering ───────────────────────────────────────────────────────────────

function toolsLabel(tools) {
  const t = tools.filter((x) => x !== "task");
  if (ALL_TOOLS.filter((x) => x !== "task").every((x) => t.includes(x))) return "all tools";
  if (t.length === READ_ONLY_TOOLS.length && READ_ONLY_TOOLS.every((x) => t.includes(x))) return "read-only";
  return t.join(", ");
}

export function renderAgentList(agents, write) {
  const groups = [
    ["project", "Project agents (.moshcode/agents)"],
    ["user", "Personal agents (~/.moshcode/agents)"],
    ["claude", "Claude Code agents (.claude/agents, read-only)"],
    ["built-in", "Built-in agents"],
  ];
  for (const [source, title] of groups) {
    const list = agents.filter((a) => a.source === source);
    if (!list.length) continue;
    write(bone(title));
    for (const a of list) {
      const shadow = a.shadows.length ? ash(` (overrides ${a.shadows.join(", ")})`) : "";
      write(`  ${acid(a.name)}${shadow} ${ash("·")} ${dim(toolsLabel(a.tools))}${a.model ? ` ${ash("·")} ${dim(a.model)}` : ""}`);
      write(`    ${ash(a.description.length > 110 ? `${a.description.slice(0, 107)}…` : a.description)}`);
    }
    write("");
  }
  write(ash(`/agents new · /agents show <name> · /agents edit <name> · /agents rm <name> · @<name> <task>`));
}

function renderTodos(todos, write) {
  for (const t of todos) {
    const box = t.status === "done" ? acid("☒") : t.status === "in_progress" ? amber("◐") : ash("☐");
    write(`  ${box} ${t.status === "done" ? dim(t.text) : t.text}`);
  }
}

/**
 * The spinner line's label, cut so the whole line fits `columns`. A line wider
 * than the terminal wraps, `\r` then returns only to the last row, and every
 * redraw leaves a copy of the label behind (2026-11-14: a ~120-char "reading
 * the prompt" label printed again and again on a narrower terminal).
 */
export function fitSpinnerLabel(label, suffix, columns) {
  const cols = Number(columns) || 80;
  // frame + space + label + space + suffix, and one spare column so the
  // cursor never sits past the edge.
  const room = cols - 1 - 2 - 1 - [...suffix].length;
  const chars = [...label];
  if (room <= 1) return "";
  return chars.length <= room ? label : `${chars.slice(0, room - 1).join("")}…`;
}

/** Whether the permission prompt needs its own "● <title>" line. */
export function permissionHeader(header, justPrinted) {
  return header !== justPrinted;
}

/** Preview lines for the permission prompt, minus a lone line that only repeats the title. */
export function previewLines(preview, title) {
  const lines = String(preview ?? "").split("\n").slice(0, 24);
  if (lines.length === 1 && lines[0].trim() && String(title ?? "").includes(lines[0].trim())) return [];
  return lines;
}

/** A spinner on one line of stderr that steps aside whenever real output prints. */
function createSpinner(stream = process.stderr) {
  const frames = ["✻", "✳", "✢", "·", "✢", "✳"];
  let timer = null;
  let label = "";
  let started = 0;
  let i = 0;
  let wanted = false; // running, maybe held
  let held = false; // the user is typing a queued message: don't redraw over it
  const tty = stream.isTTY;
  const run = () => { if (!timer) { draw(); timer = setInterval(draw, 120); } };
  const halt = () => { if (timer) { clearInterval(timer); timer = null; if (tty) stream.write("\r\x1b[2K"); } };
  const draw = () => {
    if (!tty) return;
    const secs = Math.round((Date.now() - started) / 1000);
    const suffix = `(${secs}s · esc to interrupt)`;
    const fitted = fitSpinnerLabel(label, suffix, stream.columns);
    stream.write(`\r\x1b[2K${acid(frames[i++ % frames.length])} ${fitted} ${ash(suffix)}`);
  };
  return {
    start(text) {
      label = text;
      if (wanted) return;
      wanted = true;
      started = Date.now();
      if (!held) run();
    },
    label(text) { label = text; },
    stop() {
      wanted = false;
      halt();
    },
    /** Pause redraws while the user types (true), resume them (false). */
    hold(on) {
      held = Boolean(on);
      if (held) halt();
      else if (wanted) run();
    },
    get active() { return wanted; },
  };
}

/** "anthony@profullstack-dev-vienna:e98c6ec2" -> "profullstack-dev-vienna". */
export function shortNode(name) {
  if (!name) return "a node";
  return String(name).replace(/^[^@\s]+@/, "").replace(/:[0-9a-f]{6,}$/i, "");
}

/** "eriktonon/qwen3.8-uncensored:9b" -> "qwen3.8-uncensored:9b" */
export const shortModel = (m) => String(m).replace(/^.*\//, "");

const kTokens = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

const RETRY_WHY = {
  context: "prompt too long for the node: compacting and retrying",
  capacity: "the network did not answer: retrying",
  output: "empty answer: retrying",
};

/** One line for the harness's own events (compaction, retries, verify-on-stop), or null. */
export function harnessNotice(e) {
  if (e.type === "compacted") return `compacted the conversation (~${kTokens(Math.ceil(e.before / 4))} -> ~${kTokens(Math.ceil(e.after / 4))} tokens)`;
  if (e.type === "compact_failed") return `could not compact (${e.error}); continuing with old tool results elided`;
  if (e.type === "retry_turn") return `${RETRY_WHY[e.reason] ?? "retrying"} (${e.attempt})`;
  if (e.type === "verify_nudge") return "changed files were not checked yet: asking the agent to run them before it finishes";
  return null;
}

/**
 * The spinner label for one c0mpute job status. `job` carries what earlier
 * statuses said (node, when writing began) so a later one can use it.
 */
export function statusLabel(status, job, { promptTokens = 0, agent = null, now = Date.now() } = {}) {
  // Always say which model is running: the fallback chain can silently swap it.
  const who = `${agent ? `${agent} · ` : ""}${job.model ? `${shortModel(job.model)} · ` : ""}`;
  const node = shortNode(job.node);
  switch (status.stage) {
    case "queued":
      // The node only reports in with its first token, so this covers its
      // queue AND it reading the prompt (minutes on a CPU node).
      return `${who}${node} has the job · waiting for the first token (queue + reading ~${kTokens(promptTokens)} prompt tokens)`;
    case "started":
      // Infernet's relay to the c0mpute network answers in one piece: no
      // tokens arrive until the whole reply is done, so say that rather than
      // "reading the prompt" for minutes. A second `started` means the job
      // was handed to another node (the first one was too slow).
      if (/c0mpute network/i.test(job.node ?? "")) {
        return job.starts > 1
          ? `${who}first node failed · handed to another node · reply arrives in one piece`
          : `${who}a c0mpute node is on it (~${kTokens(promptTokens)} tokens) · reply arrives in one piece, CPU nodes take 1-5 min`;
      }
      return job.starts > 1
        ? `${who}handed to ${node} · reading the prompt (~${kTokens(promptTokens)} tokens)`
        : `${who}${node} is reading the prompt (~${kTokens(promptTokens)} tokens; a CPU node can take minutes)`;
    case "writing": {
      const secs = (now - (job.writingSince ?? now)) / 1000;
      const rate = secs >= 2 ? ` · ${(status.tokens / secs).toFixed(1)} tok/s` : "";
      return `${who}${node} writing · ${status.tokens} token${status.tokens === 1 ? "" : "s"}${rate}`;
    }
    case "waiting":
      // The network's queue put the job back: no node had a free slot.
      return status.position && status.maxRequeues
        ? `${who}no free node · back in the queue (#${status.position}, try ${status.requeues} of ${status.maxRequeues})`
        : `${who}${status.message ?? "no free node · back in the queue"}`;
    case "retry":
      return `${who}${status.model ?? "model"} unavailable (${status.reason}); trying the next model`;
    default:
      return null;
  }
}

/** The event sink shared by the REPL and print mode. */
function createRenderer({ out, log, spinner, quiet = false }) {
  let atLineStart = true;
  let wroteText = false;
  let lastToolTitle = null;
  const line = (s) => { spinner.stop(); if (!atLineStart) { out("\n"); atLineStart = true; } log(s); };
  const jobs = new Map(); // agent@depth -> {node, writingSince}
  return {
    reset() { wroteText = false; },
    get wroteText() { return wroteText; },
    finish() { spinner.stop(); if (!atLineStart) { out("\n"); atLineStart = true; } },
    /** Title of the top-level tool call just printed (the permission prompt skips repeating it). */
    takeLastToolTitle() { const t = lastToolTitle; lastToolTitle = null; return t; },
    event(e) {
      if (e.type === "waiting") {
        jobs.set(`${e.agent}@${e.depth}`, {});
        const size = e.promptTokens ? ` (~${kTokens(e.promptTokens)} token prompt)` : "";
        spinner.start(e.depth ? `${e.agent} · sending to c0mpute…` : `Sending to c0mpute${size}…`);
        return;
      }
      if (e.type === "status") {
        const key = `${e.agent}@${e.depth}`;
        const job = jobs.get(key) ?? {};
        jobs.set(key, job);
        const s = e.status;
        if (s.node) job.node = s.node;
        if (s.model) job.model = s.model;
        if (s.stage === "started") job.starts = (job.starts ?? 0) + 1;
        if (s.stage === "writing" && job.writingSince == null) job.writingSince = Date.now();
        const label = statusLabel(s, job, { promptTokens: e.promptTokens, agent: e.depth ? e.agent : null });
        if (!label) return;
        // Text is mid-line on stdout: a spinner redraw would wipe it.
        if (!spinner.active && !atLineStart) return;
        if (spinner.active) spinner.label(label); else spinner.start(label);
        return;
      }
      if (e.type === "thinking" && !e.depth) { spinner.label("Thinking…"); return; }
      if (e.type === "text") {
        if (e.depth || quiet) return;
        let t = e.text;
        if (!wroteText) t = t.replace(/^\s+/, "");
        if (!t) return;
        spinner.stop();
        if (!wroteText) { out(`${acid("●")} `); }
        wroteText = true;
        out(t);
        atLineStart = t.endsWith("\n");
        return;
      }
      if (e.type === "turn_end") { if (!e.depth && wroteText && !atLineStart) { out("\n"); atLineStart = true; } wroteText = false; return; }
      if (e.type === "tool_start") {
        if (e.depth) line(`  ${ash("⎿")}  ${dim(`[${e.agent}]`)} ${dim(e.title)}`);
        else line(`${acid("●")} ${bone(e.title)}`);
        lastToolTitle = e.depth ? null : e.title;
        return;
      }
      if (e.type === "tool_end") {
        const r = e.result;
        if (e.depth && r.ok) return;
        const first = String(r.output ?? "").split("\n")[0];
        const pad = e.depth ? "     " : "  ";
        if (!r.ok) line(`${pad}${ash("⎿")}  ${danger(first.length > 140 ? `${first.slice(0, 137)}…` : first)}`);
        else if (e.call.name === "task") line(`${pad}${ash("⎿")}  ${ok(`Done (${r.summary})`)}`);
        else line(`${pad}${ash("⎿")}  ${ash(r.summary || first)}`);
        return;
      }
      if (e.type === "todo" && !e.depth) { spinner.stop(); renderTodos(e.todos, log); return; }
      const notice = harnessNotice(e);
      if (notice) { line(`${e.depth ? "     " : "  "}${ash("⎿")}  ${dim(`${e.depth ? `[${e.agent}] ` : ""}${notice}`)}`); return; }
      if (e.type === "error") line(err(`${e.depth ? `[${e.agent}] ` : ""}${e.error}`));
    },
  };
}

// ─── browsing tasks (arrow keys, live view) ──────────────────────────────────

const isLive = (t) => t?.state === "working" || t?.state === "needs_input";
const canBrowse = () => Boolean(process.stdin.isTTY && process.stdout.isTTY);

/** Other sessions' tasks with the live activity their context file carries. */
export function othersWithActivity(list, { file } = {}) {
  return list.map((t) => {
    if (!isLive(t)) return t;
    const ctx = readTaskContext(t, file ? { file } : undefined);
    return ctx?.activity ? { ...t, activity: ctx.activity } : t;
  });
}

/**
 * Open one task full screen: prompt, conversation, progress and result,
 * following the end while it runs. `find()` re-reads the task (its state
 * moves while you watch); `contextFor(t)` builds what to show. Resolves
 * "back" | "answer" | "stop".
 */
export function viewTask(t, { find = () => t, contextFor, canAnswer = () => false, canStop = () => false } = {}) {
  const cur = () => find() ?? t;
  const keys = {};
  const help = [];
  if (canAnswer(cur())) { keys.return = "answer"; keys.a = "answer"; help.push("enter answer"); }
  if (canStop(cur())) { keys.x = "stop"; help.push("x stop"); }
  return viewLines({
    title: `Task #${t.id}`,
    getLines: () => {
      const c = cur();
      const ctx = contextFor(c) ?? {};
      return renderTaskContext({ ...c, ...ctx, state: c.state, activity: ctx.activity ?? c.activity, pendingTitle: c.pending?.req?.title ?? c.pendingTitle });
    },
    live: () => isLive(cur()),
    keys,
    help: help.join(" · "),
  });
}

/**
 * /tasks as a list you move through: enter opens a task (live while it
 * runs), x stops one. `act(action, task)` handles "answer" and "stop";
 * returning "exit" from it leaves the browser.
 */
export async function browseTasks({ getTasks, contextFor, find, canAnswer, canStop, act = async () => {}, title = "Tasks", startId = null, openFirst = null }) {
  let start = startId;
  let open = openFirst;
  for (;;) {
    let t = open;
    open = null;
    if (!t) {
      const r = await pickList({ title, getItems: () => taskItems(getTasks()), keys: { x: "stop" }, help: "x stop", startId: start });
      if (!r) return;
      start = r.item.id;
      t = r.item.task;
      if (r.action === "stop") { if ((await act("stop", t)) === "exit") return; continue; }
    } else start = `${t.pid}-${t.id}`;
    const res = await viewTask(t, { find: () => find(t), contextFor, canAnswer, canStop });
    if (res === "answer" || res === "stop") { if ((await act(res, find(t) ?? t)) === "exit") return; }
  }
}

// ─── management (no session needed) ──────────────────────────────────────────

export function manageAgents(args, { write = (l) => console.log(l), cwd = process.cwd(), file = tasksFile() } = {}) {
  const [verb = "list", name] = args;
  if (verb === "tasks" && name !== "clear") {
    const all = () => readTasks({ file });
    const find = (t) => all().find((x) => x.id === t.id && x.pid === t.pid) ?? null;
    const contextFor = (t) => readTaskContext(t, { file });
    if (name) {
      const t = all().find((x) => x.id === name.replace(/^#/, ""));
      if (!t) { write(err(`no task #${name.replace(/^#/, "")} — moshcode agents c0mpute tasks lists them`)); return 1; }
      if (!canBrowse()) { for (const l of renderTaskContext({ ...t, ...(contextFor(t) ?? {}) })) write(l); return 0; }
      return viewTask(t, { find: () => find(t), contextFor }).then(() => 0);
    }
    // Another terminal can follow tasks this way while a session runs them.
    if (canBrowse() && all().length) return browseTasks({ getTasks: () => othersWithActivity(all(), { file }), contextFor, find }).then(() => 0);
  }
  if (verb === "tasks") {
    if (name === "clear") {
      const all = readTasks({ file });
      const live = all.filter((t) => t.state === "working" || t.state === "needs_input");
      try { fs.writeFileSync(file, `${JSON.stringify(live, null, 2)}\n`, { mode: 0o600 }); } catch { /* nothing saved yet */ }
      const n = all.length - live.length;
      write(ok(`cleared ${n} finished task${n === 1 ? "" : "s"}`));
      return 0;
    }
    renderTasks(readTasks({ file }), write, { showPid: true });
    return 0;
  }
  if (verb === "list" || verb === "ls") { renderAgentList(loadAgents({ cwd }), write); return 0; }
  if (verb === "show" || verb === "cat") {
    const a = findAgent(name, { cwd });
    if (!a) { write(err(`no agent named "${name}"`)); return 1; }
    write(ash(a.file || `${a.source} agent`));
    write(renderAgentFile(a));
    return 0;
  }
  if (verb === "rm" || verb === "remove" || verb === "delete") {
    try { const a = removeAgent(name, { cwd }); write(ok(`removed ${a.name} (${a.file})`)); return 0; }
    catch (e) { write(err(e.message)); return 1; }
  }
  if (verb === "dirs" || verb === "where") {
    for (const d of agentDirs({ cwd })) write(`${pad8(d.source)} ${d.dir}${d.writable ? "" : ash("  (read-only)")}`);
    return 0;
  }
  write(err(`unknown: agents ${verb}. try list, show <name>, rm <name>, dirs, tasks — or /agents new inside a session`));
  return 1;
}

const pad8 = (s) => s.padEnd(8);

// ─── print mode ──────────────────────────────────────────────────────────────

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8").trim();
}

async function runPrint(prompt, { cfg, opts }) {
  // The c0mpute chat's own commands (/image, /music, /album, /promo, /video,
  // /push, …) run as they do in the chat, not through the model.
  const chatCmd = parseChatCommand(prompt);
  if (chatCmd) return runChatPrint(chatCmd, { cfg, cwd: opts.cwd || process.cwd() });
  const provider = await createProvider(cfg);
  const mode = opts.mode || "ask";
  const session = createSession({
    provider, model: cfg.model, permissionMode: mode, cwd: opts.cwd || process.cwd(),
    // Nobody to ask: refuse, and say how to allow it.
    ask: async () => "no — print mode cannot ask; rerun with --dangerously-skip-permissions or --permission-mode auto-edit",
  });
  const lead = opts.agent ? findAgent(opts.agent, { cwd: session.cwd }) : LEAD_AGENT;
  if (!lead) { console.error(`no agent named "${opts.agent}"`); return 1; }
  const spinner = createSpinner();
  const r = createRenderer({ out: () => {}, log: (l) => process.stderr.write(`${l}\n`), spinner, quiet: true });
  const controller = new AbortController();
  process.once("SIGINT", () => controller.abort());
  const res = await runAgent({ session, agent: lead, messages: [{ role: "user", content: prompt }], signal: controller.signal, onEvent: (e) => r.event(e) });
  r.finish();
  if (res.text) process.stdout.write(`${res.text}\n`);
  if (res.error) { process.stderr.write(`${res.error}\n`); return 1; }
  return 0;
}

// ─── the REPL ────────────────────────────────────────────────────────────────

const HISTORY = () => path.join(os.homedir(), ".moshcode", "c0mpute_history");

function loadHistory() {
  try { return fs.readFileSync(HISTORY(), "utf8").split("\n").filter(Boolean).reverse().slice(0, 500); } catch { return []; }
}

function appendHistory(line) {
  try { fs.mkdirSync(path.dirname(HISTORY()), { recursive: true }); fs.appendFileSync(HISTORY(), `${line.replace(/\n/g, " ")}\n`); } catch { /* best effort */ }
}

const HELP = [
  ["/agents", "list agents · new · show <n> · edit <n> · rm <n> · run <n> <task>"],
  ["@<agent> <task>", "run one subagent directly"],
  ["& [@agent] <task>", "run a task in the background (also /bg)"],
  ["/tasks", "every task: ↑↓ to pick, → or enter to read it (live while it runs), ← back · /tasks <id> · stop <id> · clear"],
  ["/model [name]", "show or switch the model (saved)"],
  ["/models", "models c0mpute serves right now"],
  ["/permissions [mode]", "ask · auto-edit · plan (shift-tab cycles)"],
  ["/todos", "the current checklist"],
  ["/compact", "summarize the conversation to free context"],
  ["/clear", "start a fresh conversation"],
  ["/cost", "calls and estimated tokens this session"],
  ["/key [ik_live_…]", "save a c0mpute key (or show where it comes from)"],
  ["/cwd [dir]", "show or change the working directory"],
  ["/exit", "leave (also ^D)"],
];

export async function c0agentMain(argv = [], { write = (l) => console.log(l) } = {}) {
  const opts = parseArgs(argv);
  if (opts.help) { write(USAGE); return 0; }
  if (opts.manage) return manageAgents(opts.manage, { write, cwd: opts.cwd ? path.resolve(opts.cwd) : process.cwd() });
  const saved = c0mputeConfig();
  const cfg = { ...saved, model: opts.model || saved.model };
  if (opts.cwd) {
    const dir = path.resolve(opts.cwd);
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) { write(err(`not a directory: ${dir}`)); return 1; }
    opts.cwd = dir;
  }
  if (opts.mode && !["ask", "auto-edit", "plan", "yolo"].includes(opts.mode)) { write(err(`unknown permission mode "${opts.mode}"`)); return 1; }

  if (opts.print != null || !process.stdin.isTTY) {
    const prompt = opts.print || opts.words.join(" ") || (!process.stdin.isTTY ? await readStdin() : "");
    if (!prompt) { write(err("nothing to do: pass a prompt with -p")); return 1; }
    return runPrint(prompt, { cfg, opts });
  }
  return repl({ cfg, opts, write });
}

async function repl({ cfg, opts, write }) {
  const provider = await createProvider(cfg);
  let busy = null; // AbortController of the running turn
  const spinner = createSpinner();
  // While a turn runs, the user may be typing the next message on the
  // `queue >` line. Output then clears that line, prints, and redraws it, so
  // neither the spinner nor the agent's output eats what they typed.
  let typing = false;
  let rlRef = null;
  const redrawInput = () => { if (typing && rlRef) rlRef.prompt(true); };
  const out = (s) => {
    if (!typing) { process.stdout.write(s); return; }
    process.stdout.write(`\r\x1b[2K${s}${s.endsWith("\n") ? "" : "\n"}`);
    redrawInput();
  };
  const log = (s) => {
    if (!typing) { process.stdout.write(`${s}\n`); return; }
    process.stdout.write(`\r\x1b[2K${s}\n`);
    redrawInput();
  };
  const renderer = createRenderer({ out, log, spinner });
  const startTyping = () => {
    if (typing || !busy) return;
    typing = true;
    spinner.hold(true);
    rlRef.setPrompt(`${ash("queue")} ${acid(">")} `);
    rlRef.prompt(true);
  };

  readline.emitKeypressEvents(process.stdin);
  // Registered before readline's own listener, so shift-tab can tell the
  // completer (which readline also runs for shift-tab) to stand down.
  let shiftTab = false;
  const paste = createPasteJoiner();
  const onKey = (_s, key) => {
    if (!key) return;
    paste.key(key.name);
    if (key.name === "paste-end") {
      // Say the block is waiting, then redraw the prompt with its last line.
      setImmediate(() => {
        const n = paste.held + (rl.line ? 1 : 0);
        if (!paste.held) return;
        process.stdout.write(`\r\x1b[2K${ash(`  [${n} lines pasted · Enter sends them as one message]`)}\n`);
        rl.prompt(true);
      });
      return;
    }
    if (key.name === "escape" && busy) { busy.abort(); return; }
    // A printable key while a turn runs: open the `queue >` line first.
    if (busy && !questioning && !key.ctrl && !key.meta && key.name !== "return" && key.name !== "enter"
      && typeof key.sequence === "string" && key.sequence.length === 1 && key.sequence >= " ") startTyping();
    if (key.name === "tab" && key.shift) {
      shiftTab = true;
      if (busy) return;
      const i = MODES.indexOf(session.permissionMode);
      session.permissionMode = MODES[(i + 1) % MODES.length];
      setImmediate(() => { process.stdout.write("\r\x1b[2K"); prompt(); rl.write(null, { ctrl: true, name: "e" }); });
    }
  };
  process.stdin.prependListener("keypress", onKey);
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    history: loadHistory(),
    historySize: 500,
    terminal: true,
    completer: (line) => {
      if (shiftTab) { shiftTab = false; return [[], line]; }
      const words = ["/agents", "/tasks", "/bg", "/model", "/models", "/permissions", "/todos", "/compact", "/clear", "/cost", "/key", "/cwd", "/exit", "/help",
        "/image", "/video", "/music", "/album", "/promo", "/push", "/connect", "/plugin", "/login",
        ...loadAgents({ cwd: session.cwd }).map((a) => `@${a.name}`)];
      const last = line.split(/\s+/).pop();
      const hits = words.filter((w) => w.startsWith(last));
      return [hits.length ? hits : [], last];
    },
  });
  rlRef = rl;
  // Bracketed paste, so a pasted block arrives as one message (see
  // c0agent-paste.mjs). Off again on the way out, or the shell would get the
  // markers around everything pasted into it afterwards.
  const bracketed = Boolean(process.stdout.isTTY);
  const pasteOff = () => { if (bracketed) process.stdout.write(PASTE_OFF); };
  if (bracketed) { process.stdout.write(PASTE_ON); process.once("exit", pasteOff); }

  // One question at a time: parallel subagents can each want permission.
  let asking = Promise.resolve();
  let questioning = 0;
  const question = (q) => {
    questioning += 1;
    return new Promise((resolve) => rl.question(q, (a) => { questioning -= 1; resolve(a); }));
  };
  const promptPermission = async (req) => {
    spinner.stop();
    const header = req.agent && req.agent !== "c0mpute" ? `[${req.agent}] ${req.title}` : req.title;
    // tool_start already printed "● <title>" right above: saying it again
    // (and the command again as its preview) showed every call 2-3 times.
    if (permissionHeader(header, renderer.takeLastToolTitle())) { log(""); log(`${amber("●")} ${bone(header)}`); }
    for (const l of previewLines(req.preview, req.title)) {
      log(`  ${l.startsWith("+ ") ? acid(l) : l.startsWith("- ") ? danger(l) : dim(l)}`);
    }
    const a = (await question(`  ${bone("Allow?")} ${ash("[y]es · [a]lways for this session · [n]o, or type what to do instead")} `)).trim();
    if (/^(y|yes)$/i.test(a) || a === "") return "yes";
    if (/^(a|always)$/i.test(a)) return "always";
    if (/^(n|no)$/i.test(a)) return "no";
    return a;
  };
  const askPermission = (req) => {
    const p = asking.then(() => {
      if (current) board.update(current, { state: "needs_input", pending: { req } });
      return promptPermission(req).finally(() => { if (current) board.update(current, { state: "working", pending: null }); });
    });
    asking = p.catch(() => {});
    return p;
  };

  // ── tasks: every turn is one; `&` runs one in the background ──
  // Background transitions are announced above the prompt when idle, and
  // held until the next prompt while a turn streams or a question is open.
  const notes = [];
  const flushNotes = () => { while (notes.length) log(notes.shift()); };
  const announce = (s) => {
    notes.push(s);
    if (busy || questioning || !rl) return;
    process.stdout.write("\r\x1b[2K");
    flushNotes();
    prompt();
  };
  let current = null; // the foreground task
  const board = createTaskBoard({
    onChange: (t, before) => {
      if (!t.background || before == null) return;
      const id = ash(`#${t.id}`);
      if (t.state === "needs_input") announce(`${amber("●")} ${id} needs input: ${t.pending?.req?.title ?? "an answer"} ${ash(`— /tasks ${t.id} to answer`)}`);
      else if (t.state === "completed") {
        const first = String(t.result ?? "").trim().split("\n")[0];
        announce(`${acid("✓")} ${id} completed${first ? `: ${dim(first.length > 90 ? `${first.slice(0, 89)}…` : first)}` : ""} ${ash(`— /tasks ${t.id}`)}`);
      } else if (t.state === "failed") announce(`${danger("✗")} ${id} failed: ${t.error} ${ash(`— /tasks ${t.id}`)}`);
      else if (t.state === "stopped") announce(`${ash("■")} ${id} stopped`);
    },
  });
  const trackEvent = (t, e, jobs) => {
    if (e.type === "text" && !e.depth) { board.stream(t, e.text); return; }
    if (e.type === "turn_end" && !e.depth) board.stream(t, null);
    if (e.type === "waiting") board.update(t, { activity: e.depth ? `${e.agent} · sending to c0mpute` : "sending to c0mpute" });
    else if (e.type === "status") {
      const key = `${e.agent}@${e.depth}`;
      const job = jobs.get(key) ?? {};
      jobs.set(key, job);
      if (e.status.node) job.node = e.status.node;
      if (e.status.model) job.model = e.status.model;
      if (e.status.stage === "started") job.starts = (job.starts ?? 0) + 1;
      if (e.status.stage === "writing" && job.writingSince == null) job.writingSince = Date.now();
      const label = statusLabel(e.status, job, { promptTokens: e.promptTokens, agent: e.depth ? e.agent : null });
      if (label) board.update(t, { activity: label });
    } else if (e.type === "tool_start") {
      const title = e.depth ? `[${e.agent}] ${e.title}` : e.title;
      board.note(t, `● ${title}`);
      board.update(t, { activity: title });
    } else if (e.type === "tool_end" && !e.result.ok) {
      board.note(t, `  ⎿ ${String(e.result.output ?? "").split("\n")[0].slice(0, 200)}`);
    } else if (harnessNotice(e)) board.note(t, `  ⎿ ${harnessNotice(e)}`);
    else if (e.type === "error") board.note(t, `  ⎿ ${e.error}`);
  };
  const finishTask = (t, res) => {
    if (res?.error === "interrupted") board.update(t, { state: "stopped", activity: "interrupted", result: res.text || null });
    else if (res?.error && res.error !== "step limit") board.update(t, { state: "failed", error: res.error, result: res.text || null });
    else board.update(t, { state: "completed", activity: "done", result: res?.text ?? "" });
  };
  const liveBackground = () => board.tasks.filter((t) => t.background && (t.state === "working" || t.state === "needs_input"));

  function runBackground(agent, content) {
    const t = board.add({ title: content, prompt: content, agent: agent.name, background: true, cwd: session.cwd });
    const controller = new AbortController();
    t.controller = controller;
    // Its own view of the session: launch cwd, own todos, and permission
    // prompts that park the task as Needs input instead of grabbing the prompt.
    // Usage, the always-allow list and the live permission mode stay shared.
    const sub = Object.create(session);
    sub.cwd = session.cwd;
    sub.todos = [];
    sub.ask = (req) => new Promise((resolve) => board.update(t, { state: "needs_input", pending: { req, resolve } }));
    const jobs = new Map();
    const asLead = agent === lead;
    const convo = [{ role: "user", content }];
    board.attach(t, convo);
    runAgent({ session: sub, agent, messages: convo, depth: asLead ? 0 : 1, signal: controller.signal, onEvent: (e) => trackEvent(t, e, jobs) })
      .then((res) => finishTask(t, res), (e) => board.update(t, { state: "failed", error: String(e?.message || e) }));
    log(`${acid("◐")} ${ash(`#${t.id}`)} running in the background${asLead ? "" : ` as @${agent.name}`} ${ash("— /tasks to watch it")}`);
    return t;
  }

  function stopTask(t) {
    if (t.state !== "working" && t.state !== "needs_input") return false;
    t.userStopped = true; // a later session must not pick a stopped media job back up
    t.controller?.abort();
    if (t.pending?.resolve) { t.pending.resolve("no"); }
    return true;
  }

  // The browser owns the screen and keyboard; background announcements wait.
  const browse = async (opts = {}) => {
    questioning += 1;
    try {
      await browseTasks({
        getTasks: () => [...board.tasks, ...othersWithActivity(readTasks().filter((x) => x.pid !== process.pid))],
        find: (t) => (t.pid === process.pid ? board.find(t.id) : readTasks().find((x) => x.id === t.id && x.pid === t.pid)) ?? null,
        contextFor: (t) => (t.pid === process.pid ? board.contextOf(t) : readTaskContext(t)),
        canAnswer: (t) => t.pid === process.pid && t.state === "needs_input" && Boolean(t.pending?.resolve),
        canStop: (t) => t.pid === process.pid && isLive(t) && t !== current,
        act: async (action, t) => {
          if (action === "stop") {
            if (t.pid !== process.pid) return null;
            stopTask(t);
            return null;
          }
          return "exit"; // answer: back to the prompt, then ask
        },
        ...opts,
      });
    } finally { questioning -= 1; }
    process.stdout.write("\r\x1b[2K");
  };
  const answerAfterBrowse = async () => {
    // A task left Needs input after browsing gets its question now.
    const t = board.tasks.find((x) => x.state === "needs_input" && x.pending?.resolve && x.answerNext);
    if (t) await tasksCommand([t.id]); // answerNext set: tasksCommand asks instead of reopening the viewer
  };

  async function tasksCommand(args) {
    const [verb, ...rest] = args;
    if ((!verb || verb === "list" || verb === "ls") && canBrowse()) {
      await browse({
        act: async (action, t) => {
          if (action === "stop") { if (t.pid === process.pid) stopTask(t); return null; }
          t.answerNext = true;
          return "exit";
        },
      });
      await answerAfterBrowse();
      return;
    }
    if (!verb || verb === "list" || verb === "ls") {
      const others = readTasks().filter((x) => x.pid !== process.pid);
      renderTasks([...board.tasks, ...others], log, { showPid: true });
      return;
    }
    if (verb === "clear") { const n = board.clearFinished(); log(ok(`cleared ${n} finished task${n === 1 ? "" : "s"}`)); return; }
    if (verb === "stop" || verb === "kill" || verb === "cancel") {
      const t = board.find(rest[0]);
      if (!t) { log(err(`no task #${rest[0] ?? ""} in this session — /tasks`)); return; }
      if (t === current) { log(ash("  that's the turn in front of you: esc stops it")); return; }
      log(stopTask(t) ? ok(`stopping #${t.id}`) : ash(`  #${t.id} is already ${t.state}`));
      return;
    }
    const t = board.find(verb);
    if (!t) {
      const other = readTasks().find((x) => x.id === verb.replace(/^#/, ""));
      if (other && canBrowse()) { await browse({ openFirst: other }); return; }
      if (other) { for (const l of renderTaskContext({ ...other, ...(readTaskContext(other) ?? {}) })) log(l); return; }
      log(err(`no task #${verb} — /tasks lists them`));
      return;
    }
    // `/tasks <id>` on a terminal: the task full screen (live while it runs).
    if (canBrowse() && !t.answerNext) {
      await browse({
        openFirst: t,
        act: async (action, x) => {
          if (action === "stop") { stopTask(x); return null; }
          x.answerNext = true;
          return "exit";
        },
      });
      if (!(t.answerNext && t.state === "needs_input" && t.pending?.resolve)) { t.answerNext = false; return; }
    }
    t.answerNext = false;
    const icon = { needs_input: amber("●"), working: acid("◐"), completed: acid("✓"), failed: danger("✗"), stopped: ash("■") }[t.state];
    log(`${icon} ${ash(`#${t.id}`)} ${bone(t.title)}`);
    log(`  ${ash("state")} ${t.state.replace("_", " ")}   ${ash("agent")} ${t.agent}   ${ash("cwd")} ${t.cwd}`);
    for (const l of t.log.slice(-15)) log(`  ${dim(l)}`);
    if (t.state === "working") log(`  ${ash("⎿")}  ${dim(t.activity)}`);
    if (t.error) log(`  ${danger(t.error)}`);
    if (t.result) { log(`${acid("●")} ${bone("result")}`); log(t.result); }
    if (t.state === "needs_input" && t.pending?.resolve) {
      const { req, resolve } = t.pending;
      const answer = await promptPermission(req);
      board.update(t, { state: "working", pending: null, activity: `answered: ${answer}` });
      resolve(answer);
    }
  }

  const session = createSession({ provider, model: cfg.model, cwd: opts.cwd || process.cwd(), permissionMode: opts.mode || cfg.permissionMode || "ask", ask: askPermission });
  const lead = opts.agent ? findAgent(opts.agent, { cwd: session.cwd }) : LEAD_AGENT;
  if (!lead) { write(err(`no agent named "${opts.agent}"`)); rl.close(); return 1; }
  let messages = [];
  // What the c0mpute chat commands need: a transcript for /push's page and
  // every media result this session made.
  const transcript = [];
  const media = [];
  const chatHandle = createChatHandler({
    cfg,
    cwd: () => session.cwd,
    log: (l) => log(l),
    board,
    transcript,
    media,
    pushNode: () => { try { return JSON.parse(fs.readFileSync(configFile(), "utf8")).pushNode ?? null; } catch { return null; } },
    status: (l) => spinner.label(l),
    foreground: async (fn) => {
      busy = new AbortController();
      spinner.start("working…");
      try { return await fn(busy.signal); } finally { spinner.stop(); busy = null; }
    },
  });

  // Media jobs an ended session left running carry on here (see resumeOrphans).
  try {
    for (const { from, to } of chatHandle.resumeOrphans?.() ?? []) log(`${ash(`#${from}`)} ${ash("→")} ${ash(`#${to}`)} ${ash("picked back up: the network kept the job while moshcode was away")}`);
  } catch { /* never block the session on this */ }

  const prompt = () => {
    flushNotes();
    const mode = session.permissionMode === "ask" ? "" : `${amber(`⏵⏵ ${MODE_LABEL[session.permissionMode]}`)} `;
    const live = liveSummary(board.tasks);
    rl.setPrompt(`${live ? `${ash("[")}${live}${ash("]")} ` : ""}${mode}${acid(">")} `);
    rl.prompt(true);
  };
  let lastInt = 0;
  rl.on("SIGINT", () => {
    if (busy) { busy.abort(); return; }
    if (rl.line || paste.held) { paste.clear(); rl.write(null, { ctrl: true, name: "u" }); return; }
    if (Date.now() - lastInt < 1500) { rl.close(); return; }
    lastInt = Date.now();
    log(ash("\n(press ^C again to exit)"));
    prompt();
  });

  // Banner.
  log("");
  log(`${acid("✻")} ${bone("c0mpute agent")} ${ash("— moshcode")}`);
  log(`  ${ash("model")} ${cfg.model}   ${ash("cwd")} ${session.cwd}`);
  log(`  ${ash("key")}   ${cfg.apiKey ? `${cfg.apiKey.slice(0, 8)}… ${ash(`(${cfg.keySource})`)}` : amber("none: free tier, 10 prompts a day — /key ik_live_… to add one")}`);
  log(`  ${ash("prompts and tool output go to the peer node that takes each job; keep secrets out")}`);
  if (session.permissionMode === "yolo") log(`  ${warn("permissions bypassed: every edit and command runs without asking")}`);
  { const chat = chatKeyConfig(); log(`  ${ash("media")} /image /music /album /promo /video ${ash(chat.key ? "· c0mpute.com account (/push, /plugin ready)" : "· /login for /push, /connect, /plugin")}`); }
  log(`  ${ash("/help for commands · /agents for subagents · @agent to run one")}`);
  log("");

  const runTurn = async (agent, content, { asSub = false } = {}) => {
    busy = new AbortController();
    renderer.reset();
    const started = Date.now();
    const task = board.add({ title: content, prompt: content, agent: agent.name, background: false, cwd: session.cwd });
    current = task;
    const jobs = new Map();
    const onEvent = (e) => { trackEvent(task, e, jobs); renderer.event(e); };
    let res;
    try {
      if (asSub) {
        const convo = [{ role: "user", content }];
        board.attach(task, convo);
        res = await runAgent({ session, agent, messages: convo, depth: 1, signal: busy.signal, onEvent });
        renderer.finish();
        if (res.text) { log(`${acid("●")} ${bone(`[${agent.name}]`)}`); log(res.text); }
      } else {
        board.attach(task, messages, messages.length);
        messages.push({ role: "user", content });
        res = await runAgent({ session, agent, messages, signal: busy.signal, onEvent });
        renderer.finish();
        transcript.push({ role: "user", content }, ...(res?.text ? [{ role: "assistant", content: res.text }] : []));
      }
    } catch (e) {
      res = { error: String(e?.message || e) };
      throw e;
    } finally {
      busy = null;
      current = null;
      typing = false;
      spinner.stop();
      spinner.hold(false);
      finishTask(task, res);
    }
    if (res?.error === "interrupted") log(amber("  ⎿ interrupted · what should c0mpute do instead?"));
    else if (res?.error && res.error !== "step limit") log(err(res.error));
    log(ash(`  ${Math.round((Date.now() - started) / 1000)}s`));
  };

  const commands = {
    help: () => {
      for (const [c, d] of HELP) log(`  ${acid(c.padEnd(22))} ${ash(d)}`);
      log("");
      log(bone("  c0mpute chat commands"));
      for (const [c, d] of CHAT_HELP_ROWS) log(`  ${acid(c)}\n      ${ash(d)}`);
      log(ash("  anything else is a task for the agent"));
    },
    clear: () => { messages = []; session.todos = []; log(ok("new conversation")); },
    cost: () => log(`  ${session.usage.calls} model calls · ~${session.usage.inputTokens.toLocaleString()} in / ~${session.usage.outputTokens.toLocaleString()} out tokens ${ash("(estimated)")}`),
    todos: () => (session.todos.length ? renderTodos(session.todos, log) : log(ash("  no todos"))),
    cwd: (args) => {
      if (!args[0]) { log(`  ${session.cwd}`); return; }
      const dir = path.resolve(session.cwd, args[0].replace(/^~(?=\/|$)/, os.homedir()));
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) { log(err(`not a directory: ${dir}`)); return; }
      session.cwd = dir;
      log(ok(dir));
    },
    permissions: (args) => {
      if (!args[0]) { log(`  ${MODE_LABEL[session.permissionMode]} ${ash(`(${session.permissionMode})`)}`); return; }
      if (!["ask", "auto-edit", "plan", "yolo"].includes(args[0])) { log(err("modes: ask, auto-edit, plan, yolo")); return; }
      session.permissionMode = args[0];
      log(ok(MODE_LABEL[args[0]]));
    },
    model: (args) => {
      if (!args[0]) { log(`  ${session.model}`); return; }
      session.model = args[0];
      saveConfig({ model: args[0] });
      log(ok(`model ${args[0]} ${ash("(saved)")}`));
    },
    models: async () => {
      const ids = await listModels();
      for (const id of ids) log(`  ${id === session.model ? acid("●") : " "} ${id}`);
    },
    key: (args) => {
      if (!args[0]) {
        const c = c0mputeConfig();
        log(c.apiKey ? `  ${c.apiKey.slice(0, 8)}… from ${c.keySource}` : `  ${amber("no key")} ${ash("— free tier, 10 prompts a day. get an ik_live_ key at infernetprotocol.com, then /key <it>")}`);
        return;
      }
      if (!/^(ik_live_|c0k_|ifc_)/.test(args[0])) log(warn("that doesn't look like a c0mpute key (ik_live_…); saving it anyway"));
      const file = saveConfig({ apiKey: args[0] });
      log(ok(`saved to ${file} (0600) — takes effect next session`));
    },
    compact: async () => {
      if (!messages.length) { log(ash("  nothing to compact")); return; }
      busy = new AbortController();
      spinner.start("Compacting…");
      try { const s = await compactConversation(session, messages, { signal: busy.signal }); spinner.stop(); log(ok("compacted")); log(dim(s)); }
      catch (e) { spinner.stop(); log(err(String(e.message || e))); }
      finally { busy = null; }
    },
    agents: (args) => agentsCommand(args),
    tasks: (args) => tasksCommand(args),
    bg: (args) => background(args.join(" ")),
  };

  function background(text) {
    const m = text.trim().match(/^@([a-z0-9-]+)\s*([\s\S]*)$/i);
    const agent = m ? findAgent(m[1], { cwd: session.cwd }) : lead;
    const task = (m ? m[2] : text).trim();
    if (!agent) { log(err(`no agent named "${m[1]}" — /agents to list them`)); return; }
    if (!task) { log(err("usage: & [@agent] <task>")); return; }
    runBackground(agent, task);
  }

  async function agentsCommand(args) {
    const [verb, ...rest] = args;
    if ((!verb || verb === "list") && canBrowse()) {
      // Like Claude Code's agents view: tasks first (enter follows one live),
      // then every agent (enter shows its definition, e edits it).
      questioning += 1;
      let start = null;
      try {
        for (;;) {
          const tasks = () => [...board.tasks, ...othersWithActivity(readTasks().filter((x) => x.pid !== process.pid))];
          const agents = loadAgents({ cwd: session.cwd });
          const r = await pickList({
            title: "Agents",
            startId: start,
            keys: { e: "edit", x: "stop" },
            help: "e edit agent · x stop task",
            getItems: () => [
              ...taskItems(tasks()),
              { header: "Agents" },
              ...agents.map((a) => ({ id: `agent:${a.name}`, agent: a, label: `${acid(a.name)} ${ash(`· ${a.source}`)} ${dim(toolsLabel(a.tools))}${a.model ? ` ${ash("·")} ${dim(a.model)}` : ""}`, sub: ash(a.description.length > 110 ? `${a.description.slice(0, 107)}…` : a.description) })),
            ],
          });
          if (!r) break;
          start = r.item.id;
          if (r.item.task) {
            const t = r.item.task;
            if (r.action === "stop") { if (t.pid === process.pid && t !== current) stopTask(t); continue; }
            if (r.action !== "open") continue;
            questioning -= 1;
            try { await tasksCommand([t.id]); } finally { questioning += 1; }
            continue;
          }
          const a = r.item.agent;
          if (r.action === "edit") { questioning -= 1; try { await agentsCommand(["edit", a.name]); } finally { questioning += 1; } continue; }
          if (r.action === "open") {
            await viewLines({ title: `Agent ${a.name}`, getLines: () => [ash(a.file || `${a.source} agent`), "", ...renderAgentFile(a).split("\n")] });
          }
        }
      } finally { questioning -= 1; }
      process.stdout.write("\r\x1b[2K");
      return;
    }
    if (!verb || verb === "list") {
      // Like Claude Code's agents view: what's running and what needs you first.
      log(bone("Tasks"));
      renderTasks([...board.tasks, ...readTasks().filter((x) => x.pid !== process.pid)], (l) => log(`  ${l}`), { showPid: true });
      log("");
      renderAgentList(loadAgents({ cwd: session.cwd }), log);
      return;
    }
    if (verb === "tasks") { await tasksCommand(rest); return; }
    if (verb === "show" || verb === "rm" || verb === "dirs" || verb === "remove") {
      if (verb === "rm" || verb === "remove") {
        const a = findAgent(rest[0], { cwd: session.cwd });
        if (a && a.source !== "built-in" && a.source !== "claude") {
          const yes = (await question(`  remove ${a.name} (${a.file})? [y/N] `)).trim();
          if (!/^y/i.test(yes)) return;
        }
      }
      manageAgents([verb, ...rest], { write: log, cwd: session.cwd });
      return;
    }
    if (verb === "run") {
      const a = findAgent(rest[0], { cwd: session.cwd });
      if (!a) { log(err(`no agent named "${rest[0]}"`)); return; }
      if (!rest.slice(1).join(" ").trim()) { log(err("usage: /agents run <name> <task>")); return; }
      await runTurn(a, rest.slice(1).join(" "), { asSub: true });
      return;
    }
    if (verb === "edit") {
      let a = findAgent(rest[0], { cwd: session.cwd });
      if (!a) { log(err(`no agent named "${rest[0]}"`)); return; }
      if (a.source === "built-in" || a.source === "claude") {
        const file = saveAgent(a, { scope: "project", cwd: session.cwd });
        log(info(`copied ${a.name} to ${file} so your edits override the ${a.source} one`));
        a = { ...a, file };
      }
      editFile(a.file);
      const after = findAgent(a.name, { cwd: session.cwd });
      log(after ? ok(`${after.name} saved`) : warn("the file no longer parses as an agent (needs name + a prompt body)"));
      return;
    }
    if (verb === "new" || verb === "create") { await newAgentWizard(rest); return; }
    log(err(`unknown: /agents ${verb}. try /agents, new, show, edit, rm, run`));
  }

  function editFile(file) {
    const editor = process.env.VISUAL || process.env.EDITOR || "nano";
    rl.pause();
    spawnSync(editor, [file], { stdio: "inherit", shell: true });
    rl.resume();
  }

  async function newAgentWizard(rest) {
    const manual = rest.includes("--manual");
    let name = rest.find((r) => !r.startsWith("-"));
    log(bone("Create a new agent"));
    const where = (await question(`  ${ash("save to")} [p]roject ${ash("(.moshcode/agents)")} or [u]ser ${ash("(~/.moshcode/agents)")}? [p] `)).trim();
    const scope = /^u/i.test(where) ? "user" : "project";
    const description = (await question(`  ${ash("what should it do, and when should it be used?")}\n  ${acid(">")} `)).trim();
    if (!description) { log(ash("  cancelled")); return; }
    let agent;
    if (!manual) {
      const gen = (await question(`  generate the definition with c0mpute? [Y/n] `)).trim();
      if (!/^n/i.test(gen)) {
        busy = new AbortController();
        spinner.start("Drafting the agent…");
        try { agent = await draftAgent(session, description, { signal: busy.signal }); }
        catch (e) { spinner.stop(); log(warn(`${e.message || e} — switching to manual`)); }
        finally { spinner.stop(); busy = null; }
        if (agent && name) agent.name = name;
      }
    }
    if (!agent) {
      while (!validName(name)) {
        name = (await question(`  ${ash("name (lowercase, dashes)")}: `)).trim().toLowerCase();
        if (!name) { log(ash("  cancelled")); return; }
        if (!validName(name)) log(err("use a-z, 0-9 and dashes"));
      }
      const t = (await question(`  tools: [a]ll · [r]ead-only · or a list like read, grep, bash [a] `)).trim();
      const tools = /^r/i.test(t) ? READ_ONLY_TOOLS
        : !t || /^a/i.test(t) ? ALL_TOOLS.filter((x) => x !== "task")
        : [...new Set(t.split(/[,\s]+/).map(normalizeTool).filter((x) => x && x !== "task"))];
      const promptText = (await question(`  ${ash("system prompt (one line, or blank for a starter you can /agents edit)")}:\n  ${acid(">")} `)).trim();
      agent = { name, description, tools, model: null, prompt: promptText || `You are ${name}. ${description}` };
    }
    const m = (await question(`  model ${ash(`(enter to inherit ${session.model})`)}: `)).trim();
    if (m) agent.model = m;
    log("");
    for (const l of renderAgentFile(agent).split("\n")) log(`  ${dim(l)}`);
    const exists = findAgent(agent.name, { cwd: session.cwd });
    if (exists && exists.source === scope) log(warn(`this replaces ${exists.file}`));
    const go = (await question(`  save? [Y]es · [e]dit in $EDITOR first · [n]o `)).trim();
    if (/^n/i.test(go)) { log(ash("  not saved")); return; }
    const file = saveAgent(agent, { scope, cwd: session.cwd });
    if (/^e/i.test(go)) editFile(file);
    const saved = findAgent(agent.name, { cwd: session.cwd });
    log(ok(`${agent.name} saved to ${file}`));
    if (saved) log(ash(`  the lead agent can now delegate to it; or run it yourself: @${saved.name} <task>`));
  }

  // A prompt given on the command line is the first turn, the way
  // `claude "<prompt>"` starts: interactive, with that already submitted.
  // `moshcode handoff <engine> c0mpute` opens the session this way.
  const initial = opts.words.join(" ").trim();
  if (initial) {
    const firstLine = initial.split("\n")[0];
    log(`${acid(">")} ${firstLine.length > 100 ? `${firstLine.slice(0, 100)}…` : firstLine}${initial.includes("\n") ? ash(` (+${initial.split("\n").length - 1} lines)`) : ""}`);
    try { await runTurn(lead, initial); } catch (e) { spinner.stop(); log(err(String(e?.stack || e))); }
    log("");
  }

  // The loop. Lines typed while a turn runs are queued and say so; they run
  // in order once the turn ends (readline's own iterator buffered them too,
  // but silently, so it looked like typing did nothing).
  const inbox = [];
  let wake = null;
  let closed = false;
  rl.on("line", (ended) => {
    const raw = paste.line(ended);
    if (raw === null) return; // part of a paste: sent whole with the next Enter
    const queued = Boolean(busy);
    if (queued) {
      typing = false;
      const text = raw.trim();
      process.stdout.write("\r\x1b[2K");
      if (text) {
        log(`  ${ash("⎿")}  ${ash(`queued (${inbox.filter((x) => x.queued).length + 1}): ${oneLine(text, 80)}`)}`);
      }
      spinner.hold(false);
      if (!text) return;
    }
    inbox.push({ raw, queued });
    wake?.();
  });
  rl.on("close", () => { closed = true; wake?.(); });
  const nextLine = async () => {
    for (;;) {
      if (inbox.length) return inbox.shift();
      if (closed) return null;
      await new Promise((r) => { wake = r; });
      wake = null;
    }
  };

  let exitWarned = false;
  prompt();
  for (let item = await nextLine(); item; item = await nextLine()) {
    const line = item.raw.trim();
    if (!line) { prompt(); continue; }
    // The empty prompt is already on this line: replace it with the echo.
    if (item.queued) { process.stdout.write("\r\x1b[2K"); log(`${acid(">")} ${oneLine(line)}`); }
    appendHistory(line);
    try {
      const chatCmd = line.startsWith("@") || line.startsWith("&") ? null : parseChatCommand(line);
      if (chatCmd) {
        exitWarned = false;
        try { await chatHandle(chatCmd); } catch (e) { spinner.stop(); log(err(String(e?.message || e))); }
      } else if (line.startsWith("/")) {
        const [c, ...args] = line.slice(1).split(/\s+/);
        if (c === "exit" || c === "quit" || c === "q") {
          const live = liveBackground();
          if (live.length && !exitWarned) {
            exitWarned = true;
            log(warn(`${live.length} background task${live.length === 1 ? " is" : "s are"} still running — /exit again to stop ${live.length === 1 ? "it" : "them"}`));
            log("");
            prompt();
            continue;
          }
          break;
        }
        exitWarned = false;
        const fn = commands[c.toLowerCase()];
        if (fn) await fn(args);
        else log(err(`unknown command /${c} — /help`));
      } else if (line.startsWith("&")) {
        background(line.slice(1));
      } else if (line.startsWith("@")) {
        const m = line.match(/^@([a-z0-9-]+)\s*([\s\S]*)$/i);
        const a = m && findAgent(m[1], { cwd: session.cwd });
        if (!a) log(err(`no agent named "${m?.[1] ?? line}" — /agents to list them`));
        else if (!m[2].trim()) log(err(`usage: @${a.name} <task>`));
        else await runTurn(a, m[2].trim(), { asSub: true });
      } else {
        await runTurn(lead, line);
      }
    } catch (e) {
      spinner.stop();
      log(err(String(e?.stack || e)));
    }
    log("");
    prompt();
  }
  spinner.stop();
  for (const t of liveBackground()) { stopTask(t); board.update(t, { state: "stopped", activity: "session ended" }); }
  process.stdin.off("keypress", onKey);
  pasteOff();
  rl.close();
  log(ash("bye 🤘"));
  return 0;
}

export { configFile };
