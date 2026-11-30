// The command table, and everything help needs to describe it.
//
// One table, three consumers: the dispatcher in bin/moshcode.mjs, shell
// completion (src/completion.mjs), and help (src/help.mjs). Help used to be an
// 87-line template literal that re-typed all of this by hand, which is why
// `dns` and `version` were dispatchable, completable, and absent from `moshcode
// help` at the same time (PRD 0006).
//
// `description` stays the one-line summary completion already renders. The rest
// — synopsis, flags, examples — exists so per-command help can be rendered
// rather than written. A flag that is parsed but not listed here is a flag
// nobody can discover, so test/help.test.mjs greps the parsers and fails when
// the two disagree.

/**
 * Groups for the one-screen overview.
 *
 * The top-level help is a menu, not an index: 30-odd verbs in one flat list is
 * the wall this replaces. Order is the order they appear.
 */
export const COMMAND_GROUPS = [
  { key: "engines", title: "engines" },
  { key: "runtime", title: "runtime" },
  { key: "tools", title: "tools" },
  { key: "business", title: "business" },
  { key: "extend", title: "extend" },
  { key: "script", title: "script" },
  { key: "arcade", title: "arcade" },
  { key: "account", title: "account" },
  { key: "hosting", title: "hosting" },
  { key: "system", title: "system" },
];

