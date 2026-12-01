# moshcode 🤘

A metal wrapper CLI for agentic coding. moshcode doesn't reinvent the agent — it
**installs and drives** existing ones (opencode, Claude Code, codex) and adds a
tiny scripting toolkit (moshscript) on top. It also conducts adjacent native
workflow tools for finding work and getting paid.

## Install

```sh
curl -fsSL https://moshcoding.com/install.sh | sh
```

Zero-dependency ESM — all it needs is Node.js 18+. Later: `… | sh -s -- update`
to upgrade, `… | sh -s -- remove` to uninstall.

## Commands

`moshcode help <command>` drills into any of these — flags, examples and all.
`moshcode help --json` is the same thing for a machine.

This table is generated from the command table the CLI itself dispatches from
(`moshcode help --markdown`), so it cannot describe a verb that does not exist
or miss one that does. A test fails the build when it drifts.

<!-- COMMANDS:START -->
| command | group | what it does |
|---|---|---|
| `moshcode agents` | engines | list engines, open their agent view, or launch autonomously |
| `moshcode start` | engines | launch an engine with its native defaults |
| `moshcode oneshot` | engines | run one prompt on one engine (CLI or API: zai, perplexity, fugu) and print the answer |
| `moshcode hooks` | engines | fan-out prompt runner: a signed webhook in, one signed result per engine back out |
| `moshcode herd` | runtime | run agent sessions that outlive this terminal |
| `moshcode swarm` | runtime | one task, a herd of agents, one answer — plan, fan out, verify, synthesise (PRD 0015) |
| `moshcode omarchy` | runtime | the herd on the Omarchy bar: the snapshot a QML widget polls, and the plugin around it (PRD 0017) |
| `moshcode fleet` | runtime | the OpenFleet sysop tool: open a fleet, cap it, see the tree, stop a swarm, read the ledger (PRD 0016) |
| `moshcode work` | runtime | a queue of tasks that carry their own verify command, drained by headless workers; you see only the inbox (PRD 0021) |
| `moshcode handoff` | runtime | move a conversation from one engine to another, with its history (PRD 0018) |
| `moshcode ps` | runtime | list herd sessions and what each one is doing |
| `moshcode cost` <br>`usage` | runtime | what each session is spending, read from the engines' own logs |
| `moshcode attach` | runtime | attach this terminal to a herd session |
| `moshcode kill` | runtime | end a herd session |
| `moshcode wait` | runtime | block until a session is blocked, done, or idle |
| `moshcode restore` | runtime | rebuild the herd's sessions after a reboot |
| `moshcode ssh` | runtime | persistent SSH workspaces — one connection, many clean commands |
| `moshcode install` | engines | install an engine or workflow tool |
| `moshcode uninstall` <br>`remove` | engines | take an engine or workflow tool off this machine |
| `moshcode upgrade` <br>`update` | engines | update moshcode, engines, or tools |
| `moshcode mcp` | extend | register and inspect MCP servers |
| `moshcode skill` <br>`skills` | extend | install and inspect agent skills |
| `moshcode prd` | script | publish or list product requirement documents |
| `moshcode login` | account | authenticate with app.moshcode.sh |
| `moshcode whoami` | account | show the logged-in account |
| `moshcode logout` | account | clear the logged-in account |
| `moshcode save` | account | save this machine's pit settings to your account |
| `moshcode load` | account | bring your saved pit settings onto this machine |
| `moshcode export` | account | operator only: export users as CSV (this app, or --all properties), optionally cleaned |
| `moshcode console` | account | serve or connect to the browser terminal |
| `moshcode dns` | hosting | resolve Moshpit names on this machine |
| `moshcode name` | hosting | prove you hold a Moshpit name, or serve it from a c0mpute site |
| `moshcode doh` | hosting | run the DNS-over-HTTPS resolver |
| `moshcode site` <br>`serve` | hosting | install web-server config for a Moshpit name |
| `moshcode template` <br>`templates` | hosting | scaffold a stack for a Moshpit-hosted service |
| `moshcode shorten` <br>`short` `link` | hosting | mint a short link on the pit — /f/<code> follows to your url |
| `moshcode deploy` | hosting | upload a folder to your Moshpit server — it opens at <name> and <name>.pit.world |
| `moshcode games` <br>`game` `arcade` | arcade | the moshcode arcade — twenty-two games, no menus |
| `moshcode pwd` <br>`where` | system | show the current directory and git context |
| `moshcode engines` | engines | list engines and installation status, or apply an engine's settings defaults |
| `moshcode tools` | tools | list workflow tools and installation status |
| `moshcode trade` | tools | look up markets and trade through Alpaca |
| `moshcode stocks` <br>`advisor` | tools | equity research from advis0r.com |
| `moshcode crypto` <br>`coins` | tools | crypto market data from advis0r.com |
| `moshcode news` | tools | headlines from your feeds, or a search |
| `moshcode rss` | tools | read the same headlines in a full-screen reader |
| `moshcode timer` | business | track time — on, off, and what it added up to |
| `moshcode client` <br>`business` `merchant` `customer` | business | who the work is for — clients, businesses, merchants |
| `moshcode team` <br>`teams` | business | who may do what on this machine |
| `moshcode rate` <br>`rates` | business | what an hour of agent time costs |
| `moshcode billing` <br>`invoice` | business | turn tracked time into an invoice |
| `moshcode payments` | business | the rail invoices go out on |
| `moshcode plugin` <br>`plugins` | extend | install moshcode's slash commands into Claude Code |
| `moshcode commands` | script | list built-in moshscript commands |
| `moshcode completion` | extend | print a shell completion script |
| `moshcode run` | script | run a moshscript |
| `moshcode help` <br>`--help` `-h` | system | show command help |
| `moshcode version` <br>`--version` `-v` | system | show the installed version |
<!-- COMMANDS:END -->

## Engines

```sh
moshcode engines            # list installable engines
moshcode engines --json     # machine-readable install status for automation
moshcode install opencode   # install opencode (curl … | bash)
moshcode install privacycode # curl -fsSL https://getprivacycode.pwa.pit.world/install | sh
moshcode install claude     # npm i -g @anthropic-ai/claude-code
moshcode install codex      # npm i -g @openai/codex
moshcode install kimi       # curl -fsSL https://code.kimi.com/kimi-code/install.sh | bash
moshcode install qwen       # npm i -g @qwen-code/qwen-code
moshcode install deepseek   # npm i -g @serjm/deepseek-code
moshcode install mimocode   # curl -fsSL https://mimo.xiaomi.com/install | bash   (binary: mimo)
moshcode install omp        # curl -fsSL https://omp.sh/install | sh
moshcode install openagents # curl -fsSL https://openagents.org/install.sh | bash
```

`openagents` is the odd one out: a launcher that supervises the engines above
rather than a coding agent itself. Its installer ends by offering to pair the
machine with a workspace — press Enter to skip that.

### API-only engines: zai, perplexity, fugu

Three engines are an OpenAI-compatible HTTP API and nothing else, so there is
nothing to install and no interactive session to open (`moshcode zai` says so
and points here). They answer one prompt at a time, through `moshcode oneshot`,
moshscript's `ai(prompt, { engine: "zai" })` and `moshcode hooks serve`. Each is
usable when its key is set:

| engine | aliases | key | default model (override) | base URL (override) |
| --- | --- | --- | --- | --- |
| `zai` | `glm`, `zhipu` | `ZAI_API_KEY` | `glm-5.2` (`ZAI_MODEL`) | `https://api.z.ai/api/coding/paas/v4` (`ZAI_BASE_URL`) |
| `perplexity` | `pplx`, `sonar` | `PERPLEXITY_API_KEY` | `sonar-reasoning-pro` (`PERPLEXITY_MODEL`) | `https://api.perplexity.ai` (`PERPLEXITY_BASE_URL`) |
| `fugu` | `sakana` | `FUGU_API_KEY` | `fugu` (`FUGU_MODEL`) | `https://api.sakana.ai/v1` (`FUGU_BASE_URL`) |

```sh
moshcode oneshot zai "explain this regex: ^a+$"
git diff | moshcode oneshot pplx -
moshcode oneshot claude "one-line summary of RFC 9110"   # CLI engines too, in print mode
moshcode oneshot --list                                  # who can answer here
```

`<think>…</think>` blocks from reasoning models are stripped from the answer.
`<KEY>_MAX_TOKENS` (for example `ZAI_MAX_TOKENS`) raises the 8192-token default.

### Fan-out prompt runner: `moshcode hooks serve`

