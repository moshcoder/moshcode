// A script that sets process.exitCode (a CI gate that found a failing check)
// must make `moshcode run` / `moshscript` exit with that code, not 0.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const BIN = fileURLToPath(new URL("../bin/moshcode.mjs", import.meta.url));

function runScript(src) {
  const dir = mkdtempSync(join(tmpdir(), "moshcode-exitcode-"));
  const file = join(dir, "gate.mosh");
  writeFileSync(file, src);
  return spawnSync(process.execPath, [BIN, "run", "--local", file], {
    encoding: "utf8",
    input: "",
    env: { ...process.env, MOSHCODE_NESTED: "1" },
  });
}

test("process.exitCode set by the script is the exit status", () => {
  const r = runScript('say("one check failed"); process.exitCode = 3');
  assert.equal(r.status, 3, r.stderr);
});

test("a script that sets nothing still exits 0", () => {
  assert.equal(runScript('say("all good")').status, 0);
});
