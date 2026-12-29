import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import rhubarb from "../src/index";

test("Rhubarb removes its private transcript after success and errors", async t => {
  const root = mkdtempSync(join(tmpdir(), "lip-test-"));
  const bin = join(root, "recognizer");
  const temp = process.env.TMPDIR;
  process.env.TMPDIR = root;
  const previous = process.env.RHUBARB_PATH;
  t.after(() => {
    if (temp === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = temp;
    if (previous === undefined) delete process.env.RHUBARB_PATH;
    else process.env.RHUBARB_PATH = previous;
    rmSync(root, {recursive:true, force:true});
  });
  process.env.RHUBARB_PATH = bin;
  const audioPath = join(root, "take.wav");
  writeFileSync(audioPath, "input");
  for (const result of ["ok", "exit", "invalid"]) {
    writeFileSync(bin, `#!/bin/sh
set -eu
test "$5" = "-d"
printf '%s' "$6" > "$7.path"
cat "$6" > "$7.words"
${result === "exit" ? "exit 3" : result === "invalid" ? "echo junk" : 'echo \'{"mouthCues":[{"start":0,"end":0.4,"value":"A"}]}\''}
`, {mode:0o700});
    const request = rhubarb.adapter.analyze({audioPath, dialogText:"师父，我一晚上，"});
    if (result === "ok") assert.equal((await request)[0]!.viseme, "A");
    else await assert.rejects(request, result === "exit" ? /exited 3/ : /non-JSON/);
    assert.equal(readFileSync(audioPath+".words","utf8"), "师父，我一晚上，\n");
    const dir = dirname(readFileSync(audioPath+".path","utf8"));
    assert.equal(dirname(dir), root);
    assert.ok(!existsSync(dir), result);
    assert.equal(readFileSync(audioPath,"utf8"),"input");
  }
});