export const CORE_CLI_COMMANDS = [
  {
    name: "agents",
    group: "engines",
    description: "list engines, open their agent view, or launch autonomously",
    synopsis: [
      ["moshcode agents", "list engines and their install status"],
      ["moshcode agents --json", "list engine status as machine-readable JSON"],
      ["moshcode agents <engine> [args…]", "open the engine's agent view, or start it autonomously"],
    ],
    flags: [
      ["--json", "print engine status as JSON", ""],
    ],
    examples: [
      ["moshcode agents", "which engines are here"],
      ["moshcode agents --json", "pipe engine status into a script"],
      ["moshcode agents claude", "claude's agent list"],
      ["moshcode agents codex", "Codex's shared-daemon agents overview (CLI 0.151.0+)"],
      ["moshcode agents c0mpute", "a Claude-Code-style agent with subagents, on the c0mpute network"],
      ["moshcode agents c0mpute -p \"fix the failing test\"", "run it once and print the answer"],
    ],
    seeAlso: ["start", "engines", "install"],
    note: "autonomous modes bypass approval prompts — use them in a container or a workspace you trust.",
  },
  {
    name: "start",
    group: "engines",
    description: "launch an engine with its native defaults",
    synopsis: [
      ["moshcode start <engine> [args…]", "no bypass flags, no agent view"],
      ["moshcode start <engine> --detach", "run it in the herd and keep your prompt"],
    ],
    flags: [
      ["--detach, -d", "start in the herd instead of taking this terminal", ""],
      ["--name <slug>", "name the herd session (implies --detach)", "<engine>-<dir>"],
    ],
    examples: [
      ["moshcode start opencode", ""],
      ["moshcode start claude --name api-refactor", "runs in the background; moshcode ps to see it"],
    ],
    seeAlso: ["agents", "engines", "herd", "ps"],
  },
  {
    name: "oneshot",
    group: "engines",
    description: "run one prompt on one engine (CLI or API: zai, perplexity, fugu) and print the answer",
    synopsis: [
      ["moshcode oneshot <engine> \"<prompt>\"", "a CLI engine in its print mode here, or one API call"],
      ["moshcode oneshot <engine> -", "read the prompt from stdin"],
      ["moshcode oneshot --list", "which engines can answer on this machine"],
    ],
    flags: [
      ["--timeout <s>", "give up (and kill the engine) after this many seconds", "180"],
      ["--json", "the whole result: engine, kind, ok, output, error, exit_code, ms, model", ""],
      ["--list", "every engine and whether it can answer here", ""],
    ],
    examples: [
      ["moshcode oneshot zai \"explain this regex: ^a+$\"", "Z.AI GLM (ZAI_API_KEY)"],
      ["git diff | moshcode oneshot pplx -", "Perplexity Sonar reviews a diff (PERPLEXITY_API_KEY)"],
      ["moshcode oneshot claude \"one-line summary of RFC 9110\"", "claude -p, no permission bypass"],
    ],
    seeAlso: ["hooks", "engines", "start"],
    note: "API engines have no interactive session: zai (ZAI_API_KEY, ZAI_MODEL, ZAI_BASE_URL), "
      + "perplexity (PERPLEXITY_API_KEY, PERPLEXITY_MODEL), fugu (FUGU_API_KEY, FUGU_MODEL, FUGU_BASE_URL). "
      + "<think> blocks from reasoning models are stripped.",
  },
  {
    name: "hooks",
    group: "engines",
    description: "fan-out prompt runner: a signed webhook in, one signed result per engine back out",
    synopsis: [
      ["moshcode hooks serve [--port 7690] [--host 127.0.0.1] [--concurrency 4] [--timeout 180]", "accept moshcode.prompt.requested.v1 on POST /hooks"],
      ["moshcode hooks secret", "print a new shared secret (whsec_…)"],
      ["moshcode hooks engines [--json]", "which engines a run would use here"],
    ],
    flags: [
      ["--port <n>", "port to listen on", "7690"],
      ["--host <addr>", "address to bind", "127.0.0.1"],
      ["--concurrency <n>", "engines running at once, across all runs", "4"],
      ["--timeout <s>", "hard per-engine deadline; a request's timeout_s can only shorten it", "180"],
      ["--json", "machine-readable engine roster", ""],
    ],
    examples: [
      ["MOSHCODE_HOOKS_SECRET=$(moshcode hooks secret) moshcode hooks serve", "listen on 127.0.0.1:7690"],
      ["curl -s localhost:7690/engines", "the roster, unsigned"],
    ],
    seeAlso: ["oneshot", "engines"],
    note: "requests and callbacks are Standard Webhooks-signed CloudEvents (@profullstack/webhooks) with MOSHCODE_HOOKS_SECRET; "
      + "serve refuses to start without it. data: { run_id, prompt (≤20k chars), engines?, timeout_s?, callback_url (https, or http to localhost) }. "
      + "each engine runs once in print mode (no yolo/skip-permissions) in a fresh empty temp dir, output capped at 64 KB; "
      + "results come back as moshcode.prompt.result.v1, then moshcode.prompt.completed.v1.",
  },
  {
    name: "herd",
    group: "runtime",
    description: "run agent sessions that outlive this terminal",
    synopsis: [
      ["moshcode herd", "open the workspace, or the roster when there is no terminal to open it in"],
      ["moshcode herd <verb> [args…]", "drive one session"],
    ],
    verbs: "HERD_VERBS",
    flags: [["--json", "machine-readable, on every verb", ""]],
    examples: [
      ["moshcode herd", "the workspace: members down the left, one of them live on the right"],
      ["moshcode herd ui", "the same thing, said out loud"],
      ["moshcode herd | cat", "into a pipe it is the roster instead, so scripts keep working"],
      ["moshcode herd --json", "and that roster as data"],
      ["", ""],
      ["# a workspace: two shells and an agent, none of which die with this terminal", ""],
      ["moshcode herd shell --name work", "a plain $SHELL you can come back to"],
      ["moshcode herd shell --name logs", "another one"],
      ["moshcode agents claude -d --name api", "an agent, detached"],
      ["moshcode ps", "all three, and which one is blocked"],
      ["moshcode attach api", "step in · Ctrl-b s switches · Ctrl-b d leaves it running"],
      ["", ""],
      ["# every member on screen at once, instead of one at a time", ""],
      ["moshcode herd tile", "one tiled window · z zooms one · B pops it back out"],
      ["moshcode herd tile api", "only the members in the api herd"],
      ["moshcode herd untile", "each of them back in a session of its own"],
      ["", ""],
      ["# the bar: the command line that survives being inside an agent", ""],
      ["moshcode herd bar", "a one-row mosh prompt under the content pane"],
      ["F12", "reaches it from anywhere, including from inside claude"],
      ["", ""],
      ["# an agent moshcode has no install spec for", ""],
      ["moshcode herd run --name cur -- cursor-agent", "anything at all runs in the herd"],
      ["", ""],
      ["# driving one without attaching", ""],
      ["moshcode herd prompt api \"run the tests\" --wait", "hand it work, block until it lands"],
      ["moshcode herd read api --lines 40", "read its screen"],
      ["moshcode herd send-keys api C-c", "the keys themselves, when a prompt is not what is wanted"],
      ["moshcode herd wait api --timeout 20m", "block here until it stops working"],
      ["moshcode herd kill api", "end it · --all ends the herd"],
      ["", ""],
      ["# what it is costing", ""],
      ["moshcode herd cost", "per session, read out of the engines' own logs"],
      ["moshcode herd cost api --since 6h", "one member, this afternoon"],
      ["moshcode herd cost --watch 30", "re-read every 30s while a swarm runs"],
      ["", ""],
      ["# what happened while you slept", ""],
      ["moshcode herd hooks install claude", "state from the engine, not from its screen"],
      ["moshcode herd doctor", "which engines report, which are still being guessed at"],
      ["moshcode herd tasks api", "every prompt, and how long each one waited on you"],
      ["moshcode herd log api --since 12h", "the same run, as a transcript"],
      ["moshcode herd stats", "how much of the night was spent blocked on you"],
      ["moshcode herd watch --notify", "tell me when one of them stops and wants something"],
      ["", ""],
      ["# a swarm is a herd with a plan, and the same verbs reach into it", ""],
      ["moshcode swarm \"port the parser to rust\" --agents 4 --herd port", "fan out"],
      ["moshcode herd ps --json | jq -r '.[] | select(.herd == \"port\") | .name'", "its members"],
      ["moshcode herd read port-2 --lines 60", "look inside one of them, without attaching"],
      ["moshcode fleet tree", "the same run as a fleet, with the ledger under it"],
      ["", ""],
      ["# agents that are not on this machine", ""],
      ["moshcode herd remote add research https://agents.do-ai.run/…/production", "a deployed agent, same verbs"],
      ["moshcode herd prompt research \"summarise the RFC\"", "which is the point: one surface, wherever it runs"],
      ["moshcode herd serve --port 7717", "and this box answering the same verbs for someone else"],
      ["", ""],
      ["# after a reboot", ""],
      ["moshcode herd restore", "start again everything the manifest remembers"],
      ["moshcode herd prune", "forget the ones that are never coming back"],
      ["moshcode herd wait --all", "then block until the herd is quiet"],
    ],
    seeAlso: ["ps", "attach", "wait", "restore", "start"],
    note: "`start` is for the engines moshcode installs; `run` and `shell` take anything else, "
      + "so an agent it has never heard of still gets a roster entry and blocked/idle detection. "
      + "sessions live in a tmux server moshcode owns, or under script(1) when there is no tmux. "
      + "with neither, launches stay in the foreground and say so.",
  },
  {
    name: "swarm",
    group: "runtime",
    description: "one task, a herd of agents, one answer — plan, fan out, verify, synthesise (PRD 0015)",
    synopsis: [["moshcode swarm \"<task>\" [--agents 4] [--engine claude] [--verify] [--plan-only] [--keep]", ""]],
    flags: [
      ["--agents <n>", "sessions at a time, and the most pieces the plan may have", "4"],
      ["--engine <engine>", "which engine plans, works and synthesises", "the first installed"],
      ["--cwd <dir>", "where every session works", "."],
      ["--herd <name>", "the herd the sessions join", "swarm"],
      ["--verify", "one skeptic per piece, prompted to refute it; the synthesis sees the verdicts", ""],
      ["--plan-only", "print the plan and start nothing", ""],
      ["--keep", "leave the sessions running afterwards", ""],
      ["--timeout <dur>", "how long one piece may take", "30m"],
      ["--json", "the whole run as data: plan, one row per piece, synthesis", ""],
    ],
    examples: [
      ["moshcode swarm \"port the auth routes and the dashboard to the new API\"", "planned, run 4 at a time, one answer"],
      ["moshcode swarm \"audit src/ for unhandled promise rejections\" --agents 8 --verify", "wider, and reviewed"],
      ["moshcode swarm \"…\" --plan-only", "see how it would split first"],
    ],
    seeAlso: ["herd", "ps", "wait", "run", "fleet"],
    note: "the same thing claude code calls ultracode, on any engine moshcode can start: one headless call splits the task into pieces that "
      + "do not touch the same files, each piece runs in its own herd session (`moshcode herd task <id>` afterwards), and one more call "
      + "folds the outputs into the answer. sessions are ended when it is done unless --keep. a plan that does not parse runs the task as one piece. "
      + "every swarm is recorded as OpenFleet (PRD 0016): the swarm id is <slug>-<HHMM>, its members and panes are <swarm>-<n>, each member "
      + "carries a record under $OPENFLEET_HOME and the four OPENFLEET_* variables, the ledger gets swarm.spawn before the first start, "
      + "member.start on submit for a pane that cannot write its own, member.end and one swarm.end (synthesis as summary, --verify as verdict) "
      + "before the kills, and a bypass flag the ceiling forbids is refused with ceiling.refuse. `moshcode fleet tree` shows it.",
  },
  {
    name: "omarchy",
    group: "runtime",
    description: "the herd on the Omarchy bar: the snapshot a QML widget polls, and the plugin around it (PRD 0017)",
    synopsis: [
      ["moshcode omarchy <verb> [args…]", ""],
    ],
    verbs: "OMARCHY_VERBS",
    flags: [["--json", "machine-readable, on every verb", ""]],
    examples: [
      ["moshcode omarchy status --json", "the snapshot: agents, counts, burn windows, alerts"],
      ["moshcode omarchy validate", "the marketplace's checks, with no Omarchy installed"],
      ["moshcode omarchy install", "copy the plugin into ~/.config/omarchy/plugins and rescan"],
      ["moshcode omarchy doctor", "what is present on this box, and what that rules out"],
    ],
    seeAlso: ["ps", "cost", "fleet", "herd"],
    note: "the plugin runs unsandboxed inside Omarchy's shared Quickshell process, so `status` is read-only, bounded and cached: "
      + "a cost reading is held for 5s, or a minute when it was slow, and the snapshot says which it gave you.",
  },
  {
    name: "fleet",
    group: "runtime",
    description: "the OpenFleet sysop tool: open a fleet, cap it, see the tree, stop a swarm, read the ledger (PRD 0016)",
    synopsis: [
      ["moshcode fleet", "the tree, same as moshcode fleet tree"],
      ["moshcode fleet <verb> [args…]", ""],
    ],
    verbs: "FLEET_VERBS",
    flags: [["--json", "machine-readable, on every verb", ""]],
    examples: [
      ["moshcode fleet tree", "every fleet on this box: roots, swarms, members, who runs with approvals bypassed"],
      ["moshcode fleet open --approvals bypass --depth 2 --until 2h", "a fleet with a ceiling; new root members join it"],
      ["moshcode fleet log --swarm create-two-0541", "what one swarm did, in order, and who did it"],
      ["moshcode fleet stop create-two-0541", "end a swarm as one unit, through each member's own engine"],
      ["moshcode fleet cap create-two-0541 --approvals native", "narrow a running swarm; members above the new ceiling are stopped"],
    ],
    seeAlso: ["swarm", "herd", "ps"],
    note: "the records and the ledger live under $OPENFLEET_HOME (default ~/.openfleet), the same files `logicsrc fleet` and claude code read. "
      + "open and cap are the sysop's alone and refuse when OPENFLEET_MEMBER is set, because a process carrying it is an agent; "
      + "stop refuses anything outside what that agent spawned. tree joins the herd roster for liveness, draws a herd session with no "
      + "record as a root of the implicit fleet <user>@<host>, marks a recorded pane the roster no longer lists as lost, and stops "
      + "whatever has passed its until or spent its budget. moshcode stops its own panes; a claude code job goes through `claude stop`, "
      + "a `claude -p` through its pid.",
  },
  {
    name: "work",
    group: "runtime",
    description: "a queue of tasks that carry their own verify command, drained by headless workers; you see only the inbox (PRD 0021)",
    synopsis: [
      ["moshcode work <verb> [args…]", ""],
    ],
    verbs: "WORK_VERBS",
    flags: [["--json", "machine-readable, on every verb that prints", ""]],
    examples: [
      ["moshcode work from-tests fix-tests", "one task per failing test file; verify is that file passing"],
      ["moshcode work run fix-tests -n 50 --engine claude", "fifty headless workers, a git worktree each, until the queue is empty"],
      ["moshcode work add docs \"document every flag in src/cli.mjs\" --verify \"npm test\"", "any task, as long as a command can say it is done"],
      ["moshcode work status fix-tests", "the numbers: pending, working, done, inbox, pass rate"],
      ["moshcode work inbox fix-tests", "only what the verifier could not settle"],
      ["moshcode work apply fix-tests", "land every passing patch, each checked first"],
    ],
    seeAlso: ["swarm", "fleet", "herd"],
    note: "the swarm is one task split into panes a person watches; work is the shape that scales past what a person can watch. "
      + "every task has a verify shell command and exit 0 is the only definition of done: the engine's opinion is recorded, never consulted. "
      + "a task is a file under $MOSHCODE_WORK_DIR (default ~/.moshcode/work/<queue>), claimed by an atomic rename, so any number of "
      + "workers in any number of processes on one filesystem never hold the same task. each attempt runs in its own git worktree at "
      + "the run's base commit with every node_modules in the checkout (root and each package, 4 levels deep) linked in, the engine headless with its autonomous flags; a pass keeps the diff as a "
      + "patch under results/, a fail goes back to the queue with the verify output in the next prompt, and after --max-attempts "
      + "(default 3) it goes to the inbox with its worktree kept. the task id is a hash of prompt, verify and cwd, so the same ask "
      + "queued twice is one task and a done one is never paid for again. every run is an OpenFleet swarm (PRD 0016): one record and "
      + "member.start / member.end with the verdict per attempt, so `moshcode fleet tree` and `moshcode fleet log` show it.",
  },
  {
    name: "handoff",
    group: "runtime",
    description: "move a conversation from one engine to another, with its history (PRD 0018)",
    synopsis: [
      ["moshcode handoff <from-engine> <to-engine> [--session <id>]", "read one engine's session, launch the other seeded with it"],
    ],
    flags: [
      ["--session <id>", "which source session, by id or a unique prefix", "the newest for this directory"],
      ["--cwd <dir>", "the directory whose session to read", "."],
      ["--max <n>", "how many messages to carry in the full transcript, newest kept", "200"],
      ["--budget <tokens>", "size of the brief the next engine reads first", "4000"],
      ["--verify [auto|none]", "run the project's own typecheck/lint/test (no shell) and put the exit codes in the brief", "none"],
      ["--verify=<command>", "run this command instead, split on spaces, no shell; repeatable", ""],
      ["--verify-timeout <s>", "limit per check", "600"],
      ["--dry-run", "do everything but launch: the brief, the transcript, the fleet record, the argv", ""],
      ["--json", "machine-readable: the brief and transcript paths, checks, the argv, the fleet edge", ""],
    ],
    examples: [
      ["moshcode handoff claude codex", "continue in Codex what Claude Code was doing here"],
      ["moshcode handoff claude codex --verify", "the same, with the test results in the brief"],
      ["moshcode handoff claude c0mpute", "out of Claude credits: keep going on the c0mpute agent"],
      ["moshcode handoff codex omp --session 01a01818", "a particular session, by the start of its id"],
      ["moshcode handoff opencode claude --dry-run", "see what would be carried, and where"],
    ],
    seeAlso: ["cost", "fleet", "agents", "start"],
    note: "reads from claude, codex, opencode and privacycode, the four engines whose session logs hold the conversation and not just "
      + "token counts. launches claude, codex, opencode, privacycode, qwen, gemini, omp, or c0mpute (moshcode's own agent on the c0mpute "
      + "network, whose prompts are read by network peers). anything else is refused by name with the reason. the next engine reads a "
      + "brief first, ~/.moshcode/handoffs/<id>.md: the goal and recent requests [user], the last report [agent-reported], git state and "
      + "check exit codes [observed], and next steps [inferred], built without a model inside --budget. secrets are redacted from "
      + "everything carried, always. the edits do not travel, because the working tree is already the real state. a transcript that "
      + "parses to nothing is a refusal, never an empty conversation. the full transcript is ~/.moshcode/handoffs/<id>.json in the format documented at "
      + "docs/portable-transcript.md, and each handoff writes an OpenFleet record linking the new session to the old one so "
      + "`moshcode fleet tree` shows the edge.",
  },
  {
    name: "ps",
    group: "runtime",
    description: "list herd sessions and what each one is doing",
    synopsis: [["moshcode ps [--json]", "name, engine, state, cwd, age"]],
    flags: [["--json", "machine-readable", ""]],
    examples: [["moshcode ps", "which agent is blocked?"]],
    seeAlso: ["herd", "attach", "wait"],
    note: "state is idle, working, blocked, done or unknown — unknown is a safe answer, not a failure.",
  },
  {
    name: "cost",
    group: "runtime",
    description: "what each session is spending, read from the engines' own logs",
    synopsis: [["moshcode cost [name] [--all] [--since 6h] [--json]", "session, engine, model, tokens, cost, and the burn by window"]],
    flags: [
      ["--all", "every engine session on disk, herd or not", ""],
      ["--since <dur>", "how far back to look (30m, 6h, 3d)", "24h"],
      ["--engine <list>", "only these engines, comma-separated", "all"],
      ["--watch [secs]", "re-read on an interval until ctrl-c", "10"],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode cost", "what is the herd costing me right now?"],
      ["moshcode cost api --json", "one session, with its engine runs broken out"],
      ["moshcode cost --all --since 7d", "everything the agents did this week"],
    ],
    seeAlso: ["ps", "herd", "attach"],
    note: "the numbers come from each CLI's own session log — claude's ~/.claude/projects transcripts, "
      + "codex's rollout token counts, opencode's per-message cost, aider's chat history. a figure marked "
      + "`~` was worked out from published rates and is what the tokens WOULD cost on the api; unmarked "
      + "figures are the engine's own arithmetic. models with no rate show tokens and no cost — add yours "
      + "to ~/.moshcode/pricing.json. gemini, kimi, deepseek, mimocode, omp and openagents log nothing readable, "
      + "so they report no cost rather than zero. under the table, `burn` is the same windows for every "
      + "engine — last 1 min, 15 min, 1 hour, 4 hours, 8 hours and the report window — with what the "
      + "requests inside each cost, that cost per hour, and the runs behind it; --json carries them as `burn`.",
  },
  // Everyone who has used a coding agent's own `/usage` types that word first,
  // and tokens-and-spend is exactly what `cost` already answers.
  { name: "usage", aliasOf: "cost", description: "alias for cost" },
  {
    name: "attach",
    group: "runtime",
    description: "attach this terminal to a herd session",
    synopsis: [["moshcode attach <name>", "F12 for the mosh bar · Ctrl-b d detaches (Ctrl-] without tmux)"]],
    examples: [["moshcode attach api", ""]],
    seeAlso: ["ps", "herd", "kill"],
    note: "under tmux the session gets a one-line mosh bar along the bottom for as long as you are "
      + "attached, so the way out is on screen even when the agent has the keyboard: F12 reaches it, "
      + "Esc goes back, `detach` leaves. it is taken away again when you detach. "
      + "detaching leaves the session running; ending it is `moshcode kill`. "
      + "the whole herd shares one tmux server, so from inside any session Ctrl-b s picks another, "
      + "Ctrl-b ) and Ctrl-b ( step through them, and Ctrl-b L goes back to the last one — "
      + "no switcher under the no-tmux fallback, where Ctrl-] detaches instead.",
  },
  {
    name: "kill",
    group: "runtime",
    description: "end a herd session",
    synopsis: [["moshcode kill <name…> | --all", ""]],
    flags: [["--all", "end every session in the herd", ""]],
    examples: [["moshcode kill api", ""]],
    seeAlso: ["ps", "herd", "attach"],
  },
  {
    name: "wait",
    group: "runtime",
    description: "block until a session is blocked, done, or idle",
    synopsis: [
      ["moshcode wait <name> [--state blocked,done] [--timeout 30m]", ""],
      ["moshcode wait --any <a> <b> …", "the first one there wins"],
      ["moshcode wait --all <a> <b> …", "join the whole fan-out"],
    ],
    flags: [
      ["--state <list>", "states to wait for, comma-separated", "blocked,done"],
      ["--any", "return as soon as one of them reaches the state", ""],
      ["--all", "return when every one of them has", "implied by naming several"],
      ["--timeout <dur>", "give up after this long (30s, 10m, 2h)", "30m"],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode wait api --state blocked --timeout 1h", "exit 0 matched · 2 timed out · 3 gone"],
      ["moshcode wait --any api web docs", "--json names the winner"],
    ],
    seeAlso: ["herd", "ps"],
    note: "exit codes are the point: 0 matched, 2 timed out, 3 no such session. "
      + "--any/--all are what fan-in scripts used to spell out as a polling loop; a remote member waits the same way a local one does.",
  },
  {
    name: "restore",
    group: "runtime",
    description: "rebuild the herd's sessions after a reboot",
    synopsis: [["moshcode restore [--resume] [--dry-run]", ""]],
    flags: [
      ["--resume", "ask each engine to reopen its own last conversation", ""],
      ["--dry-run", "say what would come back, change nothing", ""],
    ],
    examples: [["moshcode restore --dry-run", ""]],
    seeAlso: ["herd", "ps"],
    note: "this brings back the shape — sessions, directories, engines. the processes are new; work that was in flight is not still running.",
  },
  {
    name: "ssh",
    group: "runtime",
    description: "persistent SSH workspaces — one connection, many clean commands",
    synopsis: [
      ["moshcode ssh", "targets, and whether each one is connected"],
      ["moshcode ssh <name>", "an interactive shell over the shared connection"],
      ["moshcode ssh exec <name> [flags] -- <command…>", "one command over it: stdout, stderr and exit status kept apart"],
      ["moshcode ssh <verb> [args…]", "add, open, check, close, put, get, shell, bench"],
    ],
    verbs: "SSH_VERBS",
    flags: [
      ["--json", "machine-readable, on every verb that does not take the terminal", ""],
      ["--persist <dur>", "how long the connection outlives its last client", "10m"],
    ],
    examples: [
      ["moshcode ssh add dev deploy@example.com --cwd /srv/app", "a name for a box (or an alias from ~/.ssh/config)"],
      ["moshcode ssh open dev", "authenticate once"],
      ["moshcode ssh exec dev -- git status --short", "…then every command reuses it"],
      ["moshcode ssh exec dev --json -- pnpm test", "exit code, stdout and stderr as one object"],
      ["git diff | moshcode ssh exec dev --stdin -- git apply -", "a multi-file patch in one round trip"],
      ["moshcode ssh dev", "a real shell on the same connection"],
      ["moshcode ssh shell dev --name app", "a remote tmux shell that survives your laptop sleeping"],
      ["moshcode ssh close dev", "hang up (or let --persist expire)"],
    ],
    seeAlso: ["herd", "shell"],
    note: "nothing secret is stored: targets.json holds a host, a port and a directory, and OpenSSH keeps using your ~/.ssh, "
      + "agent, known_hosts and ProxyJump exactly as it does at the prompt. `exec` gives every call a fresh command channel — "
      + "no shell state carries between calls; `shell` is for the workflows that need it.",
  },
  {
    name: "install",
    group: "engines",
    description: "install an engine or workflow tool",
    synopsis: [["moshcode install <engine|tool>", ""]],
    examples: [
      ["moshcode install claude", "an engine"],
      ["moshcode install gh", "a workflow tool"],
      ["moshcode install cli-tools", "a set of commands — its pit aliases come too"],
    ],
    seeAlso: ["uninstall", "upgrade", "engines", "tools"],
    note: "a tool that ships a set of commands can propose pit aliases for them; "
      + "installing it adopts the ones you have not already bound yourself.",
  },
  {
    name: "uninstall",
    group: "engines",
    description: "take an engine or workflow tool off this machine",
    synopsis: [["moshcode uninstall <engine|tool> [--yes] [--dry-run]", ""]],
    flags: [
      ["-y, --yes", "actually delete a binary this did not install", ""],
      ["--dry-run", "print the plan and stop", ""],
    ],
    examples: [
      ["moshcode uninstall codex --dry-run", "what would happen"],
      ["moshcode uninstall codex --yes", "do it"],
    ],
    seeAlso: ["install"],
    note: "removing a plain binary needs --yes; a package-manager uninstall does not.",
  },
  { name: "remove", aliasOf: "uninstall", description: "alias for uninstall" },
  {
    name: "upgrade",
    group: "engines",
    description: "update moshcode, engines, or tools",
    synopsis: [
      ["moshcode upgrade [target…]", "default: everything installed"],
      ["moshcode upgrade --check", "report what is stale and exit"],
    ],
    flags: [
      ["--check", "report available updates without installing", ""],
      ["--if-newer", "install only when the remote is newer", ""],
      ["--timer <interval>", "install a scheduled self-update", ""],
    ],
    verbs: "UPGRADE_TARGETS",
    examples: [
      ["moshcode upgrade", "moshcode + engines + tools"],
      ["moshcode upgrade engines", "just the engines"],
    ],
    seeAlso: ["install", "version"],
  },
  { name: "update", aliasOf: "upgrade", description: "alias for upgrade" },
  {
    name: "mcp",
    group: "extend",
    description: "register and inspect MCP servers",
    synopsis: [["moshcode mcp <verb> [args…]", ""]],
    verbs: "MCP_VERBS",
    examples: [
      ["moshcode mcp list --json", "registered servers + engine support"],
      ["moshcode mcp install https://mcp.example.com", "a remote server, everywhere"],
      ["moshcode mcp add tools --engines claude,codex -- npx -y srv", "two engines only"],
      ["moshcode mcp test sentry", "does it actually answer?"],
      ["moshcode mcp catalog search postgres", "the public MCP directories"],
    ],
    note: "moshcode drives each engine's own `mcp` commands and never writes their config files, so a "
      + "verb an engine lacks is skipped with the reason rather than faked. The verbs that talk TO a "
      + "server run through mcpjam.",
    seeAlso: ["skill", "engines"],
  },
  {
    name: "skill",
    group: "extend",
    description: "install and inspect agent skills",
    synopsis: [["moshcode skill <verb> [args…]", ""]],
    verbs: "SKILL_VERBS",
    examples: [["moshcode skill list", ""]],
    seeAlso: ["mcp"],
  },
  { name: "skills", aliasOf: "skill", description: "alias for skill" },
  {
    name: "prd",
    group: "script",
    description: "publish or list product requirement documents",
    synopsis: [
      ["moshcode prd", "list the PRDs in this repo"],
      ["moshcode prd list [--json]", "the same, explicitly"],
      ["moshcode prd <idea…>", "publish prd/NNNN-slug.md (Draft) and hand it to an engine"],
    ],
    flags: [["--json", "machine-readable listing", ""]],
    examples: [
      ["moshcode prd", "the index"],
      ['moshcode prd "a --help that works"', "publish + author"],
    ],
    seeAlso: ["run", "commands"],
    note: "publishing writes a file and commits it. `moshcode prd --help` does neither.",
  },
  {
    name: "login",
    group: "account",
    description: "authenticate with app.moshcode.sh",
    synopsis: [["moshcode login [--device] [--browser]", ""]],
    flags: [
      ["-d, --device", "device-code flow", "default when stdin is not a TTY"],
      ["-b, --browser", "force the browser flow", ""],
    ],
    examples: [["moshcode login --device", "on a headless box"]],
    seeAlso: ["whoami", "logout", "console"],
  },
  {
    name: "whoami",
    group: "account",
    description: "show the logged-in account",
    synopsis: [["moshcode whoami [--json]", ""]],
    flags: [["--json", "print account status as machine-readable JSON", ""]],
    examples: [["moshcode whoami --json", "inspect the current session from a script"]],
    seeAlso: ["login", "logout"],
  },
  {
    name: "logout",
    group: "account",
    description: "clear the logged-in account",
    synopsis: [["moshcode logout", ""]],
    seeAlso: ["login"],
  },
  {
    name: "save",
    group: "account",
    description: "save this machine's pit settings to your account",
    synopsis: [["moshcode save [--dry-run] [--force] [--json]", ""]],
    flags: [
      ["--dry-run", "list what would be saved and stop", ""],
      ["--force", "save even if another machine saved after this one last synced", ""],
      ["--json", "machine-readable result", ""],
    ],
    examples: [
      ["moshcode save", "push aliases + herd rules to app.moshcode.sh"],
      ["moshcode save --dry-run", "what would go up"],
    ],
    seeAlso: ["load", "login", "alias"],
    note: "aliases (~/.moshcode/aliases.json) and herd rules (~/.moshcode/herd/rules.json). "
      + "credentials, live herd state and the package cache are never included. "
      + "each save is a numbered revision; the last ten are kept at app.moshcode.sh/settings/sync.",
  },
  {
    name: "load",
    group: "account",
    description: "bring your saved pit settings onto this machine",
    synopsis: [["moshcode load [--dry-run] [--force] [--json]", ""]],
    flags: [
      ["--dry-run", "show the per-file plan and change nothing", ""],
      ["--force", "overwrite local settings that changed since the last sync", ""],
      ["--json", "machine-readable result", ""],
    ],
    examples: [
      ["moshcode load", "on a new machine, right after moshcode login"],
      ["moshcode load --dry-run", "which files would change"],
    ],
    seeAlso: ["save", "login", "alias"],
    note: "refuses rather than overwriting a local file you edited since the last sync — "
      + "`moshcode save` to keep it, or --force to replace it.",
  },
  {
    name: "export",
    group: "account",
    description: "operator only: export users as CSV (this app, or --all properties), optionally cleaned",
    synopsis: [
      ["moshcode export users [--format csv|json] [-o file]", ""],
      ["moshcode export users --clean [cleaner flags] [-o file]", ""],
      ["moshcode export users --all [--clean] [-o file]", "every Profullstack property"],
      ["moshcode export users --all --full [--clean] [-o file]", "plus company_domain, job_title, linkedin_url"],
    ],
    flags: [
      ["--all", "every property in ~/.config/cli-tools/user-export.json, through cli-tools' user-export", ""],
      ["--full", "with --all: email,first_name,last_name,company_domain,job_title,linkedin_url, enriched", ""],
      ["--no-enrich", "with --all --full: skip the config's enrich sources", ""],
      ["--no-linkedin", "with --all --full: skip the LinkedIn search", ""],
      ["--linkedin-max <n>", "with --all --full: cap new LinkedIn searches this run (0 = cache only)", ""],
      ["--keep-never-logged-in", "with --all --clean: keep addresses that never logged in", ""],
      ["--no-resend", "with --all --clean: skip the Resend bounce lookup", ""],
      ["--clean", "run the list through cli-tools' email-cleaner and keep the valid rows", ""],
      ["--format <csv|json>", "output format", "csv"],
      ["-o, --output <file>", "write here (mode 0600) instead of stdout; an existing file is backed up first", ""],
      ["--allow-role", "email-cleaner: keep role addresses (after --clean)", ""],
      ["--allow-disposable", "email-cleaner: keep disposable domains (after --clean)", ""],
      ["--allow-duplicates", "email-cleaner: keep duplicates (after --clean)", ""],
      ["--allow-unlikely", "email-cleaner: keep unlikely-looking addresses (after --clean)", ""],
      ["--allow-no-website", "email-cleaner: keep domains with no website (after --clean)", ""],
      ["--no-dns", "email-cleaner: skip the MX lookups (after --clean)", ""],
      ["--fix-typos", "email-cleaner: correct gmial.com and friends (after --clean)", ""],
    ],
    examples: [
      ["moshcode export users -o users.csv", "the whole list"],
      ["moshcode export users --clean -o users.csv", "plus users.rejected.csv"],
      ["moshcode export users --clean --no-dns", "offline, CSV on stdout"],
      ["moshcode export users --all --clean -o list.csv", "every property, mailable only, plus list.rejected.csv"],
      ["moshcode export users --all --full --clean -o leads.csv", "mailable only, with company, title and LinkedIn filled where found"],
    ],
    seeAlso: ["login", "whoami"],
    note: "needs `moshcode login` as an account listed in ADMIN_EMAILS on app.moshcode.sh; everyone else gets a 403. "
      + "columns: email, display_name, created_at (ISO), id, signup_method (password, passkey or coinpay). "
      + "accounts without an email are counted, never listed. --clean fails rather than skipping when email-cleaner "
      + "is not on PATH (`moshcode install cli-tools`). counts go to stderr, so stdout stays pure CSV. "
      + "in the pit, /export users always writes a file (~/.moshcode/exports/ unless -o) and prints only its path and the counts. "
      + "--all needs no login: it reads the databases in ~/.config/cli-tools/user-export.json directly. --all --clean drops "
      + "myna unsubscribes, Resend bounces/suppressions/complaints (RESEND_API_KEY), test accounts, never-logged-in and "
      + "whatever email-cleaner rejects, and writes email,first_name,last_name. --all --full writes "
      + "email,first_name,last_name,company_domain,job_title,linkedin_url, filling blanks from the config's enrich sources "
      + "and a cached LinkedIn search; company_domain falls back to the address's domain unless it is webmail.",
  },
  {
    name: "console",
    group: "account",
    description: "serve or connect to the browser terminal",
    synopsis: [["moshcode console [--port N] [--bind addr] [--ttyd host:port] [--url u]", ""]],
    flags: [
      ["--port <n>", "port to serve on", ""],
      ["--bind <addr>", "interface to bind", ""],
      ["--ttyd <host:port>", "front an existing ttyd", ""],
      ["--url <url>", "connect to a console already running", ""],
    ],
    examples: [["moshcode console --port 7681", ""]],
    seeAlso: ["login"],
  },
  {
    name: "dns",
    group: "hosting",
    description: "resolve Moshpit names on this machine",
    synopsis: [["moshcode dns <verb> [args…]", ""]],
    verbs: "DNS_VERBS",
    flags: [
      ["--port <n>", "port for the bridge", "5354"],
      ["--registry <url>", "registry to resolve against", "https://pit.moshcode.sh"],
      ["--no-trust", "with enable: route names but skip the local CA", ""],
      ["--no-proxy", "with enable: answer origins rather than the local proxy", ""],
    ],
    examples: [
      ["moshcode dns enable", "route Moshpit endings here (it escalates itself)"],
      ["moshcode dns resolve blue.eggs", "what a machine actually gets"],
    ],
    seeAlso: ["doh", "site"],
  },
  {
    name: "name",
    group: "hosting",
    description: "prove you hold a Moshpit name, or serve it from a c0mpute site",
    synopsis: [
      ["moshcode name link <name> [--app <url>]", "prove you hold it, for an app"],
      ["moshcode name c0mpute <name> <site_id|off>", "serve it from a c0mpute site, no server of yours"],
    ],
    flags: [
      ["--app <url>", "the app to prove the name to", "https://qrypt.chat"],
      ["--dir <path>", "where the name's key and certificate live", "/etc/ssl/moshpit"],
      ["--json", "print the proof bundle as machine-readable JSON", ""],
    ],
    examples: [
      ["sudo moshcode name link chovy.hacker", "the key is root-owned"],
      ["sudo moshcode name link blue.eggs --json", "hand the bundle to a script"],
      ["moshcode name c0mpute blue.eggs 0123456789abcdef0123", "https://blue.eggs serves that c0mpute site"],
      ["moshcode name c0mpute blue.eggs off", "stop serving it from c0mpute"],
    ],
    seeAlso: ["dns", "site", "whoami"],
  },
  {
    name: "doh",
    group: "hosting",
    description: "run the DNS-over-HTTPS resolver",
    synopsis: [
      ["moshcode doh [--port N]", "serve DoH"],
      ["moshcode doh --nginx <name> [--tls]", "print an nginx site and exit"],
    ],
    flags: [
      ["--port <n>", "port to listen on", ""],
      ["--nginx <name>", "emit an nginx server block instead of serving", ""],
      ["--tls", "include TLS directives in the emitted block", ""],
      ["--no-guards", "disable rate limiting and bans", "guards on"],
    ],
    examples: [["moshcode doh --nginx dns.example", ""]],
    seeAlso: ["dns"],
    note: "has no TLS of its own and trusts X-Forwarded-For — never expose it directly.",
  },
  {
    name: "site",
    group: "hosting",
    description: "install web-server config for a Moshpit name",
    synopsis: [["moshcode site <name> [args…]", ""]],
    examples: [["moshcode site blue.eggs", ""]],
    seeAlso: ["template", "dns"],
  },
  { name: "serve", aliasOf: "site", description: "alias for site" },
  {
    name: "template",
    group: "hosting",
    description: "scaffold a stack for a Moshpit-hosted service",
    synopsis: [
      ["moshcode template list [--json]", "what there is"],
      ["moshcode template install <name>", "write it here"],
    ],
    flags: [
      ["--into <dir>", "write somewhere other than the current directory", ""],
      ["--force", "overwrite files that are already there", ""],
      ["--dry-run", "show changes without writing anything", ""],
      ["--json", "machine-readable template list", ""],
    ],
    examples: [["moshcode template install bun-caddy-sqlite", ""]],
    seeAlso: ["site"],
  },
  { name: "templates", aliasOf: "template", description: "alias for template" },
  {
    name: "shorten",
    group: "hosting",
    description: "mint a short link on the pit — /f/<code> follows to your url",
    synopsis: [
      ["moshcode shorten <url>", "mint one and print it"],
      ["moshcode shorten <url> --name <name>", "file it under a Moshpit name you hold"],
      ["moshcode shorten list", "every link you have minted, newest first"],
      ["moshcode shorten rm <code>", "take one down"],
    ],
    flags: [
      ["--name <name>", "file the link under a Moshpit name you hold", "none"],
      ["--json", "print the link (or the list) as machine-readable JSON", ""],
    ],
    examples: [
      ["moshcode shorten https://pit.moshcode.sh/n/blue.eggs", "→ pit.moshcode.sh/f/k7mq2xd"],
      ["moshcode shorten list --json", "pipe your links into a script"],
      ["moshcode shorten rm k7mq2xd", "the code stops resolving"],
    ],
    seeAlso: ["login", "name", "site"],
    note: "needs an account — run `moshcode login` first. Shortening the same url twice returns the same code.",
  },
  { name: "short", aliasOf: "shorten", description: "alias for shorten" },
  { name: "link", aliasOf: "shorten", description: "alias for shorten" },
  {
    name: "deploy",
    group: "hosting",
    description: "upload a folder to your Moshpit server — it opens at <name> and <name>.pit.world",
    synopsis: [["moshcode deploy <name> [dir]", "rsync dir (default .) to apps/<name>, then run its deploy.sh there"]],
    flags: [
      ["--host <host>", "the Moshpit server", "$MOSHCODE_DEPLOY_HOST or dev3.profullstack.com"],
      ["--user <user>", "ssh user on it", "$MOSHCODE_DEPLOY_USER, else ssh's own"],
      ["--dry-run", "print the ssh and rsync commands instead of running them", ""],
      ["--json", "print the result as machine-readable JSON", ""],
    ],
    examples: [
      ["moshcode deploy shop.blue ./site", "a static folder lands in apps/shop.blue/public"],
      ["moshcode deploy blue.eggs --dry-run", "see exactly what would run"],
    ],
    seeAlso: ["site", "name", "ssh"],
    note: "a folder with its own public/ goes up whole (deploy.sh runs inside the box's deploy-gate when it has one); without one, the folder is the site. The first deploy of a name needs it set up on the server — $5 a month, unlimited sites: https://pit.world/start",
  },
  {
    name: "games",
    group: "arcade",
    description: "the moshcode arcade — twenty-two games, no menus",
    synopsis: [
      ["moshcode games", "the cabinet, and what each one is"],
      ["moshcode games <game>", "play it, right here in the terminal"],
    ],
    flags: [["--json", "the roster, machine-readable", ""]],
    examples: [
      ["moshcode games", "what is in the arcade"],
      ["moshcode games tetris", ""],
      ["moshcode games chess", "real rules, and it plays back"],
      ["moshcode games pacman", "dots, ghosts, three lives"],
      ["moshcode games asteroids", "turn, thrust, shoot"],
      ["moshcode games 21", "blackjack, 100 chips, 3:2"],
      ["moshcode games invaders", "forty of them, coming down"],
      ["moshcode games stagedive", "jump the gear, take the picks"],
    ],
    seeAlso: ["help"],
    note: "every game works the same way: arrows move, q quits, r starts another. "
      + "Playing needs a real terminal because they read single keypresses — `moshcode games` on its own lists them anywhere.",
  },
  { name: "game", aliasOf: "games", description: "alias for games" },
  { name: "arcade", aliasOf: "games", description: "alias for games" },
  {
    name: "pwd",
    group: "system",
    description: "show the current directory and git context",
    synopsis: [["moshcode pwd [--json]", ""]],
    flags: [["--json", "machine-readable", ""]],
    seeAlso: ["commands"],
  },
  { name: "where", aliasOf: "pwd", description: "alias for pwd" },
  {
    name: "engines",
    group: "engines",
    description: "list engines and installation status, or apply an engine's settings defaults",
    synopsis: [
      ["moshcode engines [--json]", ""],
      ["moshcode engines defaults [status|apply|remove] [<engine>|all]", ""],
    ],
    flags: [
      ["--json", "machine-readable", ""],
      ["--dry-run", "defaults apply/remove: print the change to the engine's settings file and write nothing", ""],
    ],
    examples: [
      ["moshcode engines", "who is installed"],
      ["moshcode engines defaults", "per engine: which of its defaults are set, missing, or yours"],
      ["moshcode engines defaults apply claude", "ultracode off, small workflows, 4 agents at once"],
      ["moshcode engines defaults remove claude", "take them back out"],
    ],
    seeAlso: ["agents", "install"],
    note: "`moshcode install <engine>` applies its defaults for you. the file is merged, never clobbered: "
      + "a key you already set — to anything — stays yours, and remove takes out only a value that is still ours.",
  },
  {
    name: "tools",
    group: "tools",
    description: "list workflow tools and installation status",
    synopsis: [["moshcode tools [--json]", ""]],
    flags: [["--json", "machine-readable, and suppresses the trailing note", ""]],
    seeAlso: ["install"],
  },
  {
    name: "trade",
    group: "tools",
    description: "look up markets and trade through Alpaca",
    synopsis: [["moshcode trade <verb> [args…]", "paper trading is Alpaca's default"]],
    verbs: "TRADE_VERBS",
    examples: [
      ["moshcode trade ticker AAPL", "asset lookup"],
      ["moshcode trade analysis AAPL", "quote/trade/bar snapshot"],
      ["moshcode trade buy AAPL 1", "preview a market order"],
      ["moshcode trade buy AAPL 1 --submit", "place it"],
    ],
    seeAlso: ["tools", "install"],
    note: "buy/sell inject --dry-run unless --submit is present. Alpaca defaults to paper trading; live trading requires its separate --live opt-in.",
  },
  {
    name: "stocks",
    group: "tools",
    description: "equity research from advis0r.com",
    synopsis: [
      ["moshcode stocks <symbol>", "the stored research report for one ticker"],
      ["moshcode stocks <verb> [args…]", ""],
    ],
    verbs: "STOCKS_VERBS",
    flags: [
      ["--json", "print the raw API response", ""],
      ["--limit <n>", "cap results (search/lookup/reports/discover)", "the API's own default"],
      ["--sort <s>", "reports order: recent | score | ticker", "score"],
      ["--horizon <n>", "discover: quarters to look ahead (1 or 2)", "2"],
      ["--provider <p>", "discover: analysis provider", "offline"],
    ],
    examples: [
      ["moshcode stocks NVDA", "score, technicals, thesis, signals, sources"],
      ["moshcode stocks lookup rivian", "company name → RIVN"],
      ["moshcode stocks signals AAPL", "what was actually said, with sources"],
      ["moshcode stocks search 'data center'", "across every indexed transcript"],
      ["moshcode stocks reports --limit 10", "the stored index, best score first"],
    ],
    seeAlso: ["trade", "plugin", "tools"],
    note: "research aid, not advice — reports are stored snapshots and every one prints when it was generated. Set MOSHCODE_ADVISOR_URL to point at another instance.",
  },
  { name: "advisor", aliasOf: "stocks", description: "alias for stocks" },
  {
    name: "crypto",
    group: "tools",
    description: "crypto market data from advis0r.com",
    synopsis: [
      ["moshcode crypto <pair>", "the full report for one pair"],
      ["moshcode crypto <verb> [args…]", ""],
    ],
    verbs: "CRYPTO_VERBS",
    flags: [
      ["--json", "print the raw API response", ""],
      ["--timeframe <tf>", "bars: 1Min | 5Min | 15Min | 1Hour | 1Day | 1Week", "1Day"],
      ["--start <iso>", "bars: window start", "the API's own default"],
      ["--end <iso>", "bars: window end", "now"],
      ["--limit <n>", "cap results (bars/lookup)", "the API's own default"],
      ["--depth <n>", "book: levels per side", "10"],
      ["--period <p>", "spark: 24h | 7d", "24h"],
      ["--horizon <n>", "technicals: quarters the score looks ahead (1 or 2)", "2"],
    ],
    examples: [
      ["moshcode crypto BTC", "price, technicals, score, supply, order book"],
      ["moshcode crypto lookup bitcoin", "asset name → BTC/USD"],
      ["moshcode crypto spark BTC ETH SOL", "24h closes as sparklines"],
      ["moshcode crypto bars ETH --timeframe 1Hour", "historical OHLCV"],
      ["moshcode crypto book BTC-USD --depth 5", "top of book, both sides"],
    ],
    seeAlso: ["stocks", "trade", "plugin"],
    note: "research aid, not advice — prices are Alpaca's US crypto venue alone and can differ materially from other exchanges. Crypto trades 24/7 with no circuit breakers. Set MOSHCODE_ADVISOR_URL to point at another instance.",
  },
  { name: "coins", aliasOf: "crypto", description: "alias for crypto" },
  {
    name: "news",
    group: "tools",
    description: "headlines from your feeds, or a search",
    synopsis: [
      ["moshcode news", "latest headlines across every subscribed feed"],
      ["moshcode news <keyword…>", "search the news"],
      ["moshcode news <verb> [args…]", ""],
    ],
    verbs: "NEWS_VERBS",
    flags: [
      ["--json", "structured output instead of headlines", ""],
      ["--limit <n>", "how many headlines to show", "20"],
      ["--feed <name>", "only this feed", "all of them"],
      ["--timeout <sec>", "per-feed fetch timeout", "10"],
    ],
    examples: [
      ["moshcode news", "everything you subscribe to, newest first"],
      ["moshcode news openai earnings", "search Google News and Bing News"],
      ["moshcode news https://example.com/feed.xml", "read one feed without subscribing"],
      ["moshcode news add journalists", "pull in a public OPML bundle"],
      ["moshcode news export > feeds.opml", "take the list to another reader"],
    ],
    seeAlso: ["rss", "stocks", "crypto"],
    note: "subscriptions live in ~/.moshcode/news.opml (override with MOSHCODE_NEWS_OPML). "
      + "With none, a default set is read instead — `moshcode news sources` lists it. "
      + "The defaults and the search are the same sources brisk.news and advis0r.com use.",
  },
  {
    name: "rss",
    group: "tools",
    description: "read the same headlines in a full-screen reader",
    synopsis: [
      ["moshcode rss", "open the reader on your feeds"],
      ["moshcode rss <keyword…>", "open it on a search"],
      ["moshcode rss search <keyword[,keyword…]>", "find feeds to subscribe to"],
      ["moshcode rss add <url|list|#n>", "subscribe — same as `moshcode news add`"],
    ],
    examples: [
      ["moshcode rss", "feeds on the left, headlines in the middle"],
      ["moshcode rss tariffs", "open straight into a search"],
      ["moshcode rss search rust,compilers", "search 32k published feeds for one to add"],
      ["moshcode rss add 3", "subscribe to the third result"],
    ],
    seeAlso: ["news"],
    note: "needs an interactive terminal. ↑↓/jk move · ⏎ read · o open in a browser · "
      + "tab the feed list · / search · r refresh · q quit.",
  },
  {
    name: "timer",
    group: "business",
    description: "track time — on, off, and what it added up to",
    synopsis: [
      ["moshcode timer on [client] [--task …]", "start the clock"],
      ["moshcode timer off", "stop it and write the entry"],
      ["moshcode timer status", "what is running, and what it is worth so far"],
      ["moshcode timer log [--week] [--json]", "the entries behind an invoice"],
    ],
    verbs: "TIMER_VERBS",
    flags: [
      ["--task <what>", "what this stretch of work is", "the words after the client"],
      ["--agents <n|auto>", "how many engines are working; auto counts the herd", "1"],
      ["--note <text>", "anything else worth keeping", ""],
      ["--client <id>", "filter the log to one client", "all of them"],
      ["--today, --week, --month", "window the log", "everything"],
      ["--since <date>", "window the log from a date", ""],
      ["--unbilled", "only entries no invoice has claimed", ""],
      ["--limit <n>", "how many entries to print", "50"],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode timer on acme --task \"batch payments\" --agents auto", "clock in, counting the herd"],
      ["moshcode timer off", "clock out — prints the time and what it earned"],
      ["moshcode timer add acme 2h30m --task \"code review\"", "log time you forgot to track"],
      ["moshcode timer log --week", "this week's timesheet"],
    ],
    seeAlso: ["billing", "rate", "client"],
    note: "the ledger is ~/.moshcode/timers.json and knows nothing about money — a rate is applied later, "
      + "by `moshcode billing`, so the timer is useful with no client, no rate and no gateway.",
  },
  {
    name: "client",
    group: "business",
    description: "who the work is for — clients, businesses, merchants",
    synopsis: [
      ["moshcode client create <name>[, url][, phone]", "the comma form, as pasted"],
      ["moshcode client create <name> --contact.telephone <n>", "the dotted form, for scripts"],
      ["moshcode client list | show <id> | set <id> --field <v>", ""],
      ["moshcode client payee <id> <chain:address>", "where their payments land"],
    ],
    verbs: "CLIENT_VERBS",
    flags: [
      ["--url, --email, --phone <v>", "the fields with obvious names", ""],
      ["--<a>.<b> <value>", "any dotted path — --contact.telephone, --billing.po", ""],
      ["--payee <chain:address>", "settlement address for this client", ""],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ['moshcode client create "Acme Inc", https://acme.com, +1-555-0100', "one line, three fields"],
      ["moshcode client create globex --contact.name Jane --contact.telephone +1-555-0200", "nested fields"],
      ["moshcode client payee acme solana:9xQe…", "so an invoice has somewhere to settle"],
    ],
    seeAlso: ["rate", "billing", "team"],
    note: "`business`, `merchant` and `customer` are the same command — one room, three doors.",
  },
  {
    name: "team",
    group: "business",
    description: "who may do what on this machine",
    synopsis: [
      ["moshcode team create <name>", ""],
      ["moshcode team add <team> <handle> [--role …]", "owner, admin, member or client"],
      ["moshcode team grant <team> <handle> <permission…>", "tools:coinpay, agents:*, billing:read"],
      ["moshcode team can <team>/<handle> <permission>", "answer it without running anything"],
    ],
    verbs: "TEAM_VERBS",
    flags: [
      ["--role <name>", "owner, admin, member or client", "member"],
      ["--rate <spec>", "what this person costs, as a rate", ""],
      ["--grant <a,b>", "permissions at the same time as the invite", ""],
      ["--email, --name <v>", "how to reach them", ""],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode team create Profullstack", ""],
      ["moshcode team add profullstack preshy --role member --rate $80/hour", ""],
      ["moshcode team grant profullstack preshy tools:coinpay", "one tool, not the rest"],
      ["moshcode team whoami", "who this pit is acting as"],
    ],
    seeAlso: ["client", "rate"],
    note: "a pit gates itself only when MOSHCODE_MEMBER=<team>/<handle> is set; with it unset the owner "
      + "is at the keyboard and nothing is checked. This is a guardrail against the wrong command, not a "
      + "security boundary — anyone who can type /team can also edit ~/.moshcode/business.json.",
  },
  {
    name: "rate",
    group: "business",
    description: "what an hour of agent time costs",
    synopsis: [
      ["moshcode rate set <client|default> <spec>", "$400/hour/agent/upto:4"],
      ["moshcode rate [list] | show <client> | rm <client>", ""],
    ],
    verbs: "RATE_VERBS",
    flags: [
      ["--prefer <a,b>", "settlement currencies you would rather have", ""],
      ["--accept <a,b>", "what you will take as well", ""],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode rate set default '$400/hour/agent'", "four agents cost $1,600/hour; six cost $2,400/hour"],
      ["moshcode rate set acme 0.5 SOL/day --prefer SOL,USDC --accept fiat", ""],
      ["moshcode rate set acme $5000/project", "a flat fee, added once per invoice"],
    ],
    seeAlso: ["billing", "timer", "client"],
    note: "spec grammar: <price>/<period>/<unit>[/upto:N][/min:N]. Periods are hour, day, week, month, "
      + "project or task; units are agent, seat, person or team. Order after the price does not matter.",
  },
  {
    name: "billing",
    group: "business",
    description: "turn tracked time into an invoice",
    synopsis: [
      ["moshcode billing <client>", "a preview — writes nothing"],
      ["moshcode billing <client> --mark", "claim the time and record the invoice"],
      ["moshcode billing <client> --send [--yes]", "hand it to the connected gateway"],
      ["moshcode billing list | show <id> | void <id>", ""],
    ],
    verbs: "BILLING_VERBS",
    flags: [
      ["--mark", "mark the entries billed and record an invoice", ""],
      ["--send", "claim the time and compose the gateway command; --yes runs it", ""],
      ["--yes", "run the gateway command instead of printing it", ""],
      ["--all", "include time already billed", ""],
      ["--today, --week, --month, --since <date>", "window the time", "everything unbilled"],
      ["--gateway <name>", "override the default rail", ""],
      ["--due <YYYY-MM-DD>", "due date to put on the invoice", ""],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode billing acme", "what you would invoice, and from which entries"],
      ["moshcode billing acme --month --mark", "close the month"],
      ["moshcode billing acme --send", "print the CoinPay command line for review"],
      ["moshcode billing void inv-abc123", "un-claim the time; the record stays"],
    ],
    seeAlso: ["timer", "rate", "payments"],
    note: "an invoice never settles to a guess: with no client payee and no wallet rail it refuses. "
      + "`--send` implies `--mark`. moshcode composes; CoinPay (or Stripe, or a wallet) delivers — and a "
      + "rate priced in SOL or BTC is refused rather than converted, because a CoinPay invoice carries a "
      + "fiat amount and nobody computed that number.",
  },
  {
    name: "payments",
    group: "business",
    description: "the rail invoices go out on",
    synopsis: [
      ["moshcode payments [list]", "gateways, and which one is chosen"],
      ["moshcode payments connect <gateway>", "coinpay, stripe, paypal, coinbase, wallet"],
      ["moshcode payments default <gateway> | disconnect <gateway>", ""],
    ],
    verbs: "PAYMENT_VERBS",
    flags: [
      ["--chain <name>", "for a bare wallet: solana, ethereum, …", ""],
      ["--address <addr>", "for a bare wallet: where money lands", ""],
      ["--vault <name>", "for an OAuth gateway: which vault holds the keys", ""],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode payments connect coinpay", "runs `coinpay login` — the CLI keeps the credential"],
      ["moshcode payments connect wallet --chain solana --address 9xQe…", "no gateway at all"],
      ["moshcode payments", "what is connected, and what settles in what"],
    ],
    seeAlso: ["billing", "client"],
    note: "no secret is stored here. A CLI gateway holds its own session; an OAuth gateway gets a "
      + "reference to the vault its keys live in (`moshcode tools secrets`), never the keys.",
  },
  { name: "business", aliasOf: "client", description: "alias for client" },
  { name: "merchant", aliasOf: "client", description: "alias for client" },
  { name: "customer", aliasOf: "client", description: "alias for client" },
  { name: "teams", aliasOf: "team", description: "alias for team" },
  { name: "rates", aliasOf: "rate", description: "alias for rate" },
  { name: "invoice", aliasOf: "billing", description: "alias for billing" },
  {
    name: "plugin",
    group: "extend",
    description: "install moshcode's slash commands into Claude Code",
    synopsis: [["moshcode plugin <verb> [name]", ""]],
    verbs: "PLUGIN_VERBS",
    flags: [["--json", "machine-readable", ""]],
    examples: [
      ["moshcode plugin install", "add the marketplace and install ticker"],
      ["moshcode plugin list", "what this marketplace ships, and what is installed"],
    ],
    seeAlso: ["skill", "mcp", "stocks"],
    note: "Claude Code is the only engine with a plugin primitive; the others are reported as skipped, exactly as they are for skills.",
  },
  { name: "plugins", aliasOf: "plugin", description: "alias for plugin" },
  {
    name: "commands",
    group: "script",
    description: "list built-in moshscript commands",
    synopsis: [["moshcode commands [--json]", ""]],
    flags: [["--json", "machine-readable", ""]],
    seeAlso: ["run", "prd"],
  },
  {
    name: "completion",
    group: "extend",
    description: "print a shell completion script",
    synopsis: [["moshcode completion <bash|zsh|fish|powershell>", ""]],
    examples: [["moshcode completion zsh > ~/.moshcode-completion.zsh", ""]],
    seeAlso: ["help"],
  },
  {
    name: "run",
    group: "script",
    description: "run a moshscript",
    synopsis: [
      ["moshcode run [flags] [file] [args…]", "no file → the bundled example"],
      ["moshcode run -", "read the script from stdin"],
    ],
    flags: [
      ["-n, --max <n>", "loop ceiling", "3"],
      ["--dry-run", "parse and report without side effects ($(cmd) prints what would run and its price cap)", ""],
      ["--exec <backend>", "where $(cmd) runs: network (c0mpute.com, paid per run), local, p2p (c0mpute run), auto", "network"],
      ["--local", "same as --exec local: $(cmd) runs here with sh -c, free", ""],
      ["--exec-max-usd <usd>", "spend cap for each $(cmd) on the network", "0.01"],
      ["--exec-image <name>", "alpine, python, node or debian", "alpine"],
      ["--exec-timeout <s>", "seconds per command (the cap may cut it)", "60"],
      ["--", "everything after this reaches the script as argv", ""],
    ],
    examples: [
      ["moshcode run deploy.mosh", ""],
      ["moshcode run deploy.mosh -- --verbose", "--verbose goes to the script"],
      ["moshcode run --dry-run net.mosh", "what each $(cmd) would run, and its cap"],
      ["moshcode run --exec auto net.mosh", "network when signed in, else local"],
    ],
    seeAlso: ["commands", "prd"],
    note: "--help before the file is the runner's; after it, it belongs to the script.",
  },
  {
    name: "help",
    group: "system",
    description: "show command help",
    synopsis: [
      ["moshcode help", "the one-screen overview"],
      ["moshcode help <command> [verb]", "drill into one"],
      ["moshcode help --all", "every command, in full"],
      ["moshcode help --json", "the machine-readable model"],
    ],
    flags: [
      ["--all", "render every command instead of the overview", ""],
      ["--json", "emit the help model as JSON", ""],
      ["--markdown", "emit the command table for README.md", ""],
    ],
    examples: [
      ["moshcode help mcp install", "a sub-verb"],
      ["moshcode help --json | jq '.commands[].name'", "for an agent"],
    ],
    seeAlso: ["commands", "completion"],
  },
  { name: "--help", aliasOf: "help", description: "show command help" },
  { name: "-h", aliasOf: "help", description: "show command help" },
  {
    name: "version",
    group: "system",
    description: "show the installed version",
    synopsis: [["moshcode version", ""]],
    seeAlso: ["upgrade"],
  },
  { name: "--version", aliasOf: "version", description: "show the installed version" },
  { name: "-v", aliasOf: "version", description: "show the installed version" },
];

