type Fields = Record<string, unknown>;
function fields(value: unknown): Fields | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Fields : undefined;
}

/** Read the same emitted recipe events for CLI validation and renderer mixing.
 * Conditional sounds already resolved to an empty list need no asset. */
export function* recipeAudioCues(tracks: readonly {events?: readonly unknown[]}[]) {
  for (const track of tracks) for (const entry of track.events ?? []) {
    const event = fields(entry);
    if (!event || !Array.isArray(event.tracks)) continue;
    for (const channel of event.tracks) {
      const recipe = fields(channel);
      if (!recipe || (recipe.kind !== "sfx" && recipe.kind !== "music") || !Array.isArray(recipe.events)) continue;
      for (const raw of recipe.events) {
        const item = fields(raw);
        if (!item) continue;
        const value = fields(item.value) ?? item;
        const cue = value.cue;
        if (typeof cue !== "string" || !cue) continue;
        const kind: "sfx" | "music" = value.kind === "music" || recipe.kind === "music" ? "music" : "sfx";
        yield {event, item, value, cue, kind} as const;
      }
    }
  }
}
