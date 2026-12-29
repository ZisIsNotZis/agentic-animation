/**
 * Where a hand is sent on a prop (#910), in stage-space offsets from the prop's
 * base point — the same projection `grip.at` uses.
 *
 * A prop answers two questions with two declarations, and this module owns one
 * of them:
 *   - `placement.body` is the CONTACT box: the drawn body a hand must overlap.
 *     Nothing is aimed with it any more.
 *   - `placement.aim` (or an episode's own `anchor`) is the ANCHOR: where a
 *     reach or drive hand goes, the height a push chases, the goal of a
 *     gesture. Undeclared, it is the centre of the prop's own drawn frame
 *     (`size` about `base`) — NOT the contact box's centre, so a prop can be
 *     aimed at without declaring or inheriting a contact box.
 *
 * An episode may pin `anchor` on its object instance instead of writing the
 * library: the record belongs to the rendition that was baked against that
 * anchor, and the shared asset keeps one declaration.
 */
export interface PropAimPlacement {
  base?: number;
  size?: [number, number];
  aim?: [number, number];
  body?: [number, number, number, number];
}

/** Art-space point -> stage-space offset from the base point at a staged scale. */
export function projectPropAim(placement: PropAimPlacement | undefined, scale: number): [number, number] {
  const base = placement?.base ?? 160;
  if (placement?.aim) {
    return [(placement.aim[0] - 100) * scale, (placement.aim[1] - base) * scale];
  }
  const [width, height] = placement?.size ?? [200, 160];
  return [(width / 2 - 100) * scale, (height / 2 - base) * scale];
}

/**
 * An episode's own `anchor` replaces the asset's aim for that episode only.
 * The asset payload is copied, never mutated, so a second episode reading the
 * same prop resolves its own declaration.
 */
export function resolvePropPlacement<T extends PropAimPlacement>(
  declared: T | undefined,
  anchor: [number, number] | undefined,
): T | undefined {
  if (!anchor || !declared) return declared;
  return {...declared, aim: anchor};
}