export const CORE_CLI_COMMAND_NAMES = CORE_CLI_COMMANDS.map(({ name }) => name);

export const MCP_VERBS = [
  {
    name: "answer",
    description: "share this live session with ChatGPT or Claude",
    synopsis: [["/mcp answer [--ttl 8h]", "print a unique OAuth-protected MCP URL"]],
    flags: [
      ["--ttl <duration>", "60s to 7d", "8h"],
      ["--name <name>", "label shown during authorization", "session name"],
      ["--scope <scopes>", "sessions:read, sessions:write, sessions:approve, sessions:cancel", "sessions:read"],
      ["--json", "machine-readable", ""],
    ],
  },
  { name: "connect", description: "authenticate this operator with device OAuth", synopsis: [["moshcode mcp connect", ""]] },
  {
    name: "status",
    description: "list remote MCP session shares",
    synopsis: [["moshcode mcp status [--json]", ""]],
    flags: [["--json", "machine-readable", ""]],
  },
  { name: "revoke", description: "revoke a remote session share", synopsis: [["/mcp revoke <share-id>", ""]] },
  {
    name: "install",
    description: "register an MCP server across engines",
    acceptsServerSpec: true,
    synopsis: [
      ["moshcode mcp install <url>", "remote server (http/sse)"],
      ["moshcode mcp install --name <n> -- <cmd…>", "local stdio server"],
      ["moshcode mcp install <catalog-name>", "e.g. porkbun, sentry"],
    ],
    flags: [
      ["--name <n>", "override the derived server name", ""],
      ["--url <url>", "the remote server, spelled explicitly", ""],
      ["-t, --transport <t>", "http | sse | stdio", "inferred from the target"],
      ["--token <t|env:VAR>", "Authorization: Bearer …; env:VAR keeps it out of history", ""],
      ["--engine-scope <s>", "user | project: the config file each engine writes", "user"],
      ["--engines <a,b>", "only these engines", "every MCP-capable engine"],
      ["-e, --env K=V", "repeatable", ""],
      ["-H, --header 'K: V'", "repeatable", ""],
      ["--", "everything after this is the server's argv", ""],
    ],
    note: "scope here is two axes, not one. --engine-scope picks the config file inside each engine; "
      + "--engines picks which of the six engines get the server at all. `--scope` is deliberately NOT "
      + "either of them: on `mcp answer` it already means the OAuth permissions of a shared session.",
  },
  {
    name: "add",
    description: "register a named MCP server, or run the wizard",
    acceptsServerSpec: true,
    synopsis: [
      ["moshcode mcp add", "interactive wizard"],
      ["moshcode mcp add <name> --url <url> [-t http|sse]", "remote server"],
      ["moshcode mcp add <name> -- <cmd…>", "local stdio server"],
    ],
    flags: [
      ["--url <url>", "the remote server, spelled explicitly", ""],
      ["-t, --transport <t>", "http | sse | stdio", "inferred from the target"],
      ["--token <t|env:VAR>", "Authorization: Bearer …; env:VAR keeps it out of history", ""],
      ["--engine-scope <s>", "user | project", "user"],
      ["--engines <a,b>", "only these engines", "every MCP-capable engine"],
    ],
  },
  {
    name: "bridge",
    description: "serve moshcode's verbs over MCP, on stdio",
    synopsis: [["moshcode mcp bridge", "speaks MCP on stdin/stdout; register it with any engine"]],
  },
  {
    name: "remove",
    takesServerName: true,
    description: "deregister a server from every engine",
    synopsis: [["moshcode mcp remove <name> [--engine-scope user|project] [--engines a,b]", ""]],
    note: "OpenCode and privacycode have no `mcp remove`; they are skipped with the file to edit. "
      + "Codex has no project scope.",
  },
  {
    name: "enable",
    takesServerName: true,
    description: "re-register a server moshcode disabled",
    synopsis: [["moshcode mcp enable <name>", ""]],
    note: "no engine moshcode drives has an enable/disable verb, and moshcode will not edit their "
      + "config files to fake one. So disable deregisters the server everywhere and keeps its spec in "
      + "~/.moshcode/mcp.json, and enable registers exactly that spec again. A credential is never "
      + "kept, so a token-authenticated server needs --token again on the way back.",
  },
  {
    name: "disable",
    takesServerName: true,
    description: "deregister a server, keeping its spec for enable",
    synopsis: [["moshcode mcp disable <name>", ""]],
    seeAlso: ["mcp"],
  },
  {
    name: "test",
    takesServerName: true,
    description: "connect to a server and report what it serves",
    synopsis: [["moshcode mcp test <name|url> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]],
    note: "runs through mcpjam, which moshcode already installs (`/install mcpjam`). "
      + "Takes a registered name, a catalog name, or a bare URL you have not registered yet.",
  },
  {
    name: "reauth",
    takesServerName: true,
    description: "run each engine's own OAuth login for a server",
    synopsis: [["moshcode mcp reauth <name>", ""]],
    note: "drives `claude mcp login`, `codex mcp login` and `opencode mcp auth` in turn. Each runs the "
      + "MCP spec's OAuth 2.1 flow (authorization code + PKCE) and keeps its own rotating refresh "
      + "token; moshcode mints nothing and stores nothing. Gemini and Qwen authorize from inside "
      + "the session, so they are skipped with the words to type there.",
  },
  {
    name: "unauth",
    takesServerName: true,
    description: "clear a server's stored OAuth credentials",
    synopsis: [["moshcode mcp unauth <name>", ""]],
  },
  {
    name: "reconnect",
    takesServerName: true,
    description: "redial a server in the engines that can",
    synopsis: [
      ["moshcode mcp reconnect <name>", ""],
      ["moshcode mcp reconnect --all", "every configured server"],
    ],
    flags: [["-a, --all", "reconnect every server", ""]],
    note: "only the Gemini family has `mcp reconnect`. Claude Code, Codex and OpenCode dial their "
      + "servers when a session starts, so they are skipped with what to do instead.",
  },
  {
    name: "resources",
    takesServerName: true,
    description: "list the resources a server exposes",
    synopsis: [["moshcode mcp resources <name|url> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]],
  },
  {
    name: "prompts",
    takesServerName: true,
    description: "list the prompts a server exposes",
    synopsis: [["moshcode mcp prompts <name|url> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]],
  },
  {
    name: "notifications",
    takesServerName: true,
    description: "what a server can notify about, and watch it",
    synopsis: [
      ["moshcode mcp notifications <name|url>", "the capabilities it declares"],
      ["moshcode mcp notifications <name|url> --listen --for 30000", "stream them"],
    ],
    flags: [
      ["--listen", "stream notifications instead of reading capabilities", ""],
      ["--for <ms>", "stop listening after this long", "until Ctrl-C"],
      ["--json", "machine-readable", ""],
    ],
  },
  {
    name: "catalog",
    description: "show known MCP servers, or search the public directories",
    synopsis: [
      ["moshcode mcp catalog", "moshcode's own curated list"],
      ["moshcode mcp catalog search <keyword> [--limit 1-100]", "the public MCP directories"],
    ],
    flags: [
      ["--limit <1-100>", "results per page", ""],
      ["--source <id>", "one directory instead of all of them", "all"],
      ["--json", "machine-readable", ""],
    ],
    note: "search runs through mcpjam's registry, which sweeps the scraped MCP directories "
      + "(Smithery among them). There is no Smithery-specific verb and no second API key here on "
      + "purpose: the key is mcpjam's, mcpjam already stores it, and a copy in moshcode would be a "
      + "second place to leak it from.",
  },
  {
    name: "list",
    description: "show registered servers, plus MCP support per engine",
    synopsis: [
      ["moshcode mcp list [--json]", "engine support (--json is the engine array)"],
      ["moshcode mcp list --servers [--json]", "just the servers moshcode registered"],
    ],
    flags: [
      ["--servers", "only the servers, not the engine matrix", ""],
      ["--json", "machine-readable", ""],
    ],
  },
  { name: "help", description: "show this help", synopsis: [["moshcode mcp help", ""]] },
];

export const SKILL_VERBS = [
  {
    name: "install",
    description: "install a skill across supported engines",
    acceptsSource: true,
    synopsis: [["moshcode skill install <source>", ""]],
  },
  {
    name: "list",
    description: "show skills support and install status",
    synopsis: [["moshcode skill list [--json]", ""]],
    flags: [["--json", "machine-readable", ""]],
  },
];

export const UPGRADE_TARGETS = [
  { name: "all", description: "update moshcode and all installed integrations" },
  { name: "self", description: "update moshcode itself" },
  { name: "moshcode", description: "alias for self" },
  { name: "engines", description: "update all installed engines" },
  { name: "tools", description: "update all installed workflow tools" },
];

export const TRADE_VERBS = [
  { name: "ticker", description: "look up an asset by ticker", synopsis: [["moshcode trade ticker <symbol> [flags…]", ""]] },
  { name: "quote", description: "get the latest quote", synopsis: [["moshcode trade quote <symbol> [flags…]", ""]] },
  { name: "analysis", description: "get an analysis-ready market snapshot", synopsis: [["moshcode trade analysis <symbol> [flags…]", ""]] },
  {
    name: "buy", description: "preview or submit a buy order",
    synopsis: [
      ["moshcode trade buy <symbol> <qty> [alpaca flags…] [--submit]", "share quantity"],
      ["moshcode trade buy <symbol> --notional <usd> [--submit]", "dollar amount"],
    ],
    flags: [["--submit", "place the order instead of injecting --dry-run", "preview"]],
  },
  {
    name: "sell", description: "preview or submit a sell order",
    synopsis: [
      ["moshcode trade sell <symbol> <qty> [alpaca flags…] [--submit]", "share quantity"],
      ["moshcode trade sell <symbol> --notional <usd> [--submit]", "dollar amount"],
    ],
    flags: [["--submit", "place the order instead of injecting --dry-run", "preview"]],
  },
  { name: "watch", description: "manage watchlists", synopsis: [["moshcode trade watch [list|create|get|add|remove|delete] [args…]", ""]] },
  { name: "positions", description: "list, inspect, or close positions", synopsis: [["moshcode trade positions [verb] [args…]", "default: list"]] },
  { name: "orders", description: "list, inspect, replace, or cancel orders", synopsis: [["moshcode trade orders [verb] [args…]", "default: list"]] },
  { name: "account", description: "show account details", synopsis: [["moshcode trade account [args…]", ""]] },
  { name: "login", description: "authenticate an Alpaca profile", synopsis: [["moshcode trade login [alpaca profile flags…]", "paper by default"]] },
  { name: "clock", description: "show market status and next open/close", synopsis: [["moshcode trade clock [args…]", ""]] },
  { name: "raw", description: "invoke the native Alpaca command tree", synopsis: [["moshcode trade raw <alpaca args…>", ""]] },
];

/**
 * `dns` sub-verbs.
 *
 * New here rather than in completion, which never had them: the bridge grew
 * these verbs after the completion table was written, so they were dispatchable
 * and invisible to both help and the shell.
 */
export const DNS_VERBS = [
  { name: "enable", description: "route Moshpit endings to the local bridge (needs sudo)" },
  { name: "disable", description: "undo enable" },
  { name: "status", description: "what is running, what is routed, does it work" },
  { name: "refresh", description: "re-apply routing for endings claimed since" },
  { name: "start", description: "run the bridge in the foreground (--upstream IP to say where to forward)" },
  { name: "install", description: "print the resolver config without applying it" },
  {
    name: "service",
    description: "keep the bridge running across reboots — the half `enable` does not survive",
    synopsis: [
      ["moshcode dns service", "print the unit for this install, change nothing"],
      ["moshcode dns service --write", "install and start it as this user; needs no root"],
      ["moshcode dns service --system", "a system unit instead — place it with sudo tee"],
      ["moshcode dns service --remove", "stop it and take the unit away"],
      ["moshcode dns service --upstream IP", "where to forward, when discovery cannot see past the bridge"],
    ],
  },
  { name: "tlds", description: "list the endings claimed in the Pit" },
  { name: "resolve", description: "what a name resolves to, and why" },
  { name: "trust", description: "trust one name's certificate, after checking it against the registry pin" },
  {
    name: "ca",
    description: "trust the registry's root here, so every Moshpit name is trusted at once",
    synopsis: [
      ["moshcode dns ca", "fetch the registry's root, check it, install it everywhere (asks for sudo for the system store)"],
      ["moshcode dns ca --user-only", "the browser store only; no prompt"],
      ["moshcode dns ca --remove", "take it back out of every store"],
    ],
  },
  {
    name: "filter",
    description: "block ads, trackers, malware and phishing at the resolver",
    synopsis: [
      ["moshcode dns filter", "what is on, and what it has blocked"],
      ["moshcode dns filter on [--mode nxdomain|zero|refuse] [--lists a,b]", ""],
      ["moshcode dns filter update", "fetch the lists — nothing downloads on its own"],
      ["moshcode dns filter allow <name>", "never block it, whatever any list says"],
      ["moshcode dns filter test <name>", "would this be blocked, and by which rule"],
    ],
  },
];

/**
 * `stocks`'s verbs.
 *
 * `report` exists so a symbol that collides with a verb name still has an
 * unambiguous spelling; without it, the bare-symbol shortcut would have no
 * escape hatch. src/advisor.mjs owns the parser and test/advisor.test.mjs
 * fails when the two lists disagree.
 */
export const STOCKS_VERBS = [
  { name: "report", description: "the stored research report for one ticker", synopsis: [["moshcode stocks report <symbol>", "same as `moshcode stocks <symbol>`"]] },
  { name: "signals", description: "every extracted signal for a ticker", synopsis: [["moshcode stocks signals <symbol>", ""]] },
  {
    name: "search", description: "full-text search across indexed transcripts",
    synopsis: [["moshcode stocks search <words…> [--limit n]", ""]],
  },
  {
    name: "lookup", description: "find a ticker by company name",
    synopsis: [["moshcode stocks lookup <company…> [--limit n]", "rivian → RIVN"]],
  },
  {
    name: "reports", description: "every stored report",
    synopsis: [["moshcode stocks reports [--sort recent|score|ticker] [--limit n]", ""]],
  },
  {
    name: "discover", description: "a ranked watchlist for a topic",
    synopsis: [["moshcode stocks discover [topic…] [--horizon 1|2] [--provider p] [--limit n]", ""]],
    note: "ranks by analyzing each candidate — this one takes minutes, not milliseconds.",
  },
  { name: "tickers", description: "every ticker present in the index", synopsis: [["moshcode stocks tickers", ""]] },
  { name: "stats", description: "index coverage counts", synopsis: [["moshcode stocks stats", ""]] },
  { name: "open", description: "open the shareable report page in a browser", synopsis: [["moshcode stocks open <symbol>", ""]] },
];

/**
 * `news`'s verbs.
 *
 * `latest` earns its place the way crypto's `report` does: a bare argument is
 * the shortcut — `moshcode news tariffs` searches — so the plain listing needs
 * a spelling that a keyword cannot be mistaken for. src/news.mjs owns the
 * parser and test/news.test.mjs fails when the two lists disagree.
 */
export const NEWS_VERBS = [
  { name: "latest", description: "headlines across every subscribed feed", synopsis: [["moshcode news latest", "same as `moshcode news`"]] },
  {
    name: "search", description: "search the news for a word or phrase",
    synopsis: [["moshcode news search <keyword…>", "same as `moshcode news <keyword…>`"]],
  },
  { name: "list", description: "the feeds you are subscribed to", synopsis: [["moshcode news list [--json]", ""]] },
  {
    name: "find", description: "search the published lists for feeds to subscribe to",
    synopsis: [["moshcode news find <keyword[,keyword…]>", "same as `moshcode rss search <keyword…>`"]],
  },
  {
    name: "add", description: "subscribe to a feed, a list, or a numbered result",
    synopsis: [["moshcode news add <url|file|list|#n>", "an RSS/Atom link, an OPML file, a list by name, or #n from the last find"]],
  },
  { name: "rm", description: "unsubscribe from a feed, or a whole list", synopsis: [["moshcode news rm <name|url|list>", ""]] },
  { name: "open", description: "open a headline from the last listing", synopsis: [["moshcode news open <n>", ""]] },
  { name: "lists", description: "the published lists, and which you have added", synopsis: [["moshcode news lists [--json]", ""]] },
  { name: "sources", description: "the default feeds and the lists on offer", synopsis: [["moshcode news sources", ""]] },
  { name: "export", description: "print the subscription list as OPML", synopsis: [["moshcode news export > feeds.opml", ""]] },
];

/**
 * `crypto`'s verbs.
 *
 * `report` earns its place for the same reason stocks's does — a bare pair is
 * the shortcut, so a pair that collides with a verb name needs a spelling that
 * cannot be mistaken for one. src/crypto.mjs owns the parser and
 * test/crypto.test.mjs fails when the two lists disagree.
 */
export const CRYPTO_VERBS = [
  { name: "report", description: "the full report for one pair", synopsis: [["moshcode crypto report <pair>", "same as `moshcode crypto <pair>`"]] },
  { name: "quote", description: "latest trade and quote, with the bid/ask spread", synopsis: [["moshcode crypto quote <pair>", ""]] },
  {
    name: "snapshot", description: "trade, quote and daily bars for several pairs",
    synopsis: [["moshcode crypto snapshot <pair…>", "up to 20 pairs"]],
  },
  {
    name: "technicals", description: "indicators and the technical score",
    synopsis: [["moshcode crypto technicals <pair> [--horizon 1|2]", ""]],
  },
  {
    name: "bars", description: "historical OHLCV",
    synopsis: [["moshcode crypto bars <pair> [--timeframe tf] [--start iso] [--end iso] [--limit n]", ""]],
  },
  { name: "book", description: "top of the order book, both sides", synopsis: [["moshcode crypto book <pair> [--depth n]", ""]] },
  {
    name: "spark", description: "recent closes, drawn as sparklines",
    synopsis: [["moshcode crypto spark <pair…> [--period 24h|7d]", ""]],
  },
  { name: "assets", description: "every supported pair", synopsis: [["moshcode crypto assets", ""]] },
  {
    name: "lookup", description: "find a pair by asset name",
    synopsis: [["moshcode crypto lookup <name…> [--limit n]", "bitcoin → BTC/USD"]],
  },
  { name: "open", description: "open the shareable page in a browser", synopsis: [["moshcode crypto open <pair>", ""]] },
];

export const PLUGIN_VERBS = [
  {
    name: "install", description: "add the marketplace and install a plugin",
    synopsis: [
      ["moshcode plugin install", "the default plugin (ticker)"],
      ["moshcode plugin install <name>", ""],
    ],
  },
  { name: "list", description: "show what the marketplace ships and what is installed", synopsis: [["moshcode plugin list [--json]", ""]] },
  { name: "remove", description: "uninstall a plugin from Claude Code", synopsis: [["moshcode plugin remove <name>", ""]] },
];

/** Sub-verb tables, by the name a command's `verbs` field refers to. */
export const HERD_VERBS = [
  { name: "ps", description: "the roster: every session and its state",
    synopsis: [["moshcode herd ps [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "status", description: "what the herd is running on, and how many sessions",
    synopsis: [["moshcode herd status [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "cost", description: "what each session is spending, from the engines' own logs",
    synopsis: [["moshcode herd cost [name] [--all] [--since 6h] [--json]", ""]],
    flags: [
      ["--all", "every engine session on disk, herd or not", ""],
      ["--since <dur>", "how far back to look", "24h"],
      ["--watch [secs]", "re-read on an interval", "10"],
      ["--json", "machine-readable", ""],
    ] },
  { name: "start", description: "start a session and hand the prompt back",
    synopsis: [["moshcode herd start <engine> [--name <slug>] [--agent] [args…]", ""]],
    flags: [
      ["--name <slug>", "session name", "<engine>-<dir>"],
      ["--cwd <dir>", "where to run it", "this directory"],
      ["--agent", "autonomous mode — bypasses the engine's approvals", ""],
      ["--env KEY=VALUE", "a variable for this session alone, repeatable; a swarm hands its members OPENFLEET_* this way", ""],
      ["--json", "machine-readable", ""],
    ] },
  { name: "tile", description: "every member on screen at once, in a tiled window",
    synopsis: [["moshcode herd tile [herd]", "click a tile to focus · Ctrl-b z zooms · Ctrl-b d leaves them running"]],
    flags: [],
    examples: [["moshcode herd tile", "all of them"], ["moshcode herd tile scratch", "one herd"]] },
  { name: "untile", description: "put tiled members back in their own sessions",
    synopsis: [["moshcode herd untile", ""]] },
  { name: "ui", description: "sidebar of members and actions, selected one beside it",
    synopsis: [["moshcode herd ui", "click a member to show it · click it again to type in it · F12 for the mosh bar"]],
    flags: [],
    examples: [["moshcode herd ui", "the workspace — start here"]] },
  { name: "bar", description: "the one-line mosh prompt under the session (runs inside the workspace)",
    synopsis: [["moshcode herd bar", "F12 reaches it from inside an agent · Esc goes back · detach leaves"]],
    flags: [],
    examples: [
      ["F12", "jump to the bar from anywhere, even mid-agent"],
      ["start claude", "another agent, without leaving this one"],
      ["show api", "put a different member on screen"],
    ] },
  { name: "run", description: "run ANY command in the herd — an agent moshcode does not ship, a build, a script",
    synopsis: [["moshcode herd run [--name <slug>] -- <command…>", "everything after -- is the command"]],
    flags: [
      ["--name <slug>", "session name", "<command>-<dir>"],
      ["--cwd <dir>", "where to run it", "this directory"],
      ["--json", "machine-readable", ""],
    ] },
  { name: "shell", description: "a plain $SHELL in the herd",
    synopsis: [["moshcode herd shell [--name <slug>]", ""]],
    flags: [["--name <slug>", "session name", "shell-<dir>"], ["--cwd <dir>", "where to run it", "this directory"]] },
  { name: "attach", description: "put this terminal inside a session",
    synopsis: [["moshcode herd attach <name>", ""]] },
  { name: "kill", description: "end a session",
    synopsis: [["moshcode herd kill <name…> | --all", ""]],
    flags: [["--all", "every session", ""]] },
  { name: "prune", description: "forget sessions the runtime no longer has",
    synopsis: [["moshcode herd prune", "never ends anything that is running"]] },
  { name: "read", description: "read a session's screen without attaching",
    synopsis: [["moshcode herd read <name> [--lines N]", ""]],
    flags: [["--lines <n>", "how much of the screen", "60"], ["--json", "machine-readable", ""]] },
  { name: "prompt", description: "type a prompt into a session",
    synopsis: [['moshcode herd prompt <name> "<text>" [--wait]', ""]],
    flags: [
      ["--wait", "block until the session stops working", ""],
      ["--timeout <dur>", "give up waiting after this long", "30m"],
      ["--json", "machine-readable", ""],
    ] },
  { name: "send-keys", description: "send raw keys (Enter, Escape, C-c, literal text)",
    synopsis: [["moshcode herd send-keys <name> <keys…>", ""]] },
  { name: "wait", description: "block until a session reaches a state",
    synopsis: [
      ["moshcode herd wait <name> [--state blocked,done]", ""],
      ["moshcode herd wait --any <a> <b> …", "returns on the first one to get there"],
      ["moshcode herd wait --all <a> <b> …", "returns when every one of them has"],
    ],
    flags: [
      ["--state <list>", "states to wait for", "blocked,done"],
      ["--any", "return on the first session to reach the state", ""],
      ["--all", "return when every named session has", "implied by naming several"],
      ["--timeout <dur>", "give up after this long", "30m"],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode wait --any api web docs", "whichever finishes first"],
      ["moshcode wait --all api web --state done", "join the whole fan-out"],
    ] },
  { name: "restore", description: "rebuild remembered sessions after a reboot",
    synopsis: [["moshcode herd restore [--resume] [--dry-run]", ""]],
    flags: [["--resume", "reopen each engine's last conversation", ""], ["--dry-run", "change nothing", ""]] },
  { name: "report", description: "record an authoritative state (for engine hooks)",
    synopsis: [["moshcode herd report <name> <state> [--ttl 15m]", ""]],
    flags: [["--ttl <dur>", "how long the report stays authoritative", "15m"]] },
  { name: "notify", description: "page the operator when a session blocks",
    synopsis: [["moshcode herd notify <on|off|status> [--state blocked,done] [--ask]", ""]],
    flags: [
      ["--state <list>", "which transitions are worth a notification", "blocked"],
      ["--ask", "wait for a reply and type it into the session", ""],
      ["--no-ask", "notify only; never wait for a reply", ""],
    ] },
  { name: "watch", description: "deliver those notifications (run it inside the herd)",
    synopsis: [["moshcode herd watch [--interval 5s]", ""]],
    flags: [["--interval <dur>", "how often to look", "5s"], ["--force", "watch even with notifications off", ""]] },
  // PRD 0020 — the herd in your pocket.
  { name: "phone", description: "put this herd on your phone (app.moshcode.sh/m): roster, one-tap approvals, a terminal with a key bar",
    synopsis: [["moshcode herd phone <on|off|status>", ""]],
    flags: [["--json", "machine-readable (status)", ""]],
    examples: [
      ["moshcode herd phone on", "install the relay as a user service, then open app.moshcode.sh/m on your phone"],
      ["moshcode herd phone status", "is the relay running, and as which machine"],
    ],
    note: "the box dials out to app.moshcode.sh; nothing listens, so there is no port, no Tailscale and no SSH key on the phone." },
  { name: "relay", description: "run the phone relay in the foreground (what `herd phone on` installs)",
    synopsis: [["moshcode herd relay", ""]] },
  { name: "stop", description: "stop the whole runtime and everything in it",
    synopsis: [["moshcode herd stop --yes", ""]],
    flags: [["--yes, -y", "required when sessions are running", ""]] },

  // PRD 0011 — the engine speaks, the herd remembers, and the roster reaches
  // past this box.
  { name: "hooks", description: "install the engine's own lifecycle hooks, so state comes from it and not from its screen",
    synopsis: [["moshcode herd hooks <install|remove|status> [<engine>|all]", ""]],
    flags: [
      ["--dry-run", "print the change to the engine's settings file and write nothing", ""],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode herd hooks install claude", "3 hooks: stop, notification, prompt-submit"],
      ["moshcode herd hooks status", "per-engine, and which events are current"],
    ],
    note: "the file is merged, never clobbered, and remove takes out only what moshcode put in. "
      + "a hook fired outside a herd session does nothing and exits 0, so installing one cannot break an engine you run by hand. "
      + "screen rules stay as the fallback." },
  { name: "doctor", description: "check the things that actually go wrong: substrate, manifest drift, stale reports, rules.json",
    synopsis: [["moshcode herd doctor [--json]", ""]],
    flags: [["--json", "machine-readable, for provisioning scripts", ""]],
    note: "a broken ~/.moshcode/herd/rules.json is ignored silently everywhere else by design — this is where it gets to be loud." },
  { name: "tasks", description: "every prompt submitted to a session, and what came of it",
    synopsis: [["moshcode herd tasks <session> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "task", description: "one task: its state transitions and its output",
    synopsis: [["moshcode herd task <id> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "log", description: "the timestamped state history of a session",
    synopsis: [["moshcode herd log <session> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "stats", description: "time in state, including how long things sat blocked waiting on you",
    synopsis: [["moshcode herd stats [session] [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "remote", description: "put a deployed agent on the roster — A2A, or a bare POST endpoint",
    synopsis: [["moshcode herd remote <list|add|remove|ping|card> [args…]", ""]],
    flags: [
      ["--kind <a2a|run>", "A2A JSON-RPC, or a plain POST {prompt}", "run"],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode herd remote add research https://agents.do-ai.run/…/production --kind run", ""],
      ["moshcode herd prompt research \"summarise the week\"", "the same verb as a local session"],
    ],
    note: "auth comes from MOSHCODE_REMOTE_<NAME>_TOKEN in the environment — never written to the manifest, never synced. "
      + "a remote's state is the remote's claim, and `ps` says `remote` in the from column so nobody mistakes it for something this box verified." },
  { name: "serve", description: "expose the herd over A2A v0.3.0, behind your moshcode login",
    synopsis: [["moshcode herd serve [--port 7683] [--bind 127.0.0.1]", ""]],
    flags: [
      ["--port <n>", "port to listen on", "7683"],
      ["--bind <addr>", "interface to bind", "127.0.0.1"],
      ["--expose-autonomous", "also serve sessions whose approvals are bypassed: --agent, or a swarm's members", "off"],
    ],
    note: "message/send is keystrokes into a real pty. there is no unauthenticated mode, loopback included, and sessions "
      + "started with --agent are withheld unless you ask for them: an engine with approvals bypassed plus a network prompt "
      + "is the worst pairing on the menu." },
  { name: "eval", description: "run a dataset through several engines and score them",
    synopsis: [["moshcode herd eval --dataset <file> --engines a,b [--judge <engine>|rules]", ""]],
    flags: [
      ["--dataset <file>", "jsonl, json or csv of { prompt, expect | rubric }", ""],
      ["--engines <list>", "engines to compare", ""],
      ["--judge <engine>|rules", "score with an engine, or with the dataset's own patterns", "rules"],
      ["--threshold <0-1>", "the score every engine has to reach", "0.8"],
      ["--keep", "leave the eval sessions running afterwards", ""],
      ["--json", "machine-readable", ""],
    ],
    note: "exit codes are distinct on purpose: 0 pass, 4 below the threshold, 5 the harness could not run — "
      + "CI has to tell a worse agent from a broken box." },
];

/** `moshcode fleet`'s verbs (PRD 0016): the spec's five, over $OPENFLEET_HOME. */
export const FLEET_VERBS = [
  { name: "open", description: "sysop only: create a fleet, set its whole ceiling, make it current",
    synopsis: [["moshcode fleet open [name] [--approvals native|bypass] [--budget \"20 USD\"] [--depth 2] [--fan-out 4] [--hosts a,b] [--until 2h]", "prints the fleet id, <name>-<yyyymmdd>"]],
    flags: [
      ["--approvals native|bypass", "the most a member may run with; absent means native", "native"],
      ["--budget <amount unit>", "the most the fleet may spend in total, \"20 USD\" or \"5000 tokens\"", "uncapped"],
      ["--depth <n>", "the deepest member allowed; 1 means roots may spawn and their members may not", "1"],
      ["--fan-out <n>", "the most members one swarm may hold", "the engine's default"],
      ["--hosts <a,b>", "hostnames members may run on", "this host"],
      ["--until <dur|iso>", "when every member under it is stopped", "no deadline"],
      ["--sysop <url>", "the human's OpenProfile.md URL", "<user>@<host>"],
      ["--json", "machine-readable", ""],
    ],
    note: "writes fleet.open with by: sysop and the id to $OPENFLEET_HOME/current. refuses with exit 4 when OPENFLEET_MEMBER is set." },
  { name: "cap", description: "sysop only: set a fleet's whole ceiling, or narrow a running swarm's",
    synopsis: [["moshcode fleet cap <fleet|swarm> [--approvals …] [--budget …] [--depth …] [--fan-out …] [--hosts …] [--until …]", ""]],
    flags: [
      ["--approvals native|bypass", "", ""],
      ["--budget <amount unit>", "", ""],
      ["--depth <n>", "", ""],
      ["--fan-out <n>", "", ""],
      ["--hosts <a,b>", "", ""],
      ["--until <dur|iso>", "", ""],
      ["--fleet <id>", "look for the swarm in this fleet only", "every fleet"],
      ["--json", "machine-readable", ""],
    ],
    note: "on a fleet the keys given are the whole new ceiling; on a swarm they must narrow what it has. members already above the new "
      + "ceiling, a bypass member under a now-native ceiling or one on a now-forbidden host, are stopped with member.end stopped. "
      + "refuses with exit 4 when OPENFLEET_MEMBER is set." },
  { name: "tree", description: "one fleet, or every fleet on this host, as a tree",
    synopsis: [["moshcode fleet tree [fleet] [--json]", ""]],
    flags: [["--json", "the folded model: fleets, nodes, refusals, spend", ""]],
    note: "fleet, its root members, each member's swarms, each swarm's members: state, engine, depth, spend against budget, owns, and a "
      + "[bypass] mark on every member whose approvals are bypassed. a herd session with no record is a root of the implicit fleet "
      + "marked [roster]; a recorded moshcode pane the herd roster can hold and no longer lists gets member.end lost (a claude code "
      + "session is never marked lost here: this tool reads no claude roster). tree also enforces the ceiling's clock and budget: a "
      + "working member past its until is stopped with member.end timeout, one under a swarm or fleet that has spent its budget with "
      + "member.end budget, then the swarm's swarm.end once every member has ended." },
  { name: "stop", description: "end a member, a swarm, or a whole fleet as one unit",
    synopsis: [
      ["moshcode fleet stop <member|swarm>", "nested swarms first, each with its own swarm.end, then the members, then the target's swarm.end"],
      ["moshcode fleet stop --fleet <fleet>", "everything in the fleet"],
    ],
    flags: [["--fleet <id>", "stop every swarm and root member of this fleet", ""], ["--json", "machine-readable", ""]],
    note: "each member ends through its own engine: a moshcode pane through the herd, a claude code job through `claude stop <job id>` "
      + "(the 8-hex id; an interactive claude session has none and is reported), a `claude -p` through its pid; one it cannot reach is "
      + "reported, never faked, and its swarm stays open until it has an end line. an agent (OPENFLEET_MEMBER set) may stop only a swarm "
      + "it spawned or a member under one; --fleet, an ancestor or a sibling's swarm is refused with exit 4. a member already ended, or "
      + "never started, writes nothing." },
  { name: "log", description: "the ledger for a fleet, a swarm or a member, in order",
    synopsis: [["moshcode fleet log [fleet] [--since 1h] [--member <id>] [--swarm <id>] [--json]", ""]],
    flags: [
      ["--since <dur|iso>", "only lines from then on", "everything"],
      ["--member <id>", "lines about, or by, one member", ""],
      ["--swarm <id>", "one swarm: its spawn, its members' starts and ends, its end", ""],
      ["--fleet <id>", "one fleet", "every fleet, merged by time"],
      ["--json", "one JSON object per line, as the ledger holds them", ""],
    ],
    note: "who did what, in order: by is sysop or a member id; what each member spent, how each ended, what was refused and why." },
  // PRD 0019 R2 and R3. Two verbs, additive to the spec's five: one an engine's
  // hook calls on every turn, one a person runs when the record has grown.
  { name: "beat", description: "record that a run is alive, and what it is doing (PRD 0019 R2)",
    synopsis: [["moshcode fleet beat <run> [--state working|blocked|done|idle] [--session <name>] [--ttl 10m] [--json]", ""]],
    flags: [
      ["--state <state>", "what the run is doing. a beat with a state is reported as known rather than inferred", "liveness only"],
      ["--kind <kind>", "for a blocked state: permission, question or menu", ""],
      ["--fleet <id>", "the fleet the run belongs to", "$MOSHCODE_RUN_FLEET, else this process's fleet"],
      ["--session <name>", "the herd session the run drives", "$MOSHCODE_HERD_NAME"],
      ["--ttl <dur>", "how long the beat is worth believing, capped at 10m", "10m"],
      ["--json", "the beat as written", ""],
    ],
    note: "the verb an engine's lifecycle hook calls. a run that beats is shown on the roster as known; a session with no run is inferred "
      + "from its screen and prints a trailing ?. heartbeats exist only for runs moshcode started, so both tiers are permanent." },
  { name: "gc", description: "prune ended runs, newest first per working directory (PRD 0019 retention)",
    synopsis: [["moshcode fleet gc [fleet] [--keep 20] [--older-than 30d] [--dry-run] [--json]", ""]],
    flags: [
      ["--keep <n>", "ended runs to keep per working directory", "20"],
      ["--older-than <dur>", "drop any ended run older than this, however few there are", "30d"],
      ["--dry-run", "say what would go and remove nothing", ""],
      ["--json", "the report: what was removed, why, and what was kept", ""],
    ],
    note: "an immutable run record grows without bound, so this is how it is allowed to be immutable. a run with no run.end is never a "
      + "candidate at any age, only this host's ledger is rewritten, and only run.* lines are dropped: member.start, swarm.end and "
      + "ceiling.refuse are the record of what agents were allowed to do and no retention policy removes those." },
];

// The business layer's verbs. Flatter than the herd's on purpose: these are
// commands somebody types between other work, and a verb that needs a paragraph
// to explain itself is a verb in the wrong place.
export const SSH_VERBS = [
  { name: "list", description: "every target, and whether its connection is up",
    synopsis: [["moshcode ssh [list] [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "add", description: "name a box: user@host, or an alias from ~/.ssh/config",
    synopsis: [["moshcode ssh add <name> <user@host|alias> [--port N] [--cwd PATH] [--persist 10m]", ""]],
    flags: [
      ["--port <n>", "ssh port, when ~/.ssh/config does not say", "22"],
      ["--cwd <path>", "where exec and the interactive shell start", "the remote login directory"],
      ["--persist <dur>", "how long the connection outlives its last client", "10m"],
      ["--json", "machine-readable", ""],
    ] },
  { name: "remove", description: "forget a target (and close its connection)",
    synopsis: [["moshcode ssh remove <name>", ""]] },
  { name: "show", description: "one target in full, with its socket and state",
    synopsis: [["moshcode ssh show <name> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "open", description: "authenticate once and keep the connection",
    synopsis: [["moshcode ssh open <name> [--persist 10m] [--batch] [--json]", ""]],
    flags: [
      ["--persist <dur>", "how long it outlives its last client", "10m"],
      ["--batch", "never prompt — fail instead (the default when stdin is not a terminal)", ""],
      ["--json", "machine-readable; alreadyOpen says whether it was up", ""],
    ] },
  { name: "check", description: "is the connection up? (exit 0 yes, 1 no)",
    synopsis: [["moshcode ssh check <name> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "close", description: "hang up, with ssh's own -O exit",
    synopsis: [["moshcode ssh close <name> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "exec", description: "one command over the connection — no PTY, no shared shell state",
    synopsis: [["moshcode ssh exec <name> [--cwd PATH] [--env K=V…] [--stdin] [--tty] [--timeout 2m] [--sh] [--json] -- <command…>", ""]],
    flags: [
      ["--cwd <path>", "run it here, this once", "the target's cwd"],
      ["--env <K=V>", "an environment variable for this command only (repeatable)", ""],
      ["--stdin", "forward this process's stdin, raw", ""],
      ["--tty", "allocate a terminal (sudo, editors, anything that insists)", ""],
      ["--timeout <dur>", "kill it after this long — exit 124", ""],
      ["--sh", "the one argument is a shell snippet, pipes and all", ""],
      ["--batch", "never prompt for auth — fail instead", ""],
      ["--json", "{ ok, transportOk, code, signal, stdout, stderr, durationMs }", ""],
    ],
    examples: [
      ["moshcode ssh exec dev -- git status --short", ""],
      ["moshcode ssh exec dev --json -- grep -rn TODO src", "exit 1 is grep's answer, not a transport failure"],
      ["moshcode ssh exec dev --sh 'git log --oneline | head -5'", "a pipeline, on purpose"],
    ] },
  { name: "put", description: "copy a file up over the connection, atomically",
    synopsis: [["moshcode ssh put <name> <local> <remote> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "get", description: "copy a file down over the connection",
    synopsis: [["moshcode ssh get <name> <remote> <local> [--json]", ""]],
    flags: [["--json", "machine-readable", ""]] },
  { name: "shell", description: "a persistent remote shell in tmux, and the verbs to drive it",
    synopsis: [
      ["moshcode ssh shell <name> --name <session>", "create or attach — Ctrl-b d leaves it running"],
      ["moshcode ssh shell send <name>/<session> <text>", "type a line into it"],
      ["moshcode ssh shell read <name>/<session> [--lines N]", "its screen, as text"],
      ["moshcode ssh shell kill <name>/<session>", "end it"],
      ["moshcode ssh shell list <name>", "every moshcode shell on the box"],
    ],
    flags: [
      ["--name <session>", "which shell", "main"],
      ["--lines <n>", "how much screen to read", "60"],
      ["--json", "machine-readable", ""],
    ],
    examples: [
      ["moshcode ssh shell dev --name app", ""],
      ["moshcode ssh shell send dev/app \"pnpm dev\"", ""],
      ["moshcode ssh shell read dev/app --lines 40", ""],
    ] },
  { name: "bench", description: "measure fresh connections against the shared one, on this host",
    synopsis: [["moshcode ssh bench <name> [--n 20] [--json]", ""]],
    flags: [["--n <runs>", "how many of each", "20"], ["--json", "machine-readable", ""]] },
];

export const TIMER_VERBS = [
  { name: "on", description: "start the clock", synopsis: [["moshcode timer on [client] [--task …] [--agents N|auto]", ""]] },
  { name: "off", description: "stop it and write the entry", synopsis: [["moshcode timer off [--note …]", ""]] },
  { name: "switch", description: "stop one and start another in a breath", synopsis: [["moshcode timer switch <client>", ""]] },
  { name: "status", description: "what is running, and what it is worth so far", synopsis: [["moshcode timer status [--json]", ""]] },
  { name: "log", description: "the entries behind an invoice", synopsis: [["moshcode timer log [--client <id>] [--week] [--unbilled] [--json]", ""]] },
  { name: "add", description: "log time you forgot to track", synopsis: [["moshcode timer add <client> <2h30m> [--task …] [--at <date>]", ""]] },
  { name: "rm", description: "drop an entry", synopsis: [["moshcode timer rm <id>", ""]] },
];

export const CLIENT_VERBS = [
  { name: "create", description: "add one", synopsis: [['moshcode client create "Acme Inc", https://acme.com, +1-555-0100', ""]] },
  { name: "list", description: "all of them", synopsis: [["moshcode client list [--json]", ""]] },
  { name: "show", description: "one in full", synopsis: [["moshcode client show <id> [--json]", ""]] },
  { name: "set", description: "change a field", synopsis: [["moshcode client set <id> --url https://… --contact.telephone …", ""]] },
  { name: "payee", description: "where their payments land", synopsis: [["moshcode client payee <id> <chain:address>", ""]] },
  { name: "rm", description: "forget one (tracked time is kept)", synopsis: [["moshcode client rm <id>", ""]] },
];

export const TEAM_VERBS = [
  { name: "create", description: "start a team", synopsis: [["moshcode team create <name> [--client <id>]", ""]] },
  { name: "add", description: "put somebody on it", synopsis: [["moshcode team add <team> <handle> [--role …] [--rate …]", ""]] },
  { name: "grant", description: "widen what they may do", synopsis: [["moshcode team grant <team> <handle> <permission…>", ""]] },
  { name: "revoke", description: "narrow it again", synopsis: [["moshcode team revoke <team> <handle> <permission…>", ""]] },
  { name: "show", description: "the roster and what each may do", synopsis: [["moshcode team show <team> [--json]", ""]] },
  { name: "can", description: "answer a permission question without running anything", synopsis: [["moshcode team can <team>/<handle> <permission>", ""]] },
  { name: "whoami", description: "who this pit is acting as", synopsis: [["moshcode team whoami", ""]] },
  { name: "rm", description: "drop a member, or the whole team", synopsis: [["moshcode team rm <team> [handle]", ""]] },
];

export const RATE_VERBS = [
  { name: "set", description: "write a rate down", synopsis: [["moshcode rate set <client|default> <spec> [--prefer SOL,USDC]", ""]] },
  { name: "list", description: "every rate you have set", synopsis: [["moshcode rate list [--json]", ""]] },
  { name: "show", description: "the one that applies to a client", synopsis: [["moshcode rate show <client>", ""]] },
  { name: "rm", description: "drop one", synopsis: [["moshcode rate rm <client|default>", ""]] },
];

export const BILLING_VERBS = [
  { name: "list", description: "invoices you have recorded", synopsis: [["moshcode billing list [--json]", ""]] },
  { name: "show", description: "one invoice, with its lines", synopsis: [["moshcode billing show <id> [--json]", ""]] },
  { name: "void", description: "un-claim the time; the record stays", synopsis: [["moshcode billing void <id>", ""]] },
];

export const PAYMENT_VERBS = [
  { name: "list", description: "gateways, and which one is chosen", synopsis: [["moshcode payments list [--json]", ""]] },
  { name: "connect", description: "choose a rail and log into it", synopsis: [["moshcode payments connect <gateway> [--chain … --address …] [--vault …]", ""]] },
  { name: "default", description: "which rail invoices go out on", synopsis: [["moshcode payments default <gateway>", ""]] },
  { name: "disconnect", description: "forget a rail (the CLI stays logged in)", synopsis: [["moshcode payments disconnect <gateway>", ""]] },
];

export const WORK_VERBS = [
  { name: "ls", description: "every queue on this box, with its counts",
    synopsis: [["moshcode work ls [--json]", ""]] },
  { name: "add", description: "queue one task, or a file of them; a task without a verify command is refused",
    synopsis: [
      ["moshcode work add <queue> \"<prompt>\" --verify \"<cmd>\" [--cwd .] [--title …] [--max-attempts 3]", "prints the task id"],
      ["moshcode work add <queue> --file tasks.jsonl [--verify \"<cmd>\"]", "one JSON object per line: prompt, verify, cwd, title"],
    ],
    flags: [
      ["--verify <cmd>", "the shell command whose exit 0 means done, run from --cwd", "required"],
      ["--cwd <dir>", "where the task works and verify runs", "."],
      ["--title <text>", "the one line the inbox and status show", "the prompt's first line"],
      ["--max-attempts <n>", "attempts before the task goes to the inbox", "3"],
      ["--file <path|->", "a JSON array or JSON lines of tasks; --verify and --cwd fill what a line leaves out", ""],
      ["--json", "machine-readable", ""],
    ],
    note: "the id is a hash of prompt, verify and cwd: the same ask added twice is one task, in whatever state it is in." },
  { name: "from-tests", description: "run each test file on its own and queue one task per failing file",
    synopsis: [["moshcode work from-tests <queue> [files…] [--runner \"node --test\"] [--cwd .] [--jobs 8]", ""]],
    flags: [
      ["--runner <cmd>", "how to run one test file; the file is appended", "node --test"],
      ["--cwd <dir>", "the project root", "."],
      ["--jobs <n>", "files run at a time while scanning", "8"],
      ["--timeout <dur>", "how long one file may take while scanning", "120s"],
      ["--max-attempts <n>", "attempts per task", "3"],
      ["--json", "machine-readable", ""],
    ],
    note: "files default to *.test.{js,mjs,cjs,ts,mts} under test/ and tests/. each task's verify is `<runner> <file>` and its prompt "
      + "carries the failure output, so a worker starts from the error instead of rediscovering it." },
  { name: "run", description: "drain a queue with headless workers until nothing is pending",
    synopsis: [["moshcode work run <queue> [-n 4] [--engine claude] [--timeout 30m] [--setup \"<cmd>\"] [--no-isolate]", ""]],
    flags: [
      ["-n, --workers <n>", "workers at once; checked against the fleet's fan_out ceiling", "4"],
      ["--engine <engine>", "which engine works", "the first installed"],
      ["--timeout <dur>", "how long one engine attempt may take", "30m"],
      ["--verify-timeout <dur>", "how long verify (and --setup) may take", "10m"],
      ["--limit <n>", "stop after this many tasks have been taken", "no limit"],
      ["--setup <cmd>", "run in each fresh worktree before anything else; failing sends the task to the inbox", ""],
      ["--no-isolate", "work in the task's own directory instead of a worktree (one worker per checkout, or chaos)", ""],
      ["--no-precheck", "skip running verify before the first attempt", ""],
      ["--json", "the run as data", ""],
    ],
    note: "before the first attempt verify runs once: a task that already passes is done for the price of one verify. each attempt is "
      + "an OpenFleet member with the run's swarm id; the engine gets OPENFLEET_* plus MOSHCODE_WORK_QUEUE and MOSHCODE_WORK_TASK. "
      + "engine output lands in runs/<id>-<n>.log. several `work run`s on one queue, on one box or several sharing the directory, "
      + "split the tasks between them." },
  { name: "status", description: "the queue as numbers: pending, working, done, inbox, attempts, pass rate, done per hour",
    synopsis: [["moshcode work status <queue> [--json]", ""]] },
  { name: "inbox", description: "only what needs a person: tasks that failed every attempt, could not set up, or no longer apply",
    synopsis: [["moshcode work inbox <queue> [--json]", "the reason, the last lines of verify, and the kept worktree"]] },
  { name: "show", description: "one task, with every attempt's exits and summary",
    synopsis: [["moshcode work show <queue> <id> [--json]", ""]] },
  { name: "retry", description: "send inbox tasks back to the queue with a fresh attempt budget",
    synopsis: [["moshcode work retry <queue> <id…> | --all", "the old attempts are kept as history"]],
    flags: [["--all", "every task in the inbox", ""]] },
  { name: "drop", description: "remove tasks and their patches (not one a worker holds)",
    synopsis: [["moshcode work drop <queue> <id…>", ""]] },
  { name: "apply", description: "apply every passing, unapplied patch to its checkout, oldest first",
    synopsis: [["moshcode work apply <queue> [--dry-run] [--json]", ""]],
    flags: [["--dry-run", "check each patch and apply none", ""], ["--json", "machine-readable", ""]],
    note: "each patch is `git apply --check`ed first, so the checkout never gets half of one. one that no longer applies goes to the "
      + "inbox; retry runs it again against the new HEAD." },
  { name: "recover", description: "put back claims whose worker died, or that are older than --stale",
    synopsis: [["moshcode work recover <queue> [--stale 2h]", "run does this for dead workers on this host by itself"]],
    flags: [["--stale <dur>", "also put back claims older than this, from any host", ""]] },
];

export const OMARCHY_VERBS = [
  { name: "status", description: "the snapshot the bar polls: agents, counts, burn, alerts",
    synopsis: [["moshcode omarchy status [--json] [--ttl <secs>] [--no-cache]", ""]],
    flags: [
      ["--ttl <secs>", "how long a cost reading stays good", "5"],
      ["--no-cache", "read cost fresh, whatever it costs", ""],
    ] },
  { name: "validate", description: "the marketplace's manifest and layout checks, in JS",
    synopsis: [["moshcode omarchy validate [dir] [--json]", "defaults to the plugin this package ships"]] },
  { name: "install", description: "copy the plugin into ~/.config/omarchy/plugins and ask the shell to rescan",
    synopsis: [["moshcode omarchy install [--link] [--json]", "--link is the development path"]] },
  { name: "doctor", description: "omarchy, omarchy-shell, qmllint, the plugin dir, and the installed version",
    synopsis: [["moshcode omarchy doctor [--json]", ""]] },
];

export const VERB_TABLES = {
  HERD_VERBS,
  FLEET_VERBS,
  WORK_VERBS,
  OMARCHY_VERBS,
  SSH_VERBS,
  TIMER_VERBS,
  CLIENT_VERBS,
  TEAM_VERBS,
  RATE_VERBS,
  BILLING_VERBS,
  PAYMENT_VERBS,
  MCP_VERBS,
  SKILL_VERBS,
  UPGRADE_TARGETS,
  DNS_VERBS,
  TRADE_VERBS,
  STOCKS_VERBS,
  CRYPTO_VERBS,
  NEWS_VERBS,
  PLUGIN_VERBS,
};

/**
 * The pit's own command surface (PRD 0006 R12).
 *
 * Separate from CORE_CLI_COMMANDS because it genuinely is: the pit dispatches
 * `/shell` and `/quit`, which have no CLI equivalent, and does not dispatch
 * `dns`, `console`, `doh`, `site`, `template`, `completion` or `uninstall`,
 * which do. `/help` used to imply otherwise by omission — it listed neither the
 * commands it lacked nor `/logout`, which it has.
 *
 * `cli` points at the CORE_CLI_COMMANDS entry that documents the same verb, so
 * `/help <command>` renders the flags and examples already written there rather
 * than a second, thinner copy that drifts.
 */
export const PIT_COMMANDS = [
  { name: "new", pitOnly: true,
    description: "open and switch to another moshcode tab" },
  { name: "agents", aliases: ["agent", "engines"], args: "[name]", cli: "agents",
    description: "list engines, open their agent view, or launch autonomously" },
  { name: "start", args: "<engine> [args…]", cli: "start",
    description: "raw launch; inject no engine arguments" },
  { name: "herd", args: "[verb] [args…]", cli: "herd",
    description: "sessions that keep running when you leave" },
  { name: "ps", cli: "ps",
    description: "what the herd is running, and which one wants you" },
  { name: "swarm", args: "<task> [--agents 4] [--verify]", cli: "swarm",
    description: "one task, a herd of agents, one answer" },
  { name: "fleet", args: "[verb] [args…]", cli: "fleet",
    description: "the fleet tree, and the sysop's verbs over it" },
  { name: "omarchy", args: "[verb] [args…]", cli: "omarchy",
    description: "the herd on the Omarchy bar: the snapshot, and the plugin around it" },
  { name: "handoff", args: "<from> <to> [--session <id>]", cli: "handoff",
    description: "move a conversation to another engine, with its history" },
  { name: "cost", aliases: ["usage"], args: "[name] [--all]", cli: "cost",
    description: "what the herd is spending, from the engines' own logs" },
  { name: "attach", args: "<name>", cli: "attach",
    description: "step into a herd session (detach leaves it running)" },
  { name: "kill", args: "<name…>", cli: "kill",
    description: "end a herd session" },
  { name: "wait", args: "<name> [--state …]", cli: "wait",
    description: "block until a session is blocked or done" },
  { name: "restore", args: "[--resume]", cli: "restore",
    description: "rebuild the herd's sessions after a reboot" },
  { name: "ssh", args: "[name|verb] [args…]", cli: "ssh",
    description: "persistent SSH workspaces — one connection, many clean commands" },
  { name: "tools", args: "[name] [args…]", cli: "tools",
    description: "list workflow tools, or run one" },
  { name: "trade", args: "<verb> [args…]", cli: "trade",
    description: "look up markets and preview/place Alpaca orders" },
  { name: "stocks", aliases: ["advisor"], args: "<symbol|verb> [args…]", cli: "stocks",
    description: "equity research from advis0r.com" },
  { name: "crypto", aliases: ["coins"], args: "<pair|verb> [args…]", cli: "crypto",
    description: "crypto market data from advis0r.com" },
  { name: "news", args: "[keyword…|verb] [args…]", cli: "news",
    description: "headlines from your feeds, or a search" },
  { name: "rss", aliases: ["reader"], cli: "rss",
    description: "read the same headlines in a full-screen reader" },
  { name: "timer", args: "on|off|status|log|add|rm [args…]", cli: "timer",
    description: "track time — on, off, and what it added up to" },
  { name: "client", aliases: ["business", "merchant", "customer"], args: "<verb> [args…]", cli: "client",
    description: "who the work is for" },
  { name: "team", aliases: ["teams"], args: "<verb> [args…]", cli: "team",
    description: "who may do what on this machine" },
  { name: "rate", aliases: ["rates"], args: "set <client|default> <spec>", cli: "rate",
    description: "what an hour of agent time costs" },
  { name: "billing", aliases: ["invoice"], args: "<client> [--mark] [--send]", cli: "billing",
    description: "turn tracked time into an invoice" },
  { name: "payments", args: "[connect <gateway>]", cli: "payments",
    description: "the rail invoices go out on" },
  { name: "plugin", aliases: ["plugins"], args: "<verb> [name]", cli: "plugin",
    description: "install moshcode's slash commands into Claude Code" },
  { name: "games", aliases: ["game", "arcade", "play"], args: "[game]", cli: "games",
    description: "the arcade — tetris, invaders, pac-man, frogger, kong, outrun, chess and more" },
  { name: "shorten", aliases: ["short", "link"], args: "<url> | list | rm <code>", cli: "shorten",
    description: "mint a short link on the pit — /f/<code> follows to your url" },
  { name: "socials", aliases: ["social"], pitOnly: true,
    description: "list social networks available for posting" },
  { name: "post", args: '<social> "message"', pitOnly: true,
    description: "open a social composer with a prepared post" },
  { name: "install", args: "<engine|tool>", cli: "install",
    description: "install an engine or workflow tool" },
  { name: "upgrade", aliases: ["update"], args: "[name…]", cli: "upgrade",
    description: "update moshcode + installed engines/tools" },
  { name: "mcp", args: "<verb> [args…]", cli: "mcp",
    description: "register and inspect MCP servers" },
  { name: "skill", aliases: ["skills"], args: "<verb> [args…]", cli: "skill",
    description: "install and inspect agent skills" },
  { name: "prd", args: "[idea…]", cli: "prd",
    description: "publish a numbered PRD, or list them with no argument" },
  { name: "run", args: "<file.mosh> [--max N] [--dry-run]", cli: "run",
    description: "run a moshscript" },
  { name: "login", args: "[--device] [--browser]", cli: "login",
    description: "connect this machine to app.moshcode.sh" },
  { name: "whoami", cli: "whoami", description: "who this machine is logged in as" },
  // Dispatched since forever and missing from /help until now.
  { name: "logout", cli: "logout", description: "clear the logged-in account" },
  { name: "export", args: "users [--all [--full]] [--clean] [--format csv|json] [-o file]", cli: "export",
    description: "operator only: export users to a file (--all = every property), optionally cleaned" },
  { name: "save", args: "[--dry-run] [--force]", cli: "save",
    description: "save this pit's settings to your moshcode.sh account" },
  { name: "load", args: "[--dry-run] [--force]", cli: "load",
    description: "bring your saved settings onto this machine" },
  { name: "pwd", aliases: ["where"], cli: "pwd",
    description: "show the current dir + git repo/branch/origin" },
  { name: "shell", aliases: ["sh"], args: "[cmd]", pitOnly: true,
    description: "drop into $SHELL (exit → back to the pit); also !cmd" },
  { name: "nice", aliases: ["throttle"], args: "<command> | on | off | cpu <n> | io <n> | mem <size>", pitOnly: true,
    description: "run something at low priority so the box stays usable",
    synopsis: [
      ["/nice <command> [args]", "run one line throttled — a pit command, engine, tool, alias or shell line"],
      ["/nice [status]", "what the throttle is set to"],
      ["/nice on | off", "throttle everything from here on (off by default)"],
      ["/nice cpu <-20..19>", "nice level — higher yields more CPU"],
      ["/nice io <0..7>", "ionice best-effort level"],
      ["/nice mem <size> | off", "memory ceiling per engine (needs systemd)"],
    ],
    examples: [
      ["/nice agents claude", "throttle this engine, leave the setting alone"],
      ["/nice pnpm -r build", "a shell line works too"],
      ["/nice on", "nice -n10 + ionice -c2 -n7 for every engine started after"],
      ["/nice mem 2G", "the ceiling nice(1) can't give you — a runaway dies alone"],
    ],
    seeAlso: ["agents", "start", "alias"] },
  { name: "alias", aliases: ["aliases"], args: 'set <name> "<cmd>" | list | get | rm | install <tool>', pitOnly: true,
    description: "name a line you keep retyping; /<name> runs it",
    synopsis: [
      ['/alias set <name> "<command>"', "define one (also: /alias <name> \"<command>\")"],
      ["/alias [list] [--json]", "every alias"],
      ["/alias get <name>", "what one expands to"],
      ["/alias rm <name>", "forget one"],
      ["/alias install <tool> | --all", "re-adopt a tool's aliases (/install does it too)"],
    ],
    examples: [
      ['/alias set gs "git status"', "then /gs — and /gs -sb appends"],
      // Deliberately not `cc`: that one is already how the pit spells claude,
      // so the example would print a refusal for anyone who typed it.
      ['/alias set cx "/agents codex"', "a pit command, not a shell one"],
      ["/alias install cli-tools", "/blog, /free, /whois — from the tool itself"],
      ["/alias rm gs", ""],
    ],
    note: "the command runs in $SHELL unless it starts with / — then it is a pit command. "
      + "Aliases live in ~/.moshcode/aliases.json and cannot shadow a pit command, engine, or tool. "
      + "/alias install never overwrites a name you bound yourself.",
  },
  { name: "help", aliases: ["?", "h"], args: "[command]", pitOnly: true,
    description: "this, or one command in detail" },
  { name: "quit", aliases: ["exit", "q"], pitOnly: true,
    description: "leave the pit  (or Ctrl-D)" },
];

/**
 * CLI verbs the pit does not have.
 *
 * Named rather than silently absent: "it isn't here" is a different answer from
 * "you typed it wrong", and only one of them tells you to use the CLI instead.
 */
export const NOT_IN_PIT = ["uninstall", "dns", "doh", "site", "template", "console", "completion", "commands", "version"];
