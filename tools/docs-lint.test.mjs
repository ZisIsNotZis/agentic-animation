import assert from "node:assert/strict";
import {execFileSync, spawnSync} from "node:child_process";
import {copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {test} from "node:test";

// An isolated tracked repository exercises git arguments and real lint rules.
// Spaces and non-ASCII characters also pin file URL decoding.
test("docs-lint observes tracked Markdown and rejects a real rule violation", () => {
  const root = mkdtempSync(join(tmpdir(), "anim docs \u8def\u5f84-"));
  try {
    mkdirSync(join(root, "tools"));
    mkdirSync(join(root, "docs"));
    const script = join(root, "tools", "docs-lint.mjs");
    copyFileSync(fileURLToPath(new URL("./docs-lint.mjs", import.meta.url)), script);
    writeFileSync(join(root, "README.md"), "# Example\n");
    const doc = join(root, "docs", "1_PROBLEM.md");
    writeFileSync(doc, "# INFERRED\n\nExample.\n");
    execFileSync("git", ["-c", "core.symlinks=false", "init", "--quiet", "--template=", root]);
    execFileSync("git", ["add", "README.md", "docs/1_PROBLEM.md"], {cwd: root});
    const clean = spawnSync(process.execPath, [script], {encoding: "utf8"});
    assert.equal(clean.status, 0, clean.stderr);
    assert.match(clean.stdout, /clean \(2 authored Markdown files\)/);
    writeFileSync(doc, "# NOT_A_SOURCE_ZONE\n");
    const broken = spawnSync(process.execPath, [script], {encoding: "utf8"});
    assert.equal(broken.status, 1, broken.stdout);
    assert.match(broken.stderr, /H1 is not a source zone/);

  } finally {
    rmSync(root, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
  }
});
