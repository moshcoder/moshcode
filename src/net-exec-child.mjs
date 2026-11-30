// Child process for the blocking `$(cmd)`: reads {cmd, settings} on stdin,
// runs the command on the c0mpute network (see net-exec.mjs) and writes
// {result} or {error, unavailable} as JSON on stdout. Running the fetch in a
// child is what lets `$()` block (spawnSync) without `await`.
import { ExecUnavailable, execNetwork } from "./net-exec.mjs";

let input = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) input += chunk;

let msg;
try {
  const { cmd, settings } = JSON.parse(input);
  msg = { result: await execNetwork(cmd, settings) };
} catch (e) {
  msg = { error: String(e?.message || e), unavailable: e instanceof ExecUnavailable };
}
process.stdout.write(JSON.stringify(msg));
