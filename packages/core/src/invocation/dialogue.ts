import {splitExpressions} from "./runner";

export function dialogueExpressions(raw: string): string[] {
  // A spread with overrides describes one invocation.
  return raw.startsWith("...") ? [raw] : splitExpressions(raw);
}

export function inlineSpeed(expression: string): number | undefined {
  const match = expression.match(/^voice\.speed\(\s*([0-9.]+)\s*\)$/);
  if (!match) return;
  const speed = Number(match[1]);
  if (!Number.isFinite(speed) || speed <= 0) throw new Error(`voice.speed must be positive and finite in ${expression}`);
  return speed;
}

export function inlineSpeech(expression: string) {
  const match = expression.match(/^([a-z][a-z0-9_]*)\.say\((.*)\)$/s);
  if (!match) return;
  const args = match[2]!.trim();
  if (!/^"(?:\\.|[^"\\])*"$/.test(args)) throw new Error("actor.say requires one quoted string");
  return {subject: match[1]!, text: JSON.parse(args.replace(/\n/g,"\\n")) as string};
}

export function interruptionId(line: string, index: number): string {
  return index === 0 ? line + ".interrupt" : line + ".interrupt." + index;
}
