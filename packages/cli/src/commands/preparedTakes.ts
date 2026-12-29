import {copyFileSync, existsSync, mkdtempSync, renameSync, rmSync} from "node:fs";
import {basename, dirname, join} from "node:path";

/**
 * Keep staged audio beside audio/ so the dir adapter still sees ../voice/.
 * Only stable takes and their manifest are published together. Content-keyed
 * caches remain available after an interrupted preparation.
 */
export async function prepareTakes<T>(
  audioDir: string,
  prepare: (staged: (destination: string) => string) => Promise<T>,
): Promise<T> {
  const scratch = mkdtempSync(join(dirname(audioDir), ".preparing-"));
  const pending = new Map<string, string>();
  let keepBackup = false;
  try {
    const result = await prepare(destination => {
      const path = join(scratch, basename(destination));
      pending.set(destination, path);
      return path;
    });
    // Back up before the first rename. A failed backup leaves all targets intact.
    const backups = new Map<string,string>();
    for (const target of pending.keys()) {
      if (!existsSync(target)) continue;
      const backup = join(scratch, "previous-" + basename(target));
      copyFileSync(target, backup);
      backups.set(target, backup);
    }
    const installed: string[] = [];
    try {
      for (const [target, file] of pending) {
        renameSync(file, target);
        installed.push(target);
      }
    } catch (failure) {
      const errors: unknown[] = [failure];
      for (const target of installed.reverse()) {
        try {
          const backup = backups.get(target);
          if (backup) renameSync(backup, target);
          else rmSync(target);
        } catch (error) { errors.push(error); }
      }
      if (errors.length > 1) {
        keepBackup = true;
        throw new AggregateError(errors, `Audio rollback incomplete. Recover previous files from ${scratch}`);
      }
      throw failure;
    }
    return result;
  } finally {
    if (!keepBackup) rmSync(scratch, {recursive:true, force:true});
  }
}