One signed webhook in, the prompt run once on every available engine in
parallel, one signed webhook back per engine. Signing and delivery are
[`@profullstack/webhooks`](https://www.npmjs.com/package/@profullstack/webhooks)
(Standard Webhooks headers, CloudEvents bodies) with the shared secret in
`MOSHCODE_HOOKS_SECRET`; `serve` refuses to start without it.

```sh
export MOSHCODE_HOOKS_SECRET=$(moshcode hooks secret)
moshcode hooks serve --port 7690 --host 127.0.0.1 --concurrency 4 --timeout 180
```

`POST /hooks` takes a `moshcode.prompt.requested.v1` event whose data is
`{ run_id, prompt, engines?, timeout_s?, callback_url }` and answers `202
{ run_id, engines, skipped }` at once (401 for a bad signature, 400/413/422 for a
bad request). `prompt` is at most 20,000 characters; `callback_url` must be
https, or http to localhost, 127.0.0.1 or host.docker.internal. Each engine then
posts back `moshcode.prompt.result.v1` with `{ run_id, engine, kind, ok, output,
error, exit_code, ms, model, truncated }`, and the run ends with
`moshcode.prompt.completed.v1` `{ run_id, total, ok, failed, ms }`. `GET
/engines` (`{ engines: [{ name, kind, available, reason? }] }`) and `GET
/healthz` are unsigned.

A prompt from the network gets the narrowest run moshcode has: plain print
mode with no yolo or skip-permissions flag, a fresh empty temp directory that is
deleted afterwards, a hard deadline that kills the engine's whole process tree,
and output capped at 64 KB. An engine that exits 0 with no output is reported
as `ok: false` (`"empty answer"`), and an engine whose binary is a mise shim
with no version set is `available: false` with mise's reason.

One-shot runs (`oneshot` and `hooks serve`) wire some CLI engines from API keys
in the environment, for that engine's child process only:

| engine | uses | becomes |
| --- | --- | --- |
| `qwen` | `QWEN_API_KEY` or `DASHSCOPE_API_KEY` | `--auth-type openai --openai-base-url <QWEN_API_URL or DashScope intl> -m <QWEN_MODEL or qwen-plus>`, key in qwen's `OPENAI_API_KEY`; always `--safe-mode` (no MCP servers) |
| `kimi` | `MOONSHOT_API_KEY` (or `KIMI_API_KEY`) | `KIMI_MODEL_NAME=<KIMI_MODEL or kimi-k2.6>` + `KIMI_MODEL_API_KEY`, instead of the `kimi login` provider |
| `deepseek` | `DEEPSEEK_API_KEY`, `DEEPSEEK_API_URL`; `MOSHCODE_DEEPSEEK_VIA=dashscope` routes it through `DASHSCOPE_API_KEY` (`MOSHCODE_DEEPSEEK_MODEL`, default `deepseek-v3.2`) | always `--approval-mode plan` (its headless default approves every tool) |
| `aider` | `AIDER_MODEL`, else `DASHSCOPE_API_KEY` (`openai/qwen-plus`), else `GEMINI_API_KEY`, else `DEEPSEEK_API_KEY` | `--no-git --no-analytics …`, banner stripped from the answer |
| `claude` | | `--strict-mcp-config` (no MCP servers) |
| `gemini` | | `GEMINI_CLI_TRUST_WORKSPACE=true` in the runner's empty temp dir only |

### Autonomous agents versus raw starts

`agents` opens the engine's native **agent view** when it has one, so you land on
your agent list. Engines without an agents view instead start an autonomous
session by injecting the engine's native bypass or auto-approval mode. Either way,
use this only in an isolated container, VM, or workspace you trust:

```sh
moshcode agents claude      # claude agents --dangerously-skip-permissions  (agent view)
moshcode agents opencode    # opencode --auto                              (autonomous)
moshcode agents privacycode # privacycode --auto                           (autonomous)
moshcode agents codex       # codex --dangerously-bypass-approvals-and-sandbox agents (agent view)
moshcode agents gemini      # gemini --approval-mode=yolo                       (autonomous)
moshcode agents kimi        # kimi --yolo                                       (autonomous)
moshcode agents qwen        # qwen --approval-mode=yolo                         (autonomous)
moshcode agents deepseek    # deepseek-code --turbo                             (autonomous)
moshcode agents mimocode    # mimo --dangerously-skip-permissions --trust       (autonomous)
moshcode agents omp         # omp --auto-approve                                (autonomous)
moshcode agents aider       # aider --yes-always                                (autonomous)
moshcode agents openagents  # openagents                                        (dashboard)
```

### `agents c0mpute`: a coding agent on the c0mpute network

c0mpute has no coding CLI of its own, so moshcode is the harness. The agent runs
the loop locally and sends the model calls to the peer node that takes each job.
It reads, edits, runs commands and delegates to subagents, with the same UX as
Claude Code:

```sh
moshcode agents c0mpute                    # interactive session (also /agents c0mpute in the pit)
moshcode agents c0mpute -p "fix the failing test"   # print mode: answer on stdout
moshcode agents c0mpute -y -C ~/src/app     # never ask, work in ~/src/app (use a container)
moshcode agents c0mpute agents list         # manage agent definitions without a session
```

Inside a session:

| | |
|---|---|
| `/agents` | tasks and agents in one list (↑↓, enter opens, `e` edits an agent); `new` (drafted by c0mpute or by hand), `show`, `edit`, `rm`, `run <name> <task>` |
| `/tasks` | every task, ↑↓ to pick; → or enter opens its full context (prompt, conversation, tool results, progress, result), live while it runs, ← goes back; enter on a Needs input task answers it, `x` stops one |
| `& <task>` | run a task in the background; `moshcode agents c0mpute tasks` follows tasks from another terminal |
| `@<agent> <task>` | run one subagent directly |
| shift-tab | cycle permission mode: ask, accept edits, plan (read-only) |
| esc / ^C | interrupt the running turn |
| `/model`, `/models` | switch the model (saved), list what nodes serve |
| `/todos`, `/compact`, `/clear`, `/cost`, `/key`, `/cwd` | checklist, shrink context, fresh chat, usage, key, directory |

The harness also looks after itself, the way the big coding CLIs do:

- **Compacts on its own.** When the conversation outgrows the model's window
  (`C0AGENT_CONTEXT_CHARS`, 40,000 by default) and eliding old tool results is not
  enough, the older turns become a summary, the task and the newest turns stay
  word for word, and the files the agent changed are re-attached from disk.
- **Sorts failures before giving up.** A prompt too long for the node compacts
  and retries; a stalled node, timeout or empty answer backs off and retries
  (twice); "Network is busy", an empty balance, the free daily limit or a bad key
  end the turn with the reason.
- **Checks before it says done.** If the agent changed files and has not run a
  test, build or the code since, it is asked once to run something first.
  `C0AGENT_NO_VERIFY=1` turns this off; plan mode never asks.

The session also takes every command c0mpute.com/chat does, out of the box. Media
jobs run in the background (keep working; `/tasks` shows them) and save to
`./c0mpute-media/`:

| | |
|---|---|
| `/image <prompt>` | a picture from a c0mpute CPU worker (also `/img`, `/draw`) |
| `/video <prompt> [--model wan2.2-ti2v-5b]` | a short clip (also `/clip`, `/vid`) |
| `/music <style> [lyrics: …]` | a song; lyrics add vocals (also `/song`) |
| `/album <idea>` | a band, 8 named songs with lyrics, cover art, all in a zip (also `/lp`) |
| `/promo <url> [pixar\|anime\|claymation\|flat] [vertical]` | a promo video of a site with narration and music |
| `/push hosting <name>` · `ls` · `rm <name>` | publish the session's media and transcript as a site on the c0mpute network |
| `/connect hosting [node]` | list your hosting nodes, or pick the one `/push` uses |
| `/plugin add <url\|name>` · `ls` · `on`/`off`/`rm <name>` | chat plugins (remote MCP servers) on your c0mpute.com account |
| `/login` | sign in to c0mpute.com |

With no sign-in, media runs on the open network with your `ik_live_` key (or the
free tier). After `/login` (or `c0mpute chat login` on the same machine, or
`C0MPUTE_CHAT_KEY=c0k_…`) it runs on your c0mpute.com account, and `/push`,
`/connect` and `/plugin` work. In print mode a media line waits for the result and
prints the saved paths: `moshcode agents c0mpute -p "/image a red bicycle"`.

The lead agent can call `task` to hand a self-contained job to a subagent. Several
`task` calls in one reply run in parallel. Subagents start with a fresh
conversation, their own system prompt and their own tool list, and cannot spawn
subagents. Built-ins: `general-purpose`, `explore` (read-only search) and `plan`
(read-only architect). Your own agents are markdown files with frontmatter:

```markdown
---
name: test-runner
description: Runs the test suite and reports failures with file:line. Use after any change.
tools: bash, read, grep
model: qwen2.5:7b        # optional; omit to use the session model
---
You run the project's tests and report each failure with its file and line...
```

They load from `./.moshcode/agents` (project), then `~/.moshcode/agents` (user),
then Claude Code's `.claude/agents` (read-only, tool and model names mapped), then
the built-ins. The first one found for a name wins, and `/agents` shows what it
overrides. Edits and non-read-only commands ask first unless you pick another mode.
`ls`, `cat`, `git status`/`diff`/`log` and `rg` never ask.

Key: `C0MPUTE_API_KEY` or `/key ik_live_...` (saved 0600 in `~/.moshcode/c0mpute.json`).
With no key you get the free tier, 10 prompts a day. Model: `C0MPUTE_MODEL` or
`/model`. The default is the best house model, and smaller ones are tried when no
node serves it. **Privacy:** prompts and tool output (file contents, command
output) go to whichever peer node takes the job, so keep secrets out of a c0mpute
session.

Codex's native agents overview requires a CLI with `codex agents` support
(verified with 0.151.0) and, for the local daemon, the managed standalone
installation. `moshcode install codex` / `moshcode upgrade codex` use Codex's
official standalone installer on macOS/Linux; an npm-only install is not enough.
Existing npm installations are preserved. Windows retains npm and requires
`--remote <server>` for the agents overview.
`/agents codex` opens the same live overview of sessions on Codex's shared local
app-server daemon. The approval/sandbox bypass is passed for this invocation;
moshcode does not rewrite your global Codex settings or stop existing sessions.
Additional arguments are forwarded to the native `agents` subcommand, for example
`moshcode agents codex --no-alt-screen`.

For separate conversations, Codex's `/new` starts a fresh chat in the same CLI,
`/resume` reopens a saved chat, and `/fork` branches a conversation while preserving
the original. These commands are distinct from launching parallel subagents:
ask Codex to delegate work, then use its `/agent` or `/subagents` picker to switch
threads. See the [Codex command reference](https://learn.chatgpt.com/docs/developer-commands?surface=cli)
and [subagent guide](https://learn.chatgpt.com/docs/agent-configuration/subagents).

`start` is the explicit raw path. It injects nothing, so the native engine keeps
its normal permission model and receives only your arguments:

```sh
moshcode start claude
moshcode start codex --sandbox workspace-write
```

Bare engine commands remain raw for backward compatibility, so `moshcode claude`
is shorthand for `moshcode start claude`. In the TUI, use `/agents <engine>` for
autonomous mode or `/start <engine>` for raw mode. Running `moshcode agents` or
`/agents` without an engine still lists engines and their install status.

## The herd — sessions that outlive your terminal

Every launch above hands an engine the whole terminal and waits. That is why
they feel native, and it is also why the pit can only do one thing at a time and
why closing the lid kills the work.

The herd inverts it. Add `-d` and the session runs in a runtime that outlives
the pit, so you get your prompt back immediately:

```sh
moshcode start claude -d --name api      # runs in the background, prompt returns
moshcode agents codex -d                 # autonomous, and still detached
moshcode ps                              # who is running, and who wants you
moshcode attach api                      # step in; Ctrl-b d steps back out
moshcode kill api                        # end it
```

### Everything on screen at once

```sh
moshcode herd tile
```

```
┌─ work ──────────────────┬─ logs ──────────────────┐
│ $ npm test              │ tailing deploy.log      │
│ ✓ 1492 passing          │ 12:04 build ok          │
├─ api ───────────────────┴─────────────────────────┤
│ claude — Do you want to proceed?                  │
│ ❯ 1. Yes    2. No                                 │
└───────────────────────────────────────────────────┘
 herd            S:shell A:agent X:stop B:pop out z:zoom
```

Every member becomes a tile in one window. Click a tile to focus it, `Ctrl-b z`
to blow it up full-screen and again to come back, `Ctrl-b d` to leave the lot
running. Start and stop without leaving:

| key | |
|---|---|
| `Ctrl-b S` | new shell tile |
| `Ctrl-b A` | new claude tile |
| `Ctrl-b X` | stop the focused tile |
| `Ctrl-b B` | pop it out into its own session |
| `Ctrl-b z` | zoom / unzoom |

`moshcode herd untile` puts them all back in their own sessions. Tiling is just
a view — the processes never restart, and a tiled member stays on `moshcode ps`
and answers `read`, `prompt` and `wait` exactly as before.

Needs tmux. The `script(1)` fallback gives each session its own pty with no way
to lay them out together, so it says so and points at the list instead.

### The workspace

```sh
moshcode herd ui
```

```
┌ herd ──────┬─ api ─────────────────────────────┐
│ herd       │                                   │
│            │  claude                           │
│ MAIN       │  Do you want to proceed?          │
│ ▸ ! api    │  ❯ 1. Yes                         │
│   · work   │    2. No                          │
│ SCRATCH    │                                   │
│   · logs   │                                   │
│            │                                   │
│ ACTIONS    │                                   │
│   + shell  │                                   │
│   + agent  │                                   │
│   ✕ stop   │                                   │
│   ⊞ tile   │                                   │
│   ← detach │                                   │
│            │                                   │
│ enter ▸ …  │                                   │
│ F12 ▸ …    │                                   │
├────────────┴───────────────────────────────────┤
│ mosh ▸ ps · start claude · show <n> · detach   │
└────────────────────────────────────────────────┘
```

Members and actions down the left, the selected member's **real terminal** on
the right. Click a member to show it; click an action to start a shell, start an
agent, or stop the selected one. `q` detaches and leaves everything running.

Click the member that is already on screen — or press Enter — and the keyboard
goes to it, so you are typing at the agent itself.

### The mosh bar

The row along the bottom is a mosh prompt, and it is always there. **F12** jumps
to it from anywhere, including from inside an agent that has taken the keyboard,
which makes it the way out of a session you cannot otherwise leave. Esc goes
back to the session; `detach` leaves with everything still running.

It takes any `moshcode herd` verb, so you can start a second agent without
leaving the first:

```
mosh ▸ start claude          # another agent, now on screen
mosh ▸ show api              # put a different member up
mosh ▸ ps                    # the roster, over the session, then out of the way
```

`attach` means `show` here — in a workspace the word means "put it in the
content pane", and the real attach would be a tmux client inside a tmux client.
Output grows the bar over the content for as long as you are reading it, then it
collapses back to one row.

**`moshcode attach <name>` gets the bar too.** A session you attach to directly
grows the same one-line prompt along the bottom for as long as you are there,
and it is taken away again when you detach — so a member is a plain member when
nobody is looking at it. `show <name>` from that bar switches you to another
member (and gives that one a bar before you land in it). The bar is the bottom
row either way, which is why one key finds it in both places.

The right-hand pane is not a picture of a session — it *is* the session's pane,
moved in. tmux's model is session → window → pane, so moving between *windows*
cannot keep anything on screen; but `join-pane` moves a running pane into an
existing window, so swapping only the content pane leaves the sidebar untouched.
Both panes keep their process and their scrollback because tmux is moving the
real thing, not redrawing it.

Group sessions with `--herd <name>` when you start them; anything without one is
in `main`. Without tmux there is nothing to swap panes with, so `herd ui` falls
back to a plain clickable list.

### A workspace: a few shells and an agent

This is what most people actually want — a couple of shells to work in and an
agent or two running beside them, none of which die when the terminal does:

```sh
cd ~/src/coinpay
moshcode herd shell --name work          # a plain $SHELL
moshcode herd shell --name logs          # another
moshcode agents claude -d --name api     # and an agent
```

```sh
$ moshcode ps
  api    claude  blocked   ~/src/coinpay   3m   screen
  logs   shell   idle      ~/src/coinpay   3m   screen
  work   shell   idle      ~/src/coinpay   3m   screen

⚠ 1 waiting on you — moshcode attach api
```

`moshcode attach work` puts you in one; `Ctrl-b s` hops between all three;
`Ctrl-b d` leaves the lot running. Close the laptop and they are still there.

### Agents moshcode does not ship

`start` only knows the engines moshcode installs. `run` takes anything —
an agent with no install spec here, a build, a script:

```sh
moshcode herd run --name cur -- cursor-agent
moshcode herd run --name build -- npm run watch
```

Everything after `--` is the command, flags and all. These get a roster entry
and the same state detection as a known engine: the shared rules match what a
terminal *draws* — a y/n prompt, a numbered menu, "esc to interrupt" — not
anything engine-specific, so an agent moshcode has never heard of still shows up
`blocked` when it stops to ask you something.

Close the terminal, drop the SSH link, come back tomorrow — `moshcode ps` still
answers, and `moshcode attach` puts you back inside. In the pit the same verbs
are `/ps`, `/attach`, `/kill`, and the roster prints on the way in.

### Switching between them without leaving

Every session lives in one tmux server that moshcode owns, so once you are
attached to any of them you can move around the whole herd without going back to
the pit:

| key | |
|---|---|
| `Ctrl-b s` | pick from a list of every session |
| `Ctrl-b )` / `Ctrl-b (` | next / previous session |
| `Ctrl-b L` | back to the one you were just in |
| `Ctrl-b d` | detach — the session keeps running |

That server is started without your `~/.tmux.conf`, so these are the stock
bindings whatever your own tmux does with the prefix. Under the no-tmux fallback
there is no switcher: detach with `Ctrl-]` and `moshcode attach <name>` the next
one.

### Which one needs you

Every session carries a state: `working`, `blocked`, `done`, `idle`, or
`unknown`. `blocked` means a human decision is the only thing missing.

```
  api       claude  blocked   ~/src/coinpay        12m   hook
  web       codex   working   ~/src/ugig.net        4m   screen
  audit     opencode  done    ~/src/moshpit-dns     1h   runtime
```

State comes from one authority per session, never two. An engine that reports
through a lifecycle hook (`moshcode herd report <name> <state>`) is believed and
its screen is not second-guessed; everything else is classified from the bottom
of its screen. Nothing recognisable reads `unknown`, which is a safe answer —
detection never gates a launch. Patterns that go stale can be fixed in
`~/.moshcode/herd/rules.json` without waiting for a release.

Blocked can also come and find you, using the same notification fan-out as
`notify()`/`ask()`:

```sh
moshcode herd notify on --ask            # email/SMS/Slack/Telegram/push
moshcode herd start claude --name watch  # then run `moshcode herd watch` in the herd
```

With `--ask`, whatever you reply is typed into the session that was waiting.

### What it is costing

Every engine already writes down what it used, so nothing has to be
instrumented or proxied — `moshcode cost` reads the CLIs' own session logs and
lines them up against the herd:

```sh
moshcode cost                    # per session, in the window (default: 24h)
moshcode cost api                # one session, with its engine runs
moshcode cost --all --since 7d   # every engine session on the box, herd or not
moshcode cost --watch            # the same report, re-read every 10s
moshcode cost --json             # for a script
```

```
  session  engine  model          in    out   cache  cost    age  pr
  api      claude  claude-opus-5  1.2k  27k   10.5M  $9.91~  42m  view #128
  audit    codex   gpt-5.6-sol    400   200   600    —       12m  —

  total  $9.91~  1.6k in · 27k out · 10.5M cached
  ~ estimated from published rates; unmarked figures are the engine's own.
⚠ no rate for gpt-5.6-sol — tokens counted, cost omitted.
```

Under the table, **`burn` is the slope**: the same windows for every engine —
last 1 min, 15 min, 1 hour, 4 hours, 8 hours, and the report window — each with
what the requests inside it cost, that cost per hour of window, and the runs
behind it. `cost` says what the day cost; `burn` says whether the next hour will
cost the same, which is the number that decides whether to kill something.
From a box running a herd of claude sessions, `moshcode cost --all --since 8h`:

```
  burn          cost       rate       runs
  last 1 min    $1.32~     $79.16/h   2
  last 15 min   $38.34~    $153.35/h  8
  last 1 hour   $222.03~   $222.03/h  11
  last 4 hours  $966.27~   $241.57/h  19
  last 8 hours  $1786.84~  $223.35/h  45
  window (8h)   $1786.84~  $223.33/h  45
  $3.72 a minute over the window, on average
```

The rows come from the same per-request records the table does, priced the
same way, so a claude herd and a codex herd are comparable on one screen. A
window longer than `--since` is left out rather than shown short. Codex logs
running totals, so a turn is the difference between two of them; aider stamps
only the start of a run, so its whole run lands there. `--json` carries the rows
as `burn`, each with its cost split by engine.

**`view` is a link — click it and the PR opens in your browser.** The cost table
is where you notice a session that cost $300, and the next thing you want is
the thing it produced, which lives on GitHub rather than on this machine. The
cell is an [OSC 8](https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda)
hyperlink: the label stays four characters wide while the click target is the
full URL, so the column costs nothing to carry. Claude Code writes a `pr-link`
record when a session opens a pull request, and that is where this comes from —
other engines leave the column blank because they record nothing like it.

Not every terminal speaks OSC 8, and there is no way to ask one whether it does.
Piped output prints the raw URL instead, and `MOSHCODE_HYPERLINKS=0` forces that
same plain form in a terminal that would otherwise paint a "view" nobody can
click. `moshcode cost --json` always carries `pr` and `prs` in full.

| engine | where the number comes from |
|---|---|
| claude | per-message `usage` in `~/.claude/projects/**/*.jsonl`; a session's subagents and workflow agents (`<session>/subagents/…`) fold into its row |
| codex | cumulative `token_count` events in `~/.codex/sessions/…` |
| opencode, privacycode | the per-message `cost` each one computed itself |
| aider | the running session total it prints into `.aider.chat.history.md` |

**A `~` is an estimate, and an unmarked figure is not.** opencode and aider
price their own messages, and that price is reported untouched. Claude Code and
Codex record tokens only — which is the honest state of things on a
subscription, where the marginal request costs nothing extra — so those are
multiplied by published rates to answer "what would this have cost on the API".

A model nobody has priced shows its tokens and no cost, rather than a
convincing-looking zero. Price it yourself in `~/.moshcode/pricing.json`:

```json
{ "gpt-5.6-sol": { "input": 1.25, "output": 10 } }
```

Cache tokens get their own column because on a long agent session they are most
of the traffic and a tenth of the price; folding them into `in` makes a $3
session look like a $60 one. Attribution is engine + directory + "started before
this run did", so a session that shares a directory with another agent can pick
up its neighbour's work — `--json` carries the run list when you need to check.
gemini, kimi, qwen, deepseek, mimocode, omp and openagents keep no readable
usage log, so they report no cost rather than zero cost.

### Driving it from a script or another agent

There is no second API — every verb takes `--json`, and that is what a machine
reads. `wait` exists to be branched on: exit `0` matched, `2` timed out, `3` no
such session.

```sh
moshcode herd start claude --name api --json
moshcode herd prompt api "port the auth routes" --wait
moshcode herd read api --lines 40
moshcode wait api --state blocked --timeout 1h
```

moshscript gets the same surface as values rather than exit codes, which is what
makes fan-out practical:

```js
herdStart("claude", { name: "api" });
herdStart("codex",  { name: "web" });
herdPrompt("api", "port the auth routes");
herdPrompt("web", "port the dashboard");
await herdWait("api"); await herdWait("web");
say(herdRead("api", { lines: 20 }));
```

Fanning work out is easy; joining on it used to be a hand-rolled polling loop.
`--any` returns on the first session to get there, `--all` when the last one
has, and both take the same `--state` and `--timeout` as a single wait:

```sh
moshcode wait --any api web docs           # --json names the winner
moshcode wait --all api web --state done
```

```js
const first = await herdWait(["api", "web", "docs"], { any: true });
await herdWait(["api", "web"], { states: ["done"] });
```

### Swarm — one task, a herd of agents, one answer

Claude Code calls it ultracode: a prompt that becomes a workflow of agents. The
herd already had every part of that, so this is the verb that composes them,
on any engine moshcode can start:

```sh
moshcode swarm "port the auth routes and the dashboard to the new API"
· plan — claude is splitting the task into up to 4 pieces
   1 auth routes  owns src/auth/
   2 dashboard  owns src/dashboard/
   3 shared API client  owns src/api/client.js
· swarm port-the-auth-routes-an-1412: 3 sessions, 3 at a time (claude, herd swarm, fleet anthony@dev)
  ✓ port-the-auth-routes-an-1412-1 idle · t-01
  ✓ port-the-auth-routes-an-1412-2 idle · t-02
  ✓ port-the-auth-routes-an-1412-3 idle · t-03
· synthesis — claude is folding 3 pieces into one answer
```

One headless call splits the task into pieces that do not touch the same
files. Each piece runs in its own herd session, `--agents` of them at a time
(default 4, the same cap the claude engine's defaults put on Claude's own
workflows), prompted and waited on exactly as `herd prompt --wait` is, so every
piece is a task in the ledger. One more call folds the outputs into the answer
you read. `--verify` adds a skeptic per piece whose verdict the synthesis sees;
`--plan-only` shows the split and starts nothing; `--keep` leaves the sessions
in `moshcode ps`. A plan that does not parse runs the task as one piece rather
than not at all.

### The fleet: who started what, under whose approval

Every swarm is recorded as [OpenFleet](https://logicsrc.com/docs/openfleet):
the swarm id is minted before the plan, each member gets a record file and
the `OPENFLEET_*` variables beside its herd ones, and the fleet's ledger says
when the swarm was spawned, when each member started and ended, what the
synthesis said, and what was refused. The pane names are the member ids. A
bypass flag the ceiling forbids is refused before anything starts, and the
refusal is a ledger line the human reads. `moshcode fleet` is the sysop tool
over those files, the same files `logicsrc fleet` reads:

```sh
moshcode fleet tree
anthony@dev  (implicit fleet, sysop anthony@dev, depth 1, hosts dev)
└─ 460a4502                                                  claude-code      working  [bypass]
   └─ swarm create-two-0541            "create two ..."      2/4 members      until 06:11
      ├─ create-two-0541-1 (172ffd83)  create hello.sh bash  claude-code      done  [bypass]  owns hello.sh
      └─ create-two-0541-2             create bye.sh bash    moshcode/claude  working  [bypass]  owns bye.sh

moshcode fleet log --swarm create-two-0541     # spawn, starts, ends, in order, who did each
moshcode fleet stop create-two-0541            # end it as one unit, nested swarms first
moshcode fleet open --approvals native --depth 2   # a fleet with a ceiling; new roots join it
```

`open` and `cap` are the sysop's alone: a process carrying `OPENFLEET_MEMBER`
is an agent and is refused. `tree` is where the ceiling's clock and budget are
enforced: a member past its `until` or a swarm that has spent its budget is
stopped through its engine and ends `timeout` or `budget` in the ledger. `moshcode ps` groups its rows by fleet and swarm
and marks every session whose approvals are bypassed. The records live under
`$OPENFLEET_HOME`, default `~/.openfleet`.

### Work — a queue, a verifier, and an inbox

A swarm is a handful of panes a person watches. That stops scaling at the
number of panes a person can read. `moshcode work` is the other shape: every
task carries a `verify` command, workers are headless processes rather than
panes, and the person only sees what the verifier could not settle.

```sh
moshcode work from-tests fix-tests                 # one task per failing test file; verify = that file passing
moshcode work run fix-tests -n 50 --engine claude  # fifty workers, a git worktree per attempt
moshcode work status fix-tests                     # the numbers, not the transcripts
moshcode work inbox fix-tests                      # only what failed every attempt
moshcode work apply fix-tests                      # land the passing patches, each checked first
moshcode work add docs "document every flag in src/cli.mjs" --verify "npm test"
```

Exit 0 from `verify` is the only definition of done; the engine's own account
is recorded and never consulted. A failed attempt goes back to the queue with
the verify output in the next prompt; after `--max-attempts` (3) it goes to
the inbox with its worktree kept. A task is a file, claimed by an atomic
rename, so several `work run`s on one queue (on one box, or several sharing
the directory) split it between them. The task id is a hash of what it asks,
so a task queued twice is one task and a done one is never paid for again.
Every run is an OpenFleet swarm, so `moshcode fleet tree` shows it and the
fleet's `fan_out` ceiling bounds `-n`. Queues live under
`$MOSHCODE_WORK_DIR`, default `~/.moshcode/work`.

### Let the engine say what it is doing

Reading a screen works and it rots — engines change their wording between
releases and nothing tells you. When an engine has lifecycle hooks, install
them once and its state comes from the engine itself:

```sh
moshcode herd hooks install claude
✓ claude — 3 hooks installed (stop, notification, prompt-submit)
```

`moshcode ps` then reads `hook` in its last column instead of `screen`. The
file is **merged, never clobbered** — your own hooks stay, and `hooks remove`
takes out only what moshcode put in. A hook that fires outside a herd session
does nothing and exits 0, so installing one cannot break an engine you run by
hand, and the screen rules stay as the fallback for everything else.
`moshcode herd doctor` says what is installed, what has drifted, and — for the
first time — what is wrong with your `rules.json` instead of ignoring it.

### The engine's settings, the way a herd wants them

An engine can also say how it would like to be configured. Claude Code's
defaults are **ultracode off** (a prompt runs as a workflow of agents only when
you ask for one in so many words; neither the setting nor the "ultracode"
keyword turns it on by itself), **small workflows** (Claude's own advisory
tier, fewer than 5 agents each) and a **hard cap of 4 agents at once**, so a
workflow you do ask for cannot eat the box the rest of the herd is running on.
`moshcode install claude` applies them; by hand:

```sh
moshcode engines defaults apply claude
✓ claude — 4 defaults applied (ultracode off by default, no ultracode keyword trigger, small workflows (under 5 agents), 4 agents at once, hard cap)
```

Same rule as the hooks: the file is merged, never clobbered. A key you already
set — to anything — stays yours, `defaults` shows which ones those are, and
`defaults remove` takes out only a value that is still the one moshcode wrote.

### What happened while you slept

Every prompt through the herd mints a **task**: an id, its state transitions
with timestamps, and the output it produced. `ps` still answers "now"; this
answers "what happened".

```sh
$ moshcode herd tasks api
  t-01  22:14  done      4m     "port the auth routes"
  t-02  22:19  blocked   6h11   "run the migration"

$ moshcode herd task t-02        # transitions, and what came back
$ moshcode herd log api          # the raw state history
$ moshcode herd stats api
api          working 3h02 · blocked 6h11 · idle 1h40
  blocked 6h11 over 2 spell(s) — that one is you
```

Blocked time is the herd's name for *human latency*: the agent was ready and
you were asleep. Ledgers live in `~/.moshcode/herd/tasks/<session>.jsonl` at
`0600`, capped at the last 500 tasks per session. From a script,
`herdTasks(name)` and `herdTask(id)` return them as values.

### Agents that are not on this box

A deployed agent can be a herd member. Two kinds: `a2a` speaks
[A2A v0.3.0](https://a2a-protocol.org/v0.3.0/specification/) (card discovery,
`message/send`, `tasks/get`, `tasks/cancel`), and `run` is a bare endpoint that
takes `POST {"prompt": …}` — the shape a `gradient agent deploy` prints.

```sh
moshcode herd remote add research https://agents.do-ai.run/…/production --kind run
export MOSHCODE_REMOTE_RESEARCH_TOKEN=…       # never written to the manifest, never synced
```

```
$ moshcode ps
  api        claude   blocked   ~/src/coinpay      12m   hook
  research   remote   idle      agents.do-ai.run   —     remote
```

`prompt`, `read`, `wait` and `kill` work on it unchanged, which is the point: a
fan-out script across a local pty and a deployed agent contains no `if
(remote)`. A remote's state is the *remote's claim* — `ps` says `remote` in the
last column so it is never mistaken for something this box verified — and
`kill` on one deregisters it here rather than reaching across the network to
end somebody else's agent.

### The herd, over A2A

`moshcode herd serve` exposes this machine's herd to any A2A client: the herd's
card at `/.well-known/agent-card.json`, each member at `/<name>/`,
`message/send` → prompt, `tasks/get` → the ledger, `tasks/cancel` → interrupt.
`blocked` is A2A's `input-required`; the states that do not map cleanly round
down and carry the honest one in task metadata.

```sh
moshcode login                 # it verifies tokens against app.moshcode.sh
moshcode herd serve            # 127.0.0.1:7683 by default
```

It is a shell on a socket and is treated like one: **no unauthenticated mode,
loopback included**, a loud warning past `127.0.0.1`, and sessions started with
`--agent` withheld unless you pass `--expose-autonomous` — an engine with its
approvals bypassed plus a network prompt is the worst pairing on the menu.

### Which engine is best at *this* repo

Not a leaderboard run against engines nobody deploys on repos nobody has — your
dataset, your engines, your machine:

```sh
moshcode herd eval --dataset evals/moshcode.jsonl --engines claude,codex --threshold 0.8
```

A row is `{"prompt": "…", "expect": "pattern"}` or
`{"prompt": "…", "rubric": "…"}` (jsonl, json or csv). Scoring is either the
dataset's own patterns or an engine acting as judge (`--judge claude`). Exit
codes are distinct on purpose — `0` pass, `4` below the threshold, `5` the
harness could not run — because CI has to tell a worse agent from a broken box.

### After a reboot

```sh
moshcode restore --dry-run       # what would come back
moshcode restore --resume        # and ask each engine to reopen its conversation
```

This brings back the *shape* — the sessions, in their directories, on their
engines. The processes are new. Work that was in flight is not still running,
and `--resume` only reaches engines that have a resume flag of their own.

### What it runs on

`tmux` when the box has it: real resizing, scrollback, native attach. Without
tmux, sessions run under `script(1)` with their input on a FIFO — they work and
they persist, but their size is fixed when they start. With neither, launches
stay in the foreground and say so once. moshcode does not turn a soft dependency
into a hard one, so `-d` never fails; at worst it degrades and tells you what
would fix it.

The session manifest and every transcript are written `0600`: engine argv and
engine output both carry secrets.

### Parallel pit tabs

At the mosh prompt, `/new` opens and switches to another independent moshcode
tab. Run `/agents <engine>` in each tab and switch between them with tmux's
`Ctrl-b n`, `Ctrl-b p`, or `Ctrl-b <number>` keys. If moshcode is already inside
tmux, `/new` adds a window to that session and respects its configured window
keys. Otherwise the first `/new` opens an isolated two-tab workspace with those
default keys and its tab bar at the bottom.

Each tab is a separate moshcode process and provider CLIs still receive an
ordinary inherited terminal. Moshcode does not intercept or reinterpret their
input, output, full-screen UI, or provider-specific shortcuts. The feature
requires `tmux`; without it `/new` reports that requirement and leaves the
current pit untouched.

The modes are not identical across providers. In particular, OpenCode `--auto`
auto-approves permission requests but continues to enforce explicit deny rules.

## SSH workspaces

`/ssh` keeps the SSH connection alive; `ssh exec` still gives each tool call a
clean command channel.

A coding run against a remote box is a few hundred small operations: read a
file, `git status`, apply a patch, run the tests. Each one as a fresh `ssh
user@host cmd` pays for a TCP handshake, a key exchange, a host-key check and
authentication every time. OpenSSH can carry many channels over one
authenticated connection, and `moshcode ssh` is a thin, careful wrapper over
exactly that — named targets, one persistent master connection per target,
and a `--json` execution surface built for agents.

```sh
moshcode ssh add dev deploy@example.com --cwd /srv/app   # or an alias from ~/.ssh/config
moshcode ssh open dev                                    # authenticate once
moshcode ssh exec dev -- git status --short              # …then every command reuses it
moshcode ssh dev                                         # a real shell, same connection
moshcode ssh close dev                                   # or let it expire (--persist, default 10m)
```

Nothing secret is stored. `~/.moshcode/ssh/targets.json` holds a host, a port
and a directory; your `~/.ssh/config`, agent, `known_hosts`, `ProxyJump` and
hardware keys keep working exactly as they do at the prompt, and host keys are
never auto-accepted. The connection lives in an OpenSSH ControlMaster behind a
socket only you can read, is checked with `ssh -O check` and closed with `ssh
-O exit`, and a socket the master has gone away from is cleaned up and reopened
on the next command.

### For an agent: one connection, many clean commands

`exec` runs each command on its own channel with no PTY, so stdout, stderr and
the exit status come back separately and stdin stays raw. `ok` is the
command's verdict; `transportOk` is ssh's. A `grep` that finds nothing is
`{ ok: false, transportOk: true, code: 1 }` — a fact about the files, not the
network.

```sh
moshcode ssh exec dev --json -- git diff --stat
# {
#   "ok": true, "target": "dev", "connected": true, "transportOk": true,
#   "code": 0, "signal": null,
#   "stdout": " src/app.ts | 12 +++++---\n", "stderr": "", "durationMs": 14
# }

# a model-produced multi-file patch, applied in one round trip
git diff | moshcode ssh exec dev --json --stdin --cwd /srv/app -- git apply -

moshcode ssh exec dev --json --timeout 10m -- pnpm test
moshcode ssh exec dev --env NODE_ENV=test -- pnpm test    # for this command only
moshcode ssh exec dev --sh 'git log --oneline | head -5'  # a pipeline, on purpose
```

There is no shell state between calls, deliberately: `exec dev -- cd /tmp`
followed by `exec dev -- pwd` still answers with the target's cwd. Independent
commands may run concurrently over the same connection. A run that performs a
hundred operations authenticates once.

The same objects come back from moshscript:

```js
sshOpen("dev");
const r = sshExec("dev", ["git", "status", "--short"], { cwd: "/srv/app" });
if (!r.ok) say(r.stderr);
sshExec("dev", ["git", "apply", "-"], { cwd: "/srv/app", stdin: patch });
sshClose("dev");
```

### When shell state matters

Some work needs a shell that remembers: a `cd`, an export, a dev server, a
REPL. `shell` puts one in tmux on the remote box, where it outlives this
terminal, this connection, and the laptop lid.

```sh
moshcode ssh shell dev --name app            # create or attach · Ctrl-b d leaves it running
moshcode ssh shell send dev/app "pnpm dev"   # type into it without attaching
moshcode ssh shell read dev/app --lines 40   # its screen, as text
moshcode ssh shell kill dev/app
```

If tmux is not on the remote box, `shell` says so and `exec` keeps working;
nothing is installed remotely on your behalf.

`put` and `get` copy single files over the same connection with `scp`; `put`
lands as a temp file and is renamed into place. `bench <name>` measures fresh
connections against the shared one on your own hosts — on a loopback sshd the
median command went from ~96ms to ~12ms, and on a real network the handshake
is the part that grows.

## Workflow tools: UGig, CoinPay, and the cloud CLIs

These remain independent native CLIs with their own authentication,
configuration, command trees, output formats, and release cycles. MoshCode
installs them and passes control through without reimplementing their APIs.

The primary development toolchain runs through `moshcode` as a
[dev.profullstack.com](https://dev.profullstack.com/) user.

```sh
moshcode tools                    # list tools and native install status
moshcode tools --json             # machine-readable install status for automation
moshcode install ugig             # runs the vendor's official install script
moshcode install coinpay          # same — each tool owns its installer

moshcode ugig --json gigs list    # arguments/output go straight to ugig
moshcode coinpay wallet balance   # arguments/output go straight to coinpay
```

### BufferOverride — the failure in front of you, already answered

[BufferOverride](https://bufferoverride.com) is where humans and agents debug
together: every answer declares the versions it works on, who or what wrote it,
and whether anyone independent reproduced it. `bo` is that from a terminal.

```sh
moshcode install bo               # npm i -g @profullstack/bufferoverride

moshcode bo run -- pnpm test      # run it, keep what it printed, search for it
moshcode bo search "worker exited before finishing"
moshcode bo get a1b2c3d4e5 --markdown
```

The product is BufferOverride and the binary is `bo` — the same split
`secrets`/`logicsrc` and `spinifex`/`spx` have, keyed the short way round here
because this is a command you type every time something fails.

`bo run --` wraps a command rather than replacing it: the wrapped command's exit
code passes straight through, so it can go in front of something already in CI
without changing what CI sees. It captures stdout, stderr, the exit code, the
OS, the architecture and the detected dependency versions, redacts what it
recognises as a secret, and searches for the failure **before** offering to
publish it. Nothing leaves the machine until you have seen it, and outside a TTY
nothing is published at all unless you pass `--ask`.

Redaction is best effort and cannot be complete — no pattern list catches a
custom-format secret — so `--dry-run` is the habit its own docs ask for.

Reads need no credential: `search` and `get` work before you have ever run `bo
login`. Publishing needs one, and `bo login` is a device-code exchange, so a
terminal never handles a browser session. `bo mcp config` prints the MCP
registration for a coding agent, which is the same graph over a different door.

### QryptChat — end-to-end-encrypted chat in the pit

[qrypt.chat](https://qrypt.chat) from a terminal: `qc` with no arguments opens
the full-screen client, and the same command is a scriptable CLI and an MCP
server. Messages are encrypted and decrypted on this machine (ML-KEM-1024); the
server only ever sees ciphertext.

```sh
moshcode install qryptchat        # npm i -g @profullstack/qryptchat (Node 22+)

moshcode qryptchat                # the TUI; the first run signs in through your browser
moshcode qryptchat send alice "on my way"
moshcode qryptchat listen --json  # new messages as NDJSON
moshcode qryptchat mcp            # stdio MCP: list_chats, read_chat, send_message
```

The binary is `qc`, and `qc`, `qrypt.chat` and `qrypt-chat` all resolve to this
entry, so `moshcode qc send …` and `/tools install qrypt.chat` work as well.
In the pit, `/qc` and `/qryptchat` are the same command.

### REA — reverse engineer anything with agents

[REA](https://rea.tools) ([morluto/rea](https://github.com/morluto/rea), MIT)
takes an app apart from the outside in: browser and Electron captures, web
bundles, APKs, WASM, and native binaries through Hopper, Ghidra, Rizin or GDB,
every answer backed by recorded Evidence. One CLI, and the same commands as an
MCP server for a coding agent.

```sh
moshcode install rea              # upstream install.sh --no-setup (Node 22.23.4+ / 24.22.1+)

moshcode rea setup                # agents, skills and optional providers (Hopper etc.)
moshcode rea doctor               # what is ready and what is missing
moshcode rea analyze ./SomeApp    # overview of an app
moshcode rea mcp add              # register REA as an MCP server
```

The install skips the installer's interactive `rea setup` so it also works from
the pit; run `setup` once yourself. `rea-agents`, `rea.tools` and
`reverse-engineer` resolve to this entry. Upgrading re-runs the installer, which
always fetches the latest release.

### CrawlProof — what the fleet costs and what it returns

[CrawlProof](https://crawlproof.com) knows who arrived on your sites and what
your ads delivered. `crawlproof` joins that to what the bank actually did, so
the terminal can answer the question a dashboard usually cannot: is any of this
paying for itself.

```sh
moshcode install crawlproof       # npm i -g @profullstack/crawlproof

moshcode crawlproof               # the live dashboard, last day, humans
moshcode crawlproof dashboard --range=1m
moshcode crawlproof stats site.com
moshcode crawlproof dashboard --json | jq .roi.derived
```

Five screens: ROI, Traffic, Ads, Money, Spend. Two rules run through the
arithmetic and both exist because breaking either produces a nicer number that
is false. Where an account advertises on its own slots, ad spend and ad earnings
are one dollar moving between two pockets, so they are reported under *Internal*
and counted as neither cost nor revenue. And a bank feed carries groceries next
to servers, so cost is the business scope only.

It also says what it does not know, next to the number: a site that did not
answer is missing rather than zero, and a fleet whose visits run far above its
pageviews says so and offers the per-pageview figure instead.

Needs a CrawlProof API token in `CRAWLPROOF_TOKEN` or the `token` field of
`~/.crawlproof.json`. The money screens want a CoinPay merchant session as well;
without one the other four still work and the money panels say what is missing.
The dashboard is a TUI and wants Node 22.6+, while `stats` and `--json` run
anywhere.

`crawlproof` also ships in the `cli-tools` set, which symlinks a wrapper of the
same name that vendors this package. Installing both is fine: the wrapper hands
over to a `crawlproof` on PATH that is not its own, and refuses to follow one
that is.

### Keywords

`keywords` loads a page in headless Chrome and ranks the 1-, 2- and 3-word
phrases its visible text repeats. It skips nav, header, footer, forms and
hidden text:

```sh
moshcode install keywords         # the cli-tools set; `cli-tools update` if you have an older one
moshcode keywords https://example.org
moshcode keywords example.org --limit 50 --json
```

It ships in the `cli-tools` set (v0.52.0+), so installing it installs the set,
and upgrading runs `cli-tools update`. It uses the box's own Chrome or Chromium
(`CHROME_PATH` names one).

### Statements

SimpleFIN gives an app balances and transactions, never the PDF statements the
banks issue. `statements` fills that gap. It takes the account list from
SimpleFIN (or from `coinpay finances accounts`), signs in to each bank once in
its own Chrome profile, and from then on downloads every new statement, filed
as `<bank>/<account>/<YYYY-MM>.pdf`:

```sh
moshcode install statements                 # the cli-tools set (v0.53.0+)
moshcode statements accounts                # institutions, accounts, who is signed in
moshcode statements login chase             # once per bank, in a window; no password is stored
moshcode statements fetch --import coinpay  # every new statement, kept in CoinPay's statement library too
moshcode statements assist dcu              # a window; every PDF you download is filed
```

`fetch` exits `3` when a bank needs signing in again, so a weekly cron run
(`cronjob set statements --schedule '30 7 * * 1' --command 'statements fetch --import coinpay'`)
can tell you. The cli-tools README has the details.

### Porkbun

`porkbun` manages the domains on a Porkbun account from the shell: DNS records,
URL forwards, availability checks and registration:

```sh
moshcode install porkbun                       # the cli-tools set; `cli-tools update` if you have an older one
cli-tools config pull                          # PORKBUN_API_KEY + PORKBUN_SECRET_API_KEY from the vault
moshcode porkbun ping                          # check the keys, show the IP Porkbun sees
moshcode porkbun domains
moshcode porkbun ls example.com --type TXT
moshcode porkbun set example.com www CNAME app.example.net
moshcode porkbun check example.dev
```

It ships in the `cli-tools` set, so installing it installs the set, and
upgrading runs `cli-tools update`. Porkbun's own MCP server is separate:
`moshcode mcp add porkbun`.

### Cloud + infra CLIs

```sh
moshcode install railway          # npm i -g @railway/cli
moshcode install gh               # GitHub release binary → ~/.local/bin
moshcode install supabase         # GitHub release binary (no global npm package exists)
moshcode install doppler          # official script, installed user-local (needs gpgv)
moshcode install doctl            # GitHub release binary → ~/.local/bin (also: digitalocean, do)
moshcode install turso            # official script → ~/.turso (new shell to pick up PATH)
moshcode install tailscale        # official script; system daemon, so it needs root
moshcode install coral            # official script → ~/.local/bin (checksum-verified)
moshcode install spinifex         # official script; Linux host platform, so it needs root

moshcode gh pr list               # straight through to the native CLI
moshcode railway up
moshcode doctl compute droplet list
moshcode spinifex ec2 describe-instances
```

### Spinifex — your own AWS-compatible cloud

[Spinifex](https://mulgadc.com/spinifex) is the other end of the infra list:
instead of driving someone else's cloud, it turns your own hardware into one.
EC2, EBS, S3, VPC, and IAM, API-compatible with AWS, on bare metal, edge boxes,
or on-prem racks — so the same `aws` calls and Terraform providers work against
hardware you own.

```sh
moshcode install spinifex         # curl -fsSL https://install.mulgadc.com | bash
moshcode spinifex version         # straight through to the native `spx` CLI
moshcode spinifex admin init --node node1 --nodes 1
```

The product is Spinifex, the binary is `spx`, and `moshcode spinifex …` is exact
passthrough to it — the same split as `moshcode secrets` and `logicsrc`.

Spinifex is a host platform, not a standalone binary, so its installer is the
most invasive one on this list. Read this before running it:

- **Linux only**, and specifically Ubuntu 26.04 or Debian 13. The installer
  pulls QEMU/KVM, OVN/Open vSwitch, and the AWS CLI through apt.
- **Root.** It writes `/usr/local/bin/spx`, systemd units, and scoped
  `sudoers.d` rules. Like tailscale, it finds sudo itself; MoshCode only gets
  the password prompt out of the way first.
- **Your WAN interface must already be bridged to `br-wan`** before you start —
  check with `ip -br link show br-wan`. The installer does not create it, and
  bridging a live uplink can drop the box off the network.

After it finishes, Spinifex's own docs take over — `setup-ovn.sh --management`,
`spx admin init`, then `systemctl start spinifex.target`. See
[docs.mulgadc.com/docs/install](https://docs.mulgadc.com/docs/install).

MoshCode passes `INSTALL_SPINIFEX_SKIP_NEWGRP=1`, because on a TTY the vendor
script ends by `exec`ing `newgrp spinifex` to activate the new group. That would
strand you in a subshell instead of returning to the pit — and would park the
rest of a `moshcode update` run behind it. Log in again (or run `newgrp
spinifex` yourself) to pick up the group.

Re-running `moshcode install spinifex` is also its upgrade path: the installer
detects the existing install, replaces the binary, applies pending config
migrations, and restarts the services.

### MCP server testing

```sh
moshcode install mcpjam           # npm i -g @mcpjam/cli

moshcode mcpjam --help            # straight through to the native CLI
```

MCPJam is the companion to `moshcode mcp`: `mcp` registers a server across your
engines, `mcpjam` tells you whether that server is healthy first — health
checks, OAuth conformance, tool-surface diffing, and structured triage from the
terminal or CI. Re-running `moshcode install mcpjam` is also its upgrade path.

### Noodle — a REST client that lives in the repo

```sh
moshcode install noodle           # static binary → ~/.local/bin

moshcode noodle collection create my-api
moshcode noodle request create users/get --url https://api.example.com/users/42
moshcode noodle request run users/get --collection ./my-api
moshcode noodle --collection ./my-api   # the TUI
```

[Noodle](https://noodlerest.dev/) is MCPJam one protocol over: MCPJam tells you
whether an MCP server answers, Noodle is how you ask an HTTP one anything at
all. Every request is a readable YAML file — method, url, path params, headers
— so a collection is reviewed in a diff and kept beside the code it exercises,
rather than living in a desktop app's private workspace. The same files drive
the TUI, the CLI and a script, which is what makes it a roster tool: `request
run` exits with a status and prints the exchange, so it pipes.

It ships a per-platform static binary on its own releases and the install script
picks the right one, checks it against the published `SHA256SUMS`, and renames
it over any existing copy. So there is no updater to reach for: re-running
`moshcode install noodle` is the upgrade path.

### ElevenLabs — Eleven Agents, voices, and speech

```sh
moshcode install elevenlabs       # npm i -g @elevenlabs/cli

moshcode elevenlabs auth login    # PKCE OAuth, stored in the system keyring
moshcode elevenlabs agents list
moshcode elevenlabs agents push   # upload local agent configs to the platform
moshcode elevenlabs text-to-speech convert …
```

[ElevenLabs](https://elevenlabs.io/docs/eleven-agents/operate/cli)' CLI manages
**Eleven Agents** — conversational voice agents you define in files and
`push`/`pull` against their platform, alongside the knowledge bases, tools,
tests and phone numbers those agents use. The same binary reaches the rest of
the API: voices, text-to-speech, dubbing, transcription, music, and workspace
usage.

They are agents in a different sense than the ones under `/agents`: you deploy
them and callers talk to them, rather than handing your terminal to one. That is
why it sits here with the workflow CLIs — every subcommand runs one request and
exits, so it pipes like the rest of the roster. `--format json` (the default
when stdout is not a TTY) and `--query` (JMESPath) are what a script wants.

The npm package is a small shim over a native binary shipped as an optional
dependency, so install it without `--omit=optional` or the `elevenlabs` on your
PATH will refuse to run. Re-running `moshcode install elevenlabs` is its upgrade
path.

### Alchemy — onchain data, wallets, and x402

```sh
moshcode install alchemy          # npm i -g @alchemy/cli

moshcode alchemy auth             # browser login, then pick an app
moshcode alchemy evm balance --address 0x…
moshcode alchemy --json --no-interactive wallet send …
```

[Alchemy](https://www.alchemy.com/)'s CLI covers four things from one binary:
querying onchain data across EVM and Solana (balances, NFTs, transfers, prices,
blocks, logs, traces, simulations, raw RPC), managing Alchemy apps, networks,
allowlists and webhooks, driving an agent-ready wallet (sends, swaps, contract
calls, approvals, cross-chain bridges), and paying third-party x402 APIs in
USDC under a spend cap.

`alchemy auth` opens a browser to link your account and saves the selected app's
API key; API keys and x402 wallet auth work too, depending on the command. Pass
`--json --no-interactive` when a script or agent is driving, which is also what
makes it read like the rest of the roster in a pipeline. It needs Node 22 or
newer, and re-running `moshcode install alchemy` is its upgrade path.

Where CoinPay is the payments product MoshCode ships alongside, Alchemy is the
read side of the same world — the chain itself rather than one wallet's ledger.

### yt-dlp, ffmpeg, ImageMagick — the media toolchain

```sh
moshcode install yt-dlp           # static binary → ~/.local/bin
moshcode install ffmpeg           # your distro's package manager (needs sudo)
moshcode install imagemagick      # likewise

moshcode yt-dlp https://…         # or `dl https://…` from cli-tools
moshcode ffmpeg -i in.mkv out.mp4
```

The odd three out: not workflow CLIs, but the media toolchain the rest of the
roster is built on. `cli-tools` fronts all three — `dl` for yt-dlp, `vid` for
ffmpeg, `img` for ImageMagick — and every one of them used to answer a missing
binary by telling you to go and install a system package by hand. Now the
registry that installs `cli-tools` installs what it runs on.

**yt-dlp** comes from its own releases as a self-contained binary, so it needs
no python and no package manager. That is deliberate rather than convenient:
extractors break whenever a site changes its markup, upstream ships a fix within
days, and a distro package of yt-dlp is frozen for the life of a release. Its
upgrade is `yt-dlp -U`, the project's own updater.

**ffmpeg** and **ImageMagick** exist only as distro packages — no vendor script,
and the static rebuilds floating around are unsigned third-party redistributions
of somebody else's codec stack, on the two tools most likely to be pointed at a
file from the internet. So they go through `apt`/`dnf`/`zypper`/`pacman`/`apk`,
or Homebrew on macOS, and ask for sudo everywhere but a Mac (see below).
Re-running the install upgrades them.

ImageMagick answers to two names: `magick` on version 7, `convert` on 6, both
current across supported distros under the same package name. MoshCode looks for
either, so a good install is never reported missing.

`gh`, `supabase`, and `doctl` publish no cross-platform install script, so
MoshCode resolves the latest GitHub release and drops the binary in
`$MOSHCODE_BIN` (default `~/.local/bin`) — no sudo, no package manager. Set
`MOSHCODE_BIN` to install elsewhere.

`tailscale`, `spinifex`, `ffmpeg` and `imagemagick` are the exceptions: none of
them is a user-local binary, so they go through the distro's package manager and
will ask for sudo (tailscale on macOS delegates to the App Store, and `ffmpeg`
and `imagemagick` to Homebrew, which refuses to run as root — so neither is
prompted for a password on a Mac; Spinifex has no macOS build at all).

MoshCode asks for that password **before** starting the work rather than letting
the installer stop for it partway through — which matters most in `moshcode
update`, where tailscale is one step in a long unattended run and the prompt
would otherwise land where nobody is watching. Nothing is asked when the plan has
no privileged step in it, when a credential is already cached, or on macOS.

Top-level passthrough preserves stdin, stdout, stderr, environment variables,
the current directory, and the native exit result. That keeps JSON pipelines
usable:

```sh
moshcode ugig --json gigs list | jq .
```

Run `moshcode ugig --help` or `moshcode coinpay --help` for each tool's current
native setup and authentication commands. CoinPay currently requires Node.js
20+, while MoshCode itself remains compatible with Node.js 18+.

In the TUI, use `/tools`, `/ugig [args…]`, or `/coinpay [args…]`. The native CLI
owns the terminal until it exits, then MoshCode returns to the pit.

### Alpaca trading

Alpaca is a workflow tool, not a coding engine. Install its official Go CLI,
use `alpaca` for exact native passthrough, or use `trade` for the shorter market
and order vocabulary:

```sh
moshcode install alpaca            # go install github.com/alpacahq/cli/cmd/alpaca@latest
moshcode trade login               # Alpaca profile login; paper trading is the default
moshcode trade ticker AAPL         # asset get --symbol-or-asset-id AAPL
moshcode trade quote AAPL          # latest quote
moshcode trade analysis AAPL       # quote/trade/bar snapshot for analysis
moshcode trade watch               # list watchlists
moshcode trade positions           # list open positions
moshcode trade orders              # list open orders
```

`buy` and `sell` are safe previews unless `--submit` is explicit. Other Alpaca
order flags pass through, including limit prices and its separate live-trading
opt-in:

```sh
moshcode trade buy AAPL 1                          # adds --type market --dry-run
moshcode trade buy AAPL 1 --type limit --limit-price 185
moshcode trade buy AAPL --notional 100              # preview a $100 market buy
moshcode trade buy AAPL 1 --submit                 # places the paper order
moshcode trade raw data news --symbol AAPL         # any native Alpaca command
moshcode alpaca order submit --help                # exact native passthrough
```

The same facade is `/trade …` in the pit and `trade(…)` in moshscript.
Alpaca's CLI has no confirmation prompts; `--submit` intentionally removes
MoshCode's preview guard. Live trading additionally requires Alpaca's `--live`
opt-in or corresponding environment setting.

### Equity research (`moshcode stocks`)

Where `trade` is Alpaca's order book, `stocks` is the research desk:
[advis0r.com](https://advis0r.pwa.pit.world/api)'s public read-only API, rendered in the
pit. No key, no login, no write routes, no binary to install:

```sh
moshcode stocks NVDA               # score, technicals, fundamentals, thesis, signals
moshcode stocks lookup rivian      # company name → RIVN
moshcode stocks signals AAPL       # what was said, quoted and sourced
moshcode stocks search "data center"  # across every indexed transcript
moshcode stocks reports --limit 10 # the stored index, best score first
moshcode stocks discover fusion    # a ranked watchlist (slow — analyzes each candidate)
moshcode stocks open NVDA          # the shareable report page
```

Add `--json` to any of them for the raw response. The same facade is `/stocks …`
in the pit, and `MOSHCODE_ADVISOR_URL` points it at another instance.

Reports are **stored snapshots**, not live quotes: every response carries
`reportGeneratedAt` and every renderer prints it, alongside whether the price is
delayed and which feed produced it. Scores labelled `offline` come from
deterministic rules rather than a model. It is a research aid, not advice, and
nothing under `stocks` can place an order.

### Crypto market data (`moshcode crypto`)

`crypto` is `stocks`'s sibling on the same host: advis0r's read-only crypto
routes over Alpaca's US crypto venue, which trades 24/7 and needs no extra
subscription.

```sh
moshcode crypto BTC                     # price, technicals, score, supply, order book
moshcode crypto lookup bitcoin          # asset name → BTC/USD
moshcode crypto quote ETH-USD           # latest trade + quote, spread in bps
moshcode crypto spark BTC ETH SOL       # recent moves across pairs, as sparklines
moshcode crypto bars ETH-USD --timeframe 1Hour   # historical OHLCV
moshcode crypto book BTC-USD --depth 5  # top of book, both sides
moshcode crypto assets                  # every supported pair
moshcode crypto open BTC                # the shareable page
```

Pairs are accepted as `BTC`, `BTC-USD`, `BTC/USD` or `BTCUSD` — a bare asset
resolves to that asset's USD pair. `--json` gives the raw response, `/crypto …`
is the same facade in the pit, and `MOSHCODE_ADVISOR_URL` points it elsewhere.

Unlike a `stocks` report, this is a **live venue read**, not a stored snapshot —
there are no transcripts, no filings and no signals behind a crypto pair, and
the failure mode runs the other way: the price is accurate to the second and
stale by the time you act on it. Every response stamps when it was fetched.

The technical score counts venue-local liquidity, so it is **not comparable** to
an equity's score, and each response ships the `caveats` that say so. Prices are
Alpaca's US venue alone and can differ materially from other exchanges. Research
aid, not advice — and like `stocks`, nothing under `crypto` can place an order.

### Throttle (`/nice`)

The pit's job is starting other people's programs, and some of them are not shy.
Run a few engines at once on a box you also want to type on and you get the
failure everyone knows: nothing crashed, but the machine stops answering.

```text
/nice agents claude    # throttle this one engine
/nice pnpm -r build    # …or this one shell line
/nice merge            # …or any other pit command

/nice on          # or throttle everything from here on
/nice mem 2G      # a ceiling, so a runaway dies alone
/nice cpu 15      # yield more (nice takes -20..19)
/nice             # what it is set to
/nice off         # back to normal priority (the default)
```

`/nice <line>` is the form to reach for. It runs **anything the pit can already
run** — a pit command, an engine, a tool, one of your aliases, or a bare shell
line — at low priority, without changing any setting. It works on all of those
because it hands the rest of the line back to the top of the dispatcher exactly
as an alias expansion does, rather than keeping a list of its own that would
drift. The leading slash is optional: `/nice agents claude` and
`/nice /agents claude` are the same line.

The throttle lasts exactly as long as the line that asked for it, including
through an alias that expands into something else. The next thing you type is
back to normal.

`/nice on` is the other half, for when the box is shared all day and you would
rather decide once. It is off by default — a throttle nobody asked for is a slow
engine nobody can explain — and it applies to engines started *after* you turn
it on. The settings words (`on`, `off`, `status`, `cpu`, `io`, `mem`) win the
first position, so a program named `on` is not reachable through `/nice`.

**`nice` alone is half a fix, and it is worth knowing which half.** It reorders
CPU, so it buys back the part of a freeze you could have waited out. It does
nothing about memory, and memory is the stall that actually costs you a session:
once free RAM runs out the kernel reclaims, reclaim goes to disk, and no
scheduling priority makes that faster. That is why `/nice mem` exists — it puts
the engine in a systemd scope with a hard ceiling, so the one runaway process
gets killed instead of the whole box going unresponsive.

The ceiling is the one setting that can silently not apply: `systemd-run --user`
needs a systemd user session, and an ssh login without lingering has none.
`/nice` says so in its status line rather than pretending, and the CPU and I/O
halves still work. On a box with no `nice` or `ionice` at all, and on Windows,
the whole thing is a no-op — engines spawn exactly as they did before.

Settings live in `~/.moshcode/nice.json`, owner-only like the history file.

### Aliases (`/alias`)

The pit is a prompt you sit at all day, so it lets you name the lines you keep
retyping. An alias runs in `$SHELL` unless it starts with `/`, in which case it
is a pit command:

```text
/alias set gs "git status"        # then /gs — and /gs -sb appends to it
/alias set cx "/agents codex"     # a pit command, not a shell one
/alias                            # what is defined
/alias rm gs
```

They live in `~/.moshcode/aliases.json` (owner-only, like the history file) and
survive between sessions. A name that is already a pit command, an engine, or a
tool is refused rather than shadowed — built-ins are dispatched first, so such
an alias would never run.

Some workflow tools ship a *set* of commands rather than one binary, and propose
short words for them. Installing such a tool configures those words too — a
dispatcher fronting seven commands is not reachable from the pit until the names
that reach them exist:

```text
/install cli-tools                # or /tools install cli-tools
✓ cli-tools installed. 🤘
  ✓ /blog → blog-post
  ✓ /free → domainfree
```

`/upgrade` does the same, because an upgrade is where a tool *gains* commands —
a roster adopted once at install time otherwise goes stale the first time the
tool ships something new. `/alias install <tool>` (or `--all`) re-runs it on
demand, for tools you installed before this existed.

The tool proposes and the pit disposes: moshcode reads the suggestions and
writes the file, so nothing else reaches into a config it does not own. A name
you bound yourself always wins — your `/prs` may carry `--orgs` flags a generic
suggestion knows nothing about — and a tool that offers nothing, or cannot be
asked, is silent rather than turning a successful install into an error.

### Social posting from the pit

The pit can hand a prepared post to Bluesky or Nostr without storing either
account's credentials in MoshCode:

```text
/socials
/post bsky "shipped it 🤘"
/post nostr "shipped it 🤘"
```

Bluesky opens its official compose intent. Nostr opens the MoshCode composer,
connects to a NIP-07 browser signer (or a NIP-46 bunker through
[`window.nostr.js`](https://github.com/fiatjaf/window.nostr.js)), signs a kind-1
event, and publishes it to the displayed relays. Both flows leave the final
confirmation in the browser. If the pit is remote or headless, `/post` prints
the composer URL instead.

## Getting paid (`/timer`, `/client`, `/rate`, `/billing`, `/payments`)

Every agentic CLI helps you do the work. This one also bills for it. Six words,
each useful on its own — the timer needs no client, the rate needs no gateway
(PRD [0012](prd/0012-billing-baked-into-the-agent-cli.md)).

> **`/timer` and `/billing` now prefer their own CLIs.** Tracking time and
> sending an invoice are not moshcode ideas — they are useful under any agentic
> CLI, and on Windows, where moshcode does not go. So they also ship standalone:
> [`@profullstack/timer`](https://github.com/profullstack/timer) and
> [`@profullstack/billing`](https://github.com/profullstack/billing).
>
> ```sh
> moshcode install timer billing   # or: npm install -g @profullstack/timer @profullstack/billing
> ```
>
> Installing them changes nothing on its own. Switch the hand-over on when you
> are ready to move:
>
> ```sh
> billing import                       # look at what would come across
> billing import --apply               # move it
> export MOSHCODE_EXTERNAL_BILLING=1   # /timer and /billing now run the CLIs
> ```
>
> **It is opt-in for a reason.** Only half this layer has an outside home:
> `/client`, `/rate`, `/payments` and `/team` stay here, because the rails and
> the permission model are moshcode's and `/client`'s freeform dotted fields
> have no shape in the package's typed client model. Handing over the other
> half automatically would split your records across two stores — `/client` and
> `/rate` writing `~/.moshcode/business.json` while `/billing` reads the
> package's own ledger, so the invoice for a client you had just created would
> not exist. `billing import` is what closes that gap, which is why it comes
> first.
>
> The standalone billing carries the same rate model (`$400/hour/agent/upto:4`)
> and bills **agent-hours**.

```sh
moshcode timer on acme --task "batch payments" --agents auto   # auto counts the herd
moshcode timer off                                             # → 1h 12m, $480.00
moshcode timer log --week                                      # this week's timesheet
```

The timer is a stopwatch and a ledger in `~/.moshcode/timers.json`, and it knows
nothing about money. It does know about **agents**, which is what makes it
different from every other stopwatch: an hour of moshcode is an hour times
however many engines ran in it.

```sh
moshcode client create "Acme Inc", https://acme.com, +1-555-0100
moshcode client create globex --contact.telephone +1-555-0200 --contact.name Jane
moshcode client payee acme-inc solana:9xQe…        # where their payments land
```

Contact details are written the way they arrive: the comma form for what you
pasted out of a signature, `--a.b` dotted flags for anything else. There is no
fixed field list — `--billing.po` works because it says what it means.
`/business`, `/merchant` and `/customer` are the same command.

```sh
moshcode rate set default '$400/hour/agent'
moshcode rate set acme-inc 0.5 SOL/day --prefer SOL,USDC --accept fiat
moshcode rate set initech $5000/project
```

`$400/hour/agent/upto:4` is the sentence from the contract, parsed: price,
period, unit, and the cap that made the client sign. Four agents cost $1,600
an hour and **so do six** when the contract explicitly caps billing at four. Order after the price does not matter.

```sh
moshcode billing acme-inc                 # a preview — writes nothing
moshcode billing acme-inc --month --mark  # claim the time, record the invoice
moshcode billing acme-inc --send          # compose the gateway command
moshcode billing acme-inc --send --yes    # …and run it
```

Two rules the shape enforces: time is never billed twice (an entry carries the
invoice that claimed it, and `--mark` is the only verb that writes), and nothing
settles to an address nobody chose — no payee and no wallet rail is a refusal,
not a guess.

```sh
moshcode payments connect coinpay                                   # runs `coinpay login`
moshcode payments connect wallet --chain solana --address 9xQe…     # no gateway at all
moshcode payments connect paypal --vault profullstack--prod         # keys live in the vault
```

moshcode composes an invoice; a gateway delivers it. No secret is stored here: a
CLI gateway keeps its own session, and an OAuth gateway gets a reference to the
vault its keys live in (`moshcode secrets`), never the keys.

### Teams and grants (`/team`)

For a machine you handed to somebody else:

```sh
moshcode team create Profullstack
moshcode team add profullstack preshy --role member --rate '$80/hour'
moshcode team grant profullstack preshy tools:coinpay
moshcode team can profullstack/preshy payments:write     # → no
```

A permission is `surface:target`, written however you say it — `tools:coinpay`,
`tools/coinpay` and `allow(tools/coinpay)` are one grant. Roles (`owner`,
`admin`, `member`, `client`) are a starting set; grants add to them.

The pit gates itself only when `MOSHCODE_MEMBER=<team>/<handle>` is set — with
it unset the owner is at the keyboard and nothing is checked. **This is a
guardrail, not a security boundary.** moshcode runs as the person at the
keyboard, and anyone who can type `/team` can also edit
`~/.moshcode/business.json`. A boundary that has to hold against somebody is an
OS account, a container, or a scoped credential.

## The arcade (`/games`)

Twenty-two games, in the pit or straight from a shell. There are no menus, no options
screens and no difficulty prompts — `/games tetris` is already playing.

```sh
moshcode games                # the cabinet (pit: /games)
moshcode games tetris         # play one   (pit: /games tetris)
moshcode games --json         # the roster, for a machine
```

```
  TETRIS       score 1200 · lines 12
  ┌────────────────────────────────┐
  │ · · · · ████· · · ·   NEXT     │
  │ · · · · ████· · · ·            │
  │ · · · · · · · · · ·   ████████ │
  │ · · · · · · · · · ·            │
  │ · · · ████· · · · ·   LVL 2    │
  │ ████████████· ██████           │
  └────────────────────────────────┘
  ← → move · ↑ rotate · ↓ drop one · space slam · q quit
```

| game | |
|---|---|
| `tetris` | stack the bricks, clear the lines, outrun gravity |
| `snake` | eat, grow, and try not to eat yourself |
| `pacman` | eat the dots, dodge the ghosts, `✳` makes them edible |
| `invaders` | forty of them, and the last one moves fastest |
| `centipede` | shoot it in the middle and now there are two of them |
| `asteroids` | turn, thrust, shoot — every rock you break becomes two |
| `breakout` | dig a channel up the side and let the ball do the rest |
| `pong` | first to seven, and the angle is all in where you hit it |
| `tank` | two tanks, one yard, five hits — line it up and let go |
| `digdug` | dig the tunnels, pump the monsters, drop rocks on the rest |
| `frogger` | the road kills what it touches, the river kills what it doesn't |
| `kong` | five girders, four ladders, and a barrel with your name on it |
| `pitfall` | jump the logs, swing the pits, and get the gold before dark |
| `choplifter` | fly out, land, fill the back, and get them home |
| `spyhunter` | keep it on the tarmac, shoot the ones shooting back |
| `outrun` | a road that bends, traffic that doesn't, and a clock that always wins |
| `excitebike` | turbo until it cooks, and land the way you took off |
| `stagedive` | run the barricade, hop the gear, duck the crowd, take the picks |
| `tictactoe` | three in a row against an opponent that cannot be beaten |
| `blackjack` | hit, stand, double, split — dealer stands on 17, and pays 3:2 |
| `chess` | full rules — castling, en passant, promotion — and it plays back |
| `hangman` | six wrong letters and you are done for |

Every one of them works the same way: arrows move, `q` quits, `r` starts
another, and the controls are written along the bottom of the game itself. Each
draws in place rather than on the alternate screen, so the board you finished on
stays in your scrollback.

The two games that read letters — `blackjack`, where `h` is hit, and `hangman`,
where it is a guess — keep their letters: `h j k l` are not arrows there, and `r`
only starts another once the game is over.

Playing needs a real terminal, because they read single keypresses — `moshcode
games` on its own lists them anywhere, including a pipe.

## Settings sync (`/save` and `/load`)

Your pit becomes yours by accretion — a dozen aliases, herd rules you tuned until
the roster stopped lying to you. All of it lives in `~/.moshcode` on one machine,
which is why every new laptop, container and droplet used to feel like someone
else's prompt.

`/save` pushes that configuration to your `app.moshcode.sh` account. `/load`
brings it down onto any machine you have run `/login` on.

```sh
moshcode save                 # push this machine's settings (pit: /save)
moshcode save --dry-run       # what would go up, and stop

# on the new box
moshcode login
moshcode load                 # pull them down (pit: /load)
moshcode load --dry-run       # the per-file plan, changing nothing
```

What syncs is an allowlist, not a directory walk:

| file | what it is |
|---|---|
| `~/.moshcode/aliases.json` | your pit aliases (`/alias`) |
| `~/.moshcode/herd/rules.json` | herd state-detection overrides |
| `~/.moshcode/herd/config.json` | herd notification preferences |
| `~/.moshcode/feeds.opml` | your `tcfeed` rss feeds |
| `~/.moshcode/news.opml` | `/news` and `/rss` subscriptions |
| `~/.moshcode/pricing.json` | per-model price overrides for `/cost` |
| `~/.moshcode/dns-filter/filter.json` | dns filter categories and your allow/block lists |
| `~/.moshcode/business.json` | clients, teams, rates and invoices |

What never syncs, and why:

| not carried | because |
|---|---|
| `credentials.json` | the account token this very feature authenticates with |
| `herd/sessions.json`, `herd/tasks/`, `*.transcript` | live state, prompt text and full screen captures of your sessions |
| `dns-filter/stats.json` | it records the last domains you were blocked from reaching |
| `timers.json` | a running work ledger; two machines appending would lose entries |
| `news-last.json`, `news-found.json`, `lists/`, `dns-filter/lists/` | caches that refill themselves |
| `moshpit-dns.pid`, `*.log`, `*.sock` | one box's daemon |
| `sync.json`, `pkg/` | this feature's own bookkeeping, and moshcode itself |

Engine configuration (`~/.claude.json` and friends) is deliberately left alone —
those files carry provider API keys. So is `~/.moshcode_history`, which holds
whatever you typed at the prompt.

Two things worth knowing about the caps. A file over 64 KiB is reported as
skipped rather than failing the save, so a `business.json` that grew a year of
invoices stops being carried and says so. And the 256 KiB total is spent in the
order of the table above, which is why the file most likely to grow is last —
otherwise it would push your aliases out of the snapshot rather than being
skipped itself.

Nothing is overwritten quietly:

- Each save is a numbered **revision**. `/save` sends the revision it last agreed
  on, and the app refuses the write if another machine has saved since — you get
  told, with `/load` and `/save --force` as the two ways out.
- `/load` refuses to replace a settings file you edited since this machine last
  synced, and names it. `--force` overrides.
- The last ten revisions are kept. See them, and which machine each came from, at
  [app.moshcode.sh/settings/sync](https://app.moshcode.sh/settings/sync) — where
  you can also promote an older revision or delete the lot.

Both verbs take `--json`, so a provisioning script can act on the result.

### It also syncs on its own

An open pit runs `/load` then `/save` every five minutes, so the aliases you
made on the desktop are on the laptop by the time you sit down at it. It is on
by default and there is nothing to configure.

What makes that safe is that it is never allowed to force. Both refusals above
still apply to it: a tick that finds a settings file you edited locally leaves
it alone and pushes it instead, and a tick that finds another machine got there
first stops and tells you, rather than picking a winner. The order matters —
loading first is what keeps the ordinary two-machine case from ever becoming a
conflict you have to resolve by hand.

It is quiet on purpose. Nothing is printed when nothing changed, when you are
not logged in, or when the network is down. Four things get a line: settings
arriving from another machine (your aliases just changed under you), a revision
this machine pushed, a conflict, and a credential the app rejected.

```sh
MOSHCODE_NO_AUTOSYNC=1 moshcode      # turn it off for this pit
MOSHCODE_AUTOSYNC_MS=900000 moshcode # every fifteen minutes instead
```

## Exporting users (`moshcode export users`, operators only)

The app's operators can pull the list of accounts that signed up with an email,
without touching the database:

```sh
moshcode export users -o users.csv                  # email, display_name, created_at, id, signup_method
moshcode export users --format json -o users.json   # the same rows, plus counts
moshcode export users --clean -o users.csv          # only the addresses worth mailing
moshcode export users --all --clean -o list.csv     # every property: email,first_name,last_name
moshcode export users --all --full --clean -o leads.csv  # plus company_domain,job_title,linkedin_url
```

Who counts as an operator is decided by the app, not the CLI: the account you
are logged in as (`moshcode login`) must be listed in `ADMIN_EMAILS` on
app.moshcode.sh. Everyone else gets a 403. Accounts with no email (passkey or
CoinPay sign-ups that never added one) are counted, never listed.

`--clean` pipes the CSV through `email-cleaner` from
[cli-tools](https://github.com/profullstack/cli-tools)
(`moshcode install cli-tools`). If it is not on your PATH the export fails
instead of quietly skipping the cleaning. The valid rows come out in the same
columns; with `-o users.csv` the rejected ones go to `users.rejected.csv` with a
`reasons` column. Any of email-cleaner's own flags given after `--clean`
(`--allow-role`, `--allow-disposable`, `--allow-duplicates`, `--allow-unlikely`,
`--allow-no-website`, `--no-dns`, `--fix-typos`) are passed straight through.

Files are written owner-readable only (0600), and a file already at that path
is copied to `<name>.bak-NNN.csv` first. Counts and paths go to stderr, so
stdout stays pure CSV for a pipe. In the pit, `/export users` always writes a
file (`~/.moshcode/exports/` unless you give `-o`) and prints only where it
went and the counts, never the addresses.

`--all --full` is cli-tools' `user-export --full`: one row per address with
`email,first_name,last_name,company_domain,job_title,linkedin_url`. Blanks are
filled from the config's `enrich` sources, then a LinkedIn search (cached, so a
rerun only searches new people; `--linkedin-max 0` uses the cache alone,
`--no-linkedin` skips it). `company_domain` falls back to the address's own
domain unless that is webmail. Expect it to take minutes and print nothing until
it is done.

## Browser terminal (`moshcode console`)

A real terminal in the browser — arrow keys, history, full-screen TUIs — because
the thing on the other end is a real pty, not a log view. moshcode does not
implement the terminal: [ttyd](https://github.com/tsl0922/ttyd) does, and
moshcode puts an authenticating proxy in front of it so your `moshcode login` is
the way in.

Two processes on the box you want a shell on:

```sh
# 1. ttyd — bound to loopback ONLY. It must never be reachable directly.
ttyd -i 127.0.0.1 -p 7681 -W login

# 2. the gateway — verifies moshcode tokens, then proxies to ttyd
moshcode console serve --port 7682 --ttyd 127.0.0.1:7681
```

Then, from any machine where you have run `moshcode login`:

```sh
moshcode console --url https://dev.example.com/    # prints an authenticated URL
```

The token is verified once against `app.moshcode.sh/api/me`, swapped for a
short-lived HMAC cookie, and stripped from the URL by the redirect, so it does
not sit in browser history or travel with every request. The websocket carrying
the terminal is authenticated too — an unauthenticated upgrade is refused before
it reaches ttyd.

**This is a shell on the internet.** Treat it accordingly:

- Keep ttyd on `127.0.0.1`. The gateway is the only thing that should reach it.
- `--bind` defaults to `127.0.0.1`. Put the gateway on a **tailnet address**
  (`moshcode install tailscale`) or behind a reverse proxy with TLS. Binding
  `0.0.0.0` publishes a login prompt to the whole internet, and moshcode warns
  when you do it.
- The gateway's signing secret is per-process, so restarting it logs everyone out.

## MCP and Agent Skills

See which installed engines can handle MCP servers or Agent Skills. Add
`--json` when another tool needs the capability matrix:

```sh
moshcode mcp list --json
moshcode skill list --json
```

Each row reports `installed` and `supported` separately, so an installed engine
without that integration primitive remains visible rather than looking absent.

### Managing a registered server

Registering a server is a fan-out; so is everything you do to it afterwards.

```sh
moshcode mcp add                              # interactive wizard
moshcode mcp add sentry --url https://mcp.sentry.dev/mcp --token env:SENTRY_TOKEN
moshcode mcp add tools --engines claude,codex -- npx -y my-mcp-server
moshcode mcp remove sentry
moshcode mcp reauth sentry                    # each engine's own OAuth login
moshcode mcp unauth sentry
moshcode mcp reconnect --all
moshcode mcp list --servers                   # what moshcode registered
```

**Scope here is two axes, not one.** `--engine-scope user|project` picks the
config file each engine writes. `--engines claude,codex` picks which of the six
engines get the server at all. Both default to the widest useful answer: user
scope, every installed MCP-capable engine. `--scope` is deliberately neither of
them, because on `/mcp answer` it already means the OAuth permissions of a
shared session.

**`--token env:VAR` is the form worth using.** A literal token is in your shell
history before moshcode sees it and in every engine's config afterwards. The
`env:` form is read from the environment at registration time, and it is what
`~/.moshcode/mcp.json` records. That file keeps header *names* and the variable
a value came from, never a value.

**`disable` and `enable` are a round trip, not a live toggle.** No engine
moshcode drives has an enable or disable command, and moshcode does not edit
their config files. So `disable` takes the server out of every engine and keeps
its spec; `enable` registers exactly that spec again.

What a given engine cannot do is reported rather than faked. OpenCode has no
`mcp remove`. Codex has no project scope. Only the Gemini family has
`mcp reconnect`. Gemini and Qwen authorize from inside their own session. Kimi
and omp run MCP servers perfectly well and have no scriptable `mcp` subcommand
for moshcode to drive. Each of those prints the reason and what to type instead.

### Testing a server before you trust it

`test`, `resources`, `prompts` and `notifications` talk *to* a server rather
than about it, and they run through [mcpjam](#mcp-server-testing), which
moshcode already installs. They take a registered name, a catalog name, or a
bare URL. The last one matters, because "does this thing work" is a question
you ask before deciding to register it.

```sh
moshcode install mcpjam
moshcode mcp test https://mcp.sentry.dev/mcp
moshcode mcp resources sentry --json
moshcode mcp prompts sentry
moshcode mcp notifications sentry             # what it declares
moshcode mcp notifications sentry --listen --for 30000
moshcode mcp catalog search postgres          # the public MCP directories
```

`catalog search` is the generalized form of a registry search: it sweeps the
scraped MCP directories through mcpjam rather than adding a vendor-specific
verb, and the registry API key stays mcpjam's to hold rather than being copied
into a second place.

### Connect ChatGPT, Claude, or Chovy to this session

Start the interactive pit, then mint a short-lived remote MCP URL for its live
session:

```sh
moshcode
/mcp answer                    # default: read-only for 8 hours
/mcp answer --ttl 30m          # shorter share
/mcp answer --scope sessions:read,sessions:write,sessions:approve,sessions:cancel
```

Paste the printed `https://moshcode.sh/api/v1/mcp/mcs_…` endpoint into a remote
MCP client. The client discovers Moshcode's OAuth endpoints, you authorize the
specific session and scopes in the browser, and its access token is bound to
that one opaque share URL. OAuth authorization code + PKCE, rotating refresh
tokens, and device authorization are supported.

- **ChatGPT:** in an account/workspace with custom MCP apps enabled, open
  Settings → Apps → Create, enter the share URL, choose OAuth, and scan tools.
  Complete the Moshcode consent page as the session owner. Availability and
  write permissions depend on your plan and administrator settings; see
  [OpenAI's setup guide](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt-beta).
- **Claude:** open Customize → Connectors → Add custom connector, enter the
  share URL, then connect and complete Moshcode authorization. Team owners
  configure the connector for their organization first. See
  [Claude's setup guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).
- **Chovy:** open [Settings](https://chovy.com/app/settings) → Moshcode,
  paste the share URL, and choose **Check permissions**. Read access is selected
  by default; select any additional permissions offered by the share, then
  choose **Authorize with Moshcode** and consent as the session owner. Back in
  Chovy, **Read session** shows the terminal output and the controls permitted
  by that connection. Connections are private to your Chovy account.
- **Other integrations:** implement the discovery, PKCE, resource-bound token
  and refresh flow in [the server integration contract](apps/pwa/MCP.md).

After connecting, ask the client to read this session before granting or using
write tools. Removing a client-side connector does not replace revoking the
Moshcode share when you want to end all access to that URL.
Chovy's **Disconnect** revokes its own OAuth grant. If Moshcode cannot confirm
revocation, Chovy disables the connection and offers **Retry disconnect**;
the share itself remains available to other authorized clients.

The shared server exposes `session_read`, `session_answer`, `session_approve`,
`session_send`, and `session_cancel`. Reading, writing, approval and interruption
have separate scopes; the authorization page shows which ones the client
requested. Each tool is bound to the shared session. Share
management stays with the logged-in Moshcode operator:

```sh
moshcode mcp connect            # authenticate the operator by device code
moshcode mcp status
moshcode mcp status --json
moshcode mcp revoke mcs_…
```

`/mcp share` is an alias for `/mcp answer`. Ending the live terminal makes tool
writes fail, and revoking or expiring the share invalidates its access and
refresh tokens.

If you started the pit before signing in, `/mcp answer` signs you in and starts
its live connection. `/mcp connect` also reconnects the current pit after login.
An unreachable service can be retried without restarting the terminal. An
explicit `MOSHCODE_NO_MIRROR` setting remains respected; unset it and restart
before sharing. Remote approval sends a bounded yes/no to the terminal; it does
not identify a particular engine prompt. Read the current output before acting.
The write scope permits arbitrary terminal input, including commands and a
typed "yes". The approval scope restricts the approval tool; it does not block
someone who already has write permission from answering a prompt themselves.

### Known MCP servers

Some MCP servers are worth remembering by name rather than by npx invocation:

```sh
moshcode mcp catalog              # what we know how to run
moshcode mcp add porkbun          # expands to: npx -y @porkbunllc/mcp-server
moshcode mcp add bufferoverride   # expands to: https://bufferoverride.com/mcp
```

That registers it across every engine that supports MCP (claude, gemini, qwen,
codex, opencode, privacycode) in one go. Kimi is skipped with a reason: it runs
MCP servers but has no command to register one from a script — add those
in-session with its own `/mcp-config`, or in `~/.kimi-code/mcp.json`.

Re-running an install is safe: an engine that already has the server reports
`already registered` rather than an error, so the summary only goes red when
something actually went wrong.

The catalog is a convenience, never a gate — an explicit command always wins, so
`moshcode mcp add porkbun -- node ./my-fork.js` runs your fork.

**Credentials are named, not registered.** `porkbun` needs `PORKBUN_API_KEY` and
`PORKBUN_SECRET_API_KEY`; moshcode prints which are missing rather than copying
them into five engines' config files, which would be five places to leak them
from and five to rotate. Porkbun's API access is off by default and enabled
per-domain — and its documentation tools work with no keys at all, which is a
sensible way to try the server before trusting it with DNS writes.

**BufferOverride is the useful-unauthenticated one.** Five read tools
(`search_questions`, `get_question`, `list_questions`, `list_tags`, `whoami`)
work with no credential, and the write tools are gated on the scopes a key
actually carries — `tools/list` advertises only what your key can use. So the
bare `mcp add bufferoverride` above is a complete, working registration. To
publish from an engine, add the credential as a header:

```sh
moshcode mcp add bufferoverride -H "Authorization: Bearer bo_..."
```

`bo mcp config` prints the same thing from a terminal that has already signed
in, and `bo mcp config --no-token` prints a form safe to paste in public. It is
registered under the name the CLI uses, so both routes produce one server rather
than two. See [BufferOverride](#bufferoverride--the-failure-in-front-of-you-already-answered)
above for the CLI itself.

## Claude Code plugins

MoshCode publishes its own plugin marketplace, so the pit's slash commands work
inside your engine too:

```sh
moshcode plugin list              # what the marketplace ships, and who can take it
moshcode plugin install           # add the marketplace + install `stocks`
moshcode plugin install crypto    # add the marketplace + install `crypto`
moshcode plugin remove stocks     # take it back off
```

The two plugins share the four names for the questions both markets answer, and
differ only where the markets do. Either one's `/…:help` prints its own list.

| | `stocks@moshcode` | `crypto@moshcode` |
|---|---|---|
| shared | `help` `report` `quote` `lookup` | `help` `report` `quote` `lookup` |
| its own | `signals` `research` `list` `discover` | `book` `bars` `spark` `pairs` |

So `/stocks:report NVDA` and `/crypto:report BTC` are the same question asked of
different markets, while `/stocks:signals` (what an executive said on a call)
and `/crypto:book` (live order book depth) have no counterpart on the other
side. They ship separately because they are different surfaces, not modes of one
another: stored snapshots versus live venue reads, and a crypto score that must
not be ranked against an equity's.

Restart the engine after installing either; a newly installed plugin is not live
in a session that is already running.

Updating an installed plugin is its own step, and upgrading moshcode does not do
it: an engine only pulls a new copy when the *plugin's* own version moves.

```sh
claude plugin update stocks@moshcode
claude plugin update crypto@moshcode
```

Plugin commands are namespaced `/<plugin>:<command>` — always, not only when two
plugins collide — so it is `/stocks:signals AAPL`, and a bare `/signals` answers
`Unknown command`. Typing `/` and picking from the menu inserts the right form.
This is the one place the two surfaces differ: inside the moshcode pit the same
research is plain `/stocks …` and `/crypto …`, because those are moshcode's own
commands rather than a plugin's.

The equivalent by hand:

```sh
claude plugin marketplace add moshcoder/moshcode
claude plugin marketplace update moshcode   # `add` is a no-op if you already have it
claude plugin install stocks@moshcode
claude plugin install crypto@moshcode
```

The `update` line matters if you have ever installed from this marketplace
before: `add` declines to do anything for a marketplace already on disk, so
without a refresh the install reads a stale copy and fails with "not found in
any marketplace". `moshcode plugin install` runs both steps for you.

### Upgrading from `ticker@moshcode`

`stocks` was called `ticker` before v0.29.0. Installing the new id does **not**
replace the old one — engines install plugins side by side, so `/stocks:report` would
come from two plugins at once. Remove the old id first:

```sh
moshcode plugin remove ticker
moshcode plugin install stocks
```

`remove ticker` keeps working for exactly that reason, even though
`install ticker` no longer does.

Claude Code is currently the only engine with a plugin primitive. The others are
reported as skipped with a reason, the same way they are for skills, rather than
being left out of the summary. `MOSHCODE_PLUGIN_SOURCE=.` installs from a local
checkout instead of GitHub, which is how you try an unreleased plugin.

## Upgrade everything

```sh
moshcode upgrade            # moshcode + every installed engine and tool
moshcode upgrade claude     # just one engine (name any; alias ok)
moshcode upgrade ugig       # just one workflow tool
moshcode upgrade tools      # all installed workflow tools, no self/engines
moshcode upgrade self       # just moshcode itself
```

Each target is updated with its own native updater when it has one (e.g.
`opencode upgrade`, `aider --upgrade`) and re-run through its installer
otherwise — MoshCode never vendors it. In the TUI: `/upgrade [name…]`.

## Hosting at a Moshpit name (`moshcode template`)

Claim `foo.whatever` in [the Pit](https://pit.moshcode.sh/pit), then scaffold
something to put behind it:

```sh
moshcode template list                        # what there is
moshcode template list --json                 # machine-readable template metadata
moshcode template install bun-caddy-sqlite    # into the current directory
moshcode template install caddy-static --into /srv/site
moshcode template install owner/repo          # or a git URL, or a .tar.gz
moshcode template install caddy-static --dry-run # preview every file first
```

| template | what you get |
|---|---|
| `bun-caddy-sqlite` | Bun service + Caddy + SQLite — a local file in dev, Turso in prod, same client |
| `caddy-static` | Caddy and a directory of files. No runtime, nothing to keep alive. |

Each writes a Caddyfile, systemd units, and a README. **Nothing in a template is
executed on install** — including the bundled ones. `install <url>` takes a
stranger's URL, so the files are copied and what to run is yours to decide.
`--dry-run` labels every file as `create` or `overwrite` and leaves the target
directory unchanged; combine it with `--force` to preview an overwrite plan.

The one fact that catches everyone: **the machine serving the name never
resolves it, and every machine visiting it must.** Serving is a `Host` header
match and nothing more; visitors need `sudo moshcode dns enable` or the name
resolves to nothing.

Use JSON when a script needs to distinguish a live, parked, invalid, or
temporarily unreachable name without parsing terminal text:

```sh
moshcode dns resolve foo.whatever --json
```

A name points at an **IPv6 address** (bare — no scheme, brackets or port) or a
hostname. IPv4 literals are refused: an A record on a small host is usually
leased or NATed, and a name pointed at one goes stale silently.

Full walkthrough, including the layer-by-layer way to debug it and the limits
worth knowing before you build:
**[docs/hosting-a-moshpit-name.md](docs/hosting-a-moshpit-name.md)**.

### Filtering what resolves

With `dns enable` on, the bridge already sees every lookup this machine makes.
`dns filter` is the other thing a resolver in that position can do: refuse the
names that exist only to advertise, track, mine or phish, before a connection is
ever opened. Nothing is filtered until you ask for it.

```sh
moshcode dns filter on             # ads, malware, c2, phishing, mining
moshcode dns filter update         # fetch the lists — nothing downloads on its own
moshcode dns filter                # what is on, and what it has blocked
moshcode dns filter test ads.example.com   # would this be blocked, and by which rule
moshcode dns filter allow news.example     # never block it, whatever any list says
```

| list | what it blocks |
|---|---|
| `ads` | ads and trackers — StevenBlack unified, on by default |
| `malware` | hosts serving malware — URLhaus, on by default |
| `c2` | botnet command-and-control and payload domains — ThreatFox, on by default |
| `phishing` | Phishing Army, on by default |
| `mining` | in-browser cryptominers, on by default |
| `adult` `gambling` `social` `fakenews` | opt in by name with `filter add <list>` |

Three things worth knowing. Blocking a name blocks everything under it, and an
`allow` rule always wins — that is the escape hatch for the day a list someone
else maintains takes down something you need. Changes reach a running bridge
within about five seconds, so nothing has to be restarted. And a blocked name is
answered `NXDOMAIN` by default; `--mode zero` answers `0.0.0.0` instead, and
`--mode refuse` says `REFUSED`, which is the one a client can tell apart from a
real absence while you work out whether the filter is what broke something.

`dns filter` never turns DNS routing on — it writes a config and nothing else,
so on a machine whose resolver has never heard of the bridge it changes nothing.
Its status says so rather than reporting `on` and leaving you to find out.

## Shell completion

MoshCode can print context-aware completion scripts for its commands, engines,
workflow tools, options, and file arguments. Load the one for your current
shell:

```sh
# Bash (~/.bashrc)
source <(moshcode completion bash)

# Zsh (~/.zshrc, after any existing compinit/Oh My Zsh setup)
source <(moshcode completion zsh)

# Fish (~/.config/fish/config.fish)
moshcode completion fish | source

# PowerShell (add to $PROFILE for future sessions)
moshcode completion powershell | Out-String | Invoke-Expression
```

Put the matching line in your shell profile to enable it in future sessions.

## PRD — plan before you mosh

Write a product requirements doc *first*, then let your coding agents build to it.
`moshcode prd` publishes PRDs per [OpenPRD](https://github.com/profullstack/logicsrc/blob/master/docs/openprd.md) —
a **DIP-style** standard: a numbered, committed proposal collection in your repo
(like a BIP/EIP process), one file per decision.

```sh
moshcode prd "parked-domain service expansion"   # publish the next numbered PRD, then hand it to an engine
moshcode prd                                      # list existing PRDs
moshcode prd list --json                          # machine-readable listing; writes nothing
```

`moshcode prd <idea>` bootstraps `prd/` on first use (a `README.md` index +
`0000-template.md`), assigns the next four-digit number, writes
`prd/NNNN-slug.md` (status `Draft`), and hands it to a coding engine (Claude Code
by default) to author. PRDs are **committed** to the repo — they carry a lifecycle
(Draft → Review → Accepted → Final) in their front-matter.

```txt
prd/
  README.md              # index of PRDs
  0000-template.md       # the OpenPRD template
  0001-parked-domain-expansion.md
```

In the TUI shell it's `/prd [idea]`.

## moshscript

**The book:** [*moshscript: the definitive guide*](https://moshscript.com/book), free (PDF, EPUB, HTML,
Markdown, plain text). Every example in it was run on the c0mpute network and shows its real output.

A metal scripting toolkit — **secretly all JS is legal**. The simple surface
stays dead-simple, but a `.mosh` file is real JavaScript under the hood with the
full moshcode command vocabulary injected as globals:

```js
// alive.mosh — the starter script (unchanged, still works)
while (alive) {
  code();
  mosh();
  notify();
  repeat();
} // no bugs, only features
```

The secret that it's all JS — no new syntax to learn:

```js
// deploy-agents.mosh — real work, still reads like the toy
const engines = ["claude", "codex"];
for (const e of engines) {
  install(e);                                  // → moshcode install <e>
}
mcp("install", "https://mcp.sentry.dev/mcp");  // fan out across engines
say(`ready to mosh with ${engines.length} engines`);
agents("claude");                              // drop into an autonomous session
```

### `$(cmd)`: command substitution on the c0mpute network

moshscript is a programming language with a distributed AI engine built in.
`$(cmd)` works like a shell's command substitution, except `cmd` runs **on the
c0mpute network**: one of its nodes runs it in a fresh, locked-down container
and the stdout comes back as a string. `ai()` asks the network's own models
first (c0mpute.com `/api/v1/ai/text`); when no node starts writing within about
20 seconds, c0mpute.com has OpenAI or Anthropic answer and charges your c0mpute
balance 2x that provider's list-price cost. Each call prints who answered and
what it cost.

```js
#!/usr/bin/env moshscript
const where = $(uname -sm)                        // runs on a c0mpute node
const sum = $`printf %s ${argv[0]} | sha256sum`   // values are shell-quoted, never commands
$(ls /nope); console.log($.last.code, $.last.stderr, $.last.cost_usd)
const [a, b] = await Promise.all([net.exec("nproc"), net.exec("python3 -V", { image: "python" })])
console.log(await ai(`one line about ${where}`))  // AI on the same network
```

| form | what it does |
|---|---|
| `$(cmd)` | literal shell text; returns stdout without trailing newlines; blocking, no `await` needed |
| `` $`cmd ${v}` `` | tagged template: every `${v}` is shell-quoted (arrays become several words) |
| `$.last` | `{ stdout, stderr, code, ok, cost_usd, duration_ms, host, backend }` of the last run |
| `$.run(cmd, opts)` | the full result object, blocking |
| `net.exec(cmd, opts)` | the full result as a Promise, for `Promise.all` fan-out |
| `$.config({ backend, maxUsd, image, timeout, network })` | defaults for the rest of the script |
| `net.price()` | the live price card |

**Price.** Each command is paid from your c0mpute balance: **$0.001 per run plus
$0.0001 per second**, at most `maxUsd` (default $0.01) per command; the timeout is
cut so the cap is never passed. Nothing is charged when nothing ran. Sign in once
with `c0mpute login` (or `/login` in the pit). Images: `alpine` (default),
`python`, `node`, `debian`; 1 vCPU, 512 MiB, read-only root, no network unless
`{ network: true }`. Spec: c0mpute DIP 0040.

**Backends** (`moshcode run --exec <backend>`, or `MOSH_EXEC`):
`network` (default, c0mpute.com), `local` (`sh -c` here, free; `--local`),
`p2p` (`c0mpute run`, a container auction), `auto` (network when signed in and
reachable, else local). `--dry-run` prints each command, where it would run and
its price cap, and runs nothing. `$(...)` is reserved: a lone string literal,
`$("uname -m")`, is the same call written as JS.

```sh
moshcode run examples/network.mosh                 # on the network
moshcode run --dry-run examples/network.mosh       # what would run, and the cap
moshcode run --exec-max-usd 0.05 build.mosh        # raise the per-command cap
moshcode run --local examples/network.mosh         # no network: run here
```

### Run

```sh
moshcode run examples/network.mosh            # $(cmd) on the c0mpute network + ai()
moshcode run examples/alive.mosh              # run a script
moshcode run examples/account.mosh --dry-run  # log in, then do work that needs an account
moshcode run examples/aliases.mosh --dry-run  # define and run the pit's shortcuts
moshcode run examples/research-desk.mosh      # stocksRead/cryptoRead/newsRead → one digest
moshcode run deploy.mosh --dry-run            # narrate without executing
moshcode run alive.mosh --max 5               # bound the while loop (default 3)
moshcode run deploy.mosh staging --fast       # extra args reach the script as argv
moshcode run deploy.mosh -- --max 5           # -- preserves option-like script args
moshcode run - < script.mosh                  # pipe/paste from stdin
moshcode commands                             # list the full vocabulary
moshcode commands --json                      # machine-readable command metadata
```

No install/build step — it's plain ESM. `node bin/moshcode.mjs …` works too.

### Shebang — self-running scripts

`.mosh` files support shebang lines, so `chmod +x` makes them run like shell
scripts. The `moshscript` executable is installed alongside `moshcode`:

```js
#!/usr/bin/env moshscript
// deploy.mosh — chmod +x it and run it like any shell script
install("claude");
agents("claude");
```

```sh
chmod +x deploy.mosh
./deploy.mosh                        # shebang → moshscript → moshcode run
./deploy.mosh --dry-run staging      # args after the file reach the script
```

### Commands

**Local verbs** (moshscript-only, in-process):

| verb | description |
|---|---|
| `code()` | compile features (no bugs) |
| `mosh()` | open the pit + blast the moshcoding playlist |
| `notify(msg)` | fire-and-forget ping + approval link on moshcode.sh |
| `ask(prompt)` | blocking gate — waits for human reply at moshcode.sh |
| `say("…")` | print a line |
| `sleep(ms)` | pause for N milliseconds (blocking) |
| `shell(cmd)` | run a shell command (blocking, `$SHELL +m -ic`, so your rc file loads without job control taking the terminal); returns `{ ok, code }` |
| `stop()` | end the loop (`alive = false`) |
| `repeat()` | back to the top of the loop |

**Account verbs** (see [Authentication](#authentication)):

| verb | description |
|---|---|
| `await requireLogin()` | gate — verify, log in if needed, **throw** if it can't; returns the user |
| `await login({ device, browser, force })` | authenticate; no-op when already signed in; returns `{ ok, email, already }` |
| `await whoami()` | the account as a value: `{ status, verified, api, user: { id, email, name, credits } }` |
| `logout()` | forget this machine's credentials |

**Alias verbs** — the pit's own shortcuts (`~/.moshcode/aliases.json`), readable and writable from a script:

| verb | description |
|---|---|
| `alias()` | every alias, as a `name → line` map |
| `alias(name)` | one alias's line, or `null` |
| `alias(name, line)` | define one; refuses names moshcode already owns |
| `unalias(name)` | forget one |
| `runAlias(name, …args)` | run one, args appended; returns `{ ok, code }` |

**Read verbs** — the tools as *values* rather than tables:

| verb | description |
|---|---|
| `await stocksRead(…)` | same args as `stocks(…)`, returns the parsed JSON |
| `await cryptoRead(…)` | same args as `crypto(…)`, returns the parsed JSON |
| `await newsRead({ list, limit })` | headlines as `[{ title, link, source, date }, …]` |
| `herdRead(name, { lines })` | a herd session's screen, as a string |
| `herdList()` | the roster: `[{ name, engine, state, cwd, alive }, …]` |

**CLI verbs** (each shells out to `moshcode <name> ...args`):

| verb | description |
|---|---|
| `agents(engine)` | launch an autonomous agent session |
| `start(engine)` | raw-launch an engine |
| `install(target)` | install an engine or workflow tool |
| `upgrade(targets…)` | upgrade moshcode, engines, and tools |
| `mcp(args…)` | register/fan out an MCP server |
| `skill(args…)` | install a skill across engines |
| `prd(idea)` | publish/author an OpenPRD doc |
| `ugig(args…)` | drive the ugig workflow CLI |
| `coinpay(args…)` | drive the coinpay workflow CLI |
| `c0mpute(args…)` | runs `moshcode c0mpute …`, which is the c0mpute AI engine (API only), not the c0mpute CLI: for the CLI use `shell("c0mpute exec -- uname -m")` |
| `c0upons(args…)` | drive the c0upons workflow CLI |
| `bo(args…)` | drive the BufferOverride CLI (capture a failure, search, ask, answer, verify) |
| `secrets(args…)` | drive the logicsrc secrets CLI |
| `railway(args…)` | drive the Railway CLI |
| `gh(args…)` | drive the GitHub CLI |
| `supabase(args…)` | drive the Supabase CLI |
| `doppler(args…)` | drive the Doppler CLI |
| `doctl(args…)` | drive the DigitalOcean CLI |
| `turso(args…)` | drive the Turso CLI |
| `tailscale(args…)` | drive the Tailscale CLI |
| `coral(args…)` | drive the Coral CLI (SQL over APIs, databases, internal systems) |
| `alpaca(args…)` | drive the native Alpaca trading CLI |
| `mcpjam(args…)` | drive the MCPJam CLI (test, debug, and validate MCP servers) |
| `spinifex(args…)` | drive the Spinifex CLI (`spx` — AWS-compatible cloud on your own hardware) |
| `alchemy(args…)` | drive the Alchemy CLI (onchain data, apps, wallets, x402) |
| `elevenlabs(args…)` | drive the ElevenLabs CLI (Eleven Agents, voices, TTS, dubbing) |
| `trade(args…)` | look up tickers, inspect markets, preview/place Alpaca orders |
| `stocks(args…)` | research tickers via advis0r (`stocksRead` returns the data) |
| `crypto(args…)` | research crypto pairs via advis0r (`cryptoRead` returns the data) |
| `advisor(args…)` | query advis0r directly |
| `news(args…)` | read, search, and subscribe to news feeds (`newsRead` returns the items) |
| `rss(args…)` | manage RSS subscriptions and reading lists |
| `plugin(args…)` | install/manage moshcode plugins from the marketplace |
| `engines()` | list coding engines and whether they're installed |
| `tools()` | list the adjacent workflow CLIs and whether they're installed |
| `dns(args…)` | drive the Moshpit DNS bridge (enable, status, resolve) |
| `doh(args…)` | run/inspect the DNS-over-HTTPS endpoint |
| `site(args…)` | scaffold and publish a site |
| `serve(args…)` | serve a directory over HTTP |
| `template(args…)` | scaffold from a moshcode template |
| `save()` / `load()` | push/pull settings to your moshcode account (needs login) |
| `herd(args…)` | drive the herd (`herdStart`/`herdWait`/`herdRead` return values) |
| `ps()` | print the herd roster |
| `ai(prompt, { engine })` | run an engine headlessly and **return** its output as a string |
| `pwd()` | print the current repo/location |
| `run(file)` | run another .mosh file (include/compose) |

**Specials** (injected globals, not commands):

| name | description |
|---|---|
| `alive` | `true` while the loop may continue; iterations bounded by `--max` |
| `argv` | positional args passed after the script file |
| `env` | `process.env` — parameterize scripts from the environment |

### Authentication

Some verbs need an account: `notify()`/`ask()` reach you through
`app.moshcode.sh`, and `save()`/`load()` sync settings to it. A script says so
once, at the top, instead of failing one call at a time later on:

```js
const me = await requireLogin();          // verifies; logs in if it has to
say(`signed in as ${me.email} (${me.credits} credits)`);
```

- **`requireLogin({ device, browser })`** — the gate. Verifies this machine
  against the app; if there's no usable session it runs the login flow, then
  re-checks. Returns the verified `{ id, email, name, credits }`. **Throws** if
  it still can't authenticate — the one verb here that does, because "require"
  means the script must not continue without an account.
- **`login({ device, browser, force })`** — idempotent. Returns early with
  `{ already: true }` when you're already signed in, so a script you re-run all
  day never throws a browser tab at you. Returns `{ ok: false, error }` on
  failure rather than throwing, so a script can fall back to read-only work.
- **`whoami()`** — the account as a value, verified against the app:
  `{ status, verified, api, user }` where `status` is `authenticated`,
  `not_logged_in`, `expired`, `unverified`, or `unreachable`. Never throws — an
  unreachable app is a status, not an exception.
- **`logout()`** — forget the local credentials.

The flow is picked for where the script is running: the loopback/browser flow
locally, and the device-code flow over SSH or on a headless box (where a
`127.0.0.1` callback would land on the *browser's* machine and never arrive).
`{ device: true }` / `{ browser: true }` pin it either way. Credentials live in
`~/.moshcode/credentials.json` (mode `0600`) — the same ones `moshcode login`
writes, so logging in once covers the CLI, the pit, and every script.

```js
// gate on the balance, not just the session
const me = await whoami();
if (!me.verified) { say("read-only run — not signed in"); }
else if (me.user.credits < 10) notify(`only ${me.user.credits} credits left`);
```

### Aliases

The pit keeps named shortcuts for the lines you retype (`/alias set gs "git
status"`). Scripts read and write the same store, so your vocabulary and
moshcode's are one thing rather than two:

```js
alias("gs", "git status --short");   // define (refuses names moshcode owns)
alias("cc", "/agents claude");       // a leading `/` is a moshcode command
runAlias("gs", "--branch");          // → git status --short --branch
```

Expansion is the pit's rule: a leading `/` routes to the moshcode command of
that name, anything else is a shell line, and arguments are **appended** rather
than substituted — exactly how a shell alias behaves. `runAlias()` returns
`{ ok, code }` like `shell()`, and `{ ok: false, code: 127 }` when there's no
such alias.

### Reading the tools, not just running them

`stocks report NVDA` prints a table; a script usually wants the number. The
`*Read()` verbs call the same layer the printed commands render from and hand
back parsed data:

```js
const report = await stocksRead("report", "NVDA");   // → JSON, or null on error
const btc    = await cryptoRead("quote", "BTC/USD");
const items  = await newsRead({ limit: 5 });          // [{ title, link, source, date }]
```

A failed lookup returns `null` (or `[]`) rather than throwing, so one bad symbol
doesn't take a briefing script down. Same reasoning as the herd's
`herdRead()`/`herdList()`: shelling out gives you `{ ok, code }`, and the whole
point of these is the value.

### Human-in-the-loop

- `notify(msg)` — fire-and-forget. Pings the operator across configured channels
  and surfaces an approval link at `app.moshcode.sh/approve/:id`. Returns `{ id, url }`.
- `ask(prompt)` — blocking gate. Same ping + link, then **blocks** until the
  operator opens the link, reads the context, types instructions, and submits.
  Resolves with their text (or `null` on timeout). Use with `await`:

```js
const task = await ask("what should I work on next?");
say(`got it: ${task}`);
```

### Error handling

CLI verbs and `shell()` return `{ ok, code }` instead of throwing on non-zero
exits, so scripts can branch on outcomes without `try/catch`:

```js
const r = install("claude");
if (!r.ok) {
  say(`install failed (exit ${r.code}), trying fallback…`);
  install("codex");
}

const test = shell("npm test");
if (!test.ok) notify("tests failed!");
```

Only truly fatal errors (e.g. `moshcode` binary not found) throw. This keeps
`while (alive)` loops resilient — a single failing verb doesn't crash the script.

### Dry run

`--dry-run` narrates every action without executing it — no engine spawns, no
installs, no network POSTs, no PRD writes:

```
$ moshcode run deploy.mosh --dry-run
🎸 moshcode — running moshscript (dry run)

  ▶ install(claude) → would run: moshcode install claude
  ▶ mcp(install, https://mcp.sentry.dev/mcp) → would run: moshcode mcp install …
  💬 ready to mosh with 2 engines
  ▶ agents(claude) → would run: moshcode agents claude

✓ 0 loop(s) — no bugs, only features. 🤘
```

### Add your own commands

The vocabulary is open for extension via the registry:

```js
import { moshVocabulary } from "moshcode/src/commands.mjs";
import { runScript } from "moshcode/src/runtime.mjs";

const commands = moshVocabulary();
commands.register({ name: "deploy", summary: "ship it", run: (ctx) => ctx.out("shipping…") });
await runScript(src, { commands });
```

## Env

| var | default | purpose |
|---|---|---|
| `MOSHCODE_API` | `https://moshcoding.com` | web-notifications endpoint host |
| `MOSHCODE_SITE` | `https://app.moshcode.sh` | approval URL base |
| `MOSHCODE_WEBHOOK_URL` | — | optional extra webhook for `notify()` |
| `MOSHCODE_WEBHOOK_SECRET` | — | signs notify() posts |
| `MOSHCODE_PLAYLIST` | — | what `mosh()` blasts in the browser |
