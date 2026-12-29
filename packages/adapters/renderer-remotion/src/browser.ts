import { accessSync, constants, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export function cachedChromium(root = process.env.PLAYWRIGHT_BROWSERS_PATH ||
  join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "ms-playwright")) {
  if (root === "0") return;
  let entries: string[];
  try { entries = readdirSync(root); } catch { return; }
  const builds = entries.filter(name => /^chromium-\d+$/.test(name))
    .sort((a,b) => Number(b.slice(9)) - Number(a.slice(9)));
  for (const build of builds) {
    for (const folder of ["chrome-linux64", "chrome-linux"]) {
      const file = join(root, build, folder, "chrome");
      try {
        accessSync(file, constants.X_OK);
        if (statSync(file).isFile()) return file;
      } catch { /* Ignore partial installs. */ }
    }
  }
}
