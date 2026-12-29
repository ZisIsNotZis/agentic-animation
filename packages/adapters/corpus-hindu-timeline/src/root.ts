import { existsSync } from "node:fs";
import { join } from "node:path";
import { configuredCorpusRoot, loadConfig } from "@anim/core";

export function optionalCorpusRoot(cwd: string = process.cwd()): string | undefined {
  const {config, rootDir} = loadConfig(cwd);
  return configuredCorpusRoot(rootDir, config);
}

export function resolveCorpusRoot(cwd: string = process.cwd()): string {
  const root = optionalCorpusRoot(cwd);
  if (!root) throw new Error("Corpus not configured. Set ANIM_CORPUS_ROOT or paths.corpus.");
  return root;
}

export interface CorpusPaths {
  root: string;
  events: string;
  catalog: string;
}

export function corpusPaths(root: string): CorpusPaths {
  return {
    root,
    events: join(root, "data", "events.jsonl"),
    catalog: join(root, "data", "catalog.json"),
  };
}

export function corpusExists(root: string): boolean {
  const p = corpusPaths(root);
  return existsSync(p.events) && existsSync(p.catalog);
}
