import type { Check, Doctorable } from "@anim/core";
import type { StageContext } from "../runtime/context";
import { problemChecks } from "../registry";
import { systemChecks } from "../runtime/systemChecks";

interface Group {
  title: string;
  checks: Check[];
  advisory?: boolean;
}

function printChecks(group: Group): { failed: number } {
  process.stdout.write(`\n${group.title}\n`);
  let failed = 0;
  for (const c of group.checks) {
    const mark = !c.ok ? (group.advisory ? " WARN " : " FAIL ") : c.detail.startsWith("warn —") ? " WARN " : "  ok  ";
    process.stdout.write(`  [${mark}] ${c.name} — ${c.detail.replace(/^warn — /, "")}\n`);
    if (!c.ok) {
      failed++;
      if (c.fix) process.stdout.write(`           fix: ${c.fix}\n`);
    }
  }
  return { failed };
}

/**
 * `anim doctor` — executable preflight. Aggregates system probes and every
 * registered adapter's own `doctor()` checks (ARCHITECTURE §12).
 *
 * Exit is non-zero only on hard breakage — a failing system probe or an adapter
 * that failed to *load*. An adapter reporting "not ready" (missing model/binary)
 * is a warning, not a failure, so the command is green once the environment is
 * sound even before every model is installed.
 */
export async function doctor(ctx: StageContext): Promise<void> {
  process.stdout.write("anim doctor — preflight checks\n");
  process.stdout.write(
    `config: ${ctx.configSources.length ? ctx.configSources.join(", ") : "(defaults — no anim.config.json found)"}\n`,
  );

  const sys = await systemChecks(ctx.config, ctx.rootDir);
  const sysResult = printChecks({ title: "system", checks: sys });

  // Adapter load failures are hard breakage.
  const loadProblems = problemChecks(ctx.registry.problems);

  const {checks: adapterChecks, notReady} = await adapterReadiness(ctx.registry.doctorables(), ctx.rootDir);

  printChecks({ title: "adapters (load)", checks: loadProblems.length ? loadProblems : [okNote("all adapter packages loaded")] });
  printChecks({ title: "adapters (readiness)", advisory: true, checks: adapterChecks.length ? adapterChecks : [okNote("no adapters reported checks")] });

  const hardFailures = sysResult.failed + loadProblems.length;

  process.stdout.write(
    `\nsummary: ${hardFailures} hard failure(s), ${notReady} adapter(s) not ready.\n`,
  );
  if (hardFailures > 0) {
    process.stdout.write("doctor: environment is not ready — fix the FAIL rows above.\n");
    process.exitCode = 1;
  } else {
    process.stdout.write("doctor: system checks passed. Check adapter warnings for your workflow.\n");
  }
}

export async function adapterReadiness(adapters: Doctorable[], rootDir: string) {
  let notReady = 0;
  const adapterChecks: Check[] = [];
  for (const d of adapters) {
    try {
      const results = await d.doctor(rootDir);
      if (results.some(r => !r.ok)) notReady++;
      for (const r of results) adapterChecks.push({ ...r, name: `${d.id}: ${r.name}` });
    } catch (err) {
      notReady++;
      adapterChecks.push({
        name: `${d.id}: doctor() threw`,
        ok: false,
        detail: err instanceof Error ? err.message : String(err),
        fix: `Adapter "${d.id}" has a broken doctor(); this is an adapter bug.`,
      });
    }
  }

  return {checks: adapterChecks, notReady};
}

function okNote(detail: string): Check {
  return { name: "status", ok: true, detail };
}
