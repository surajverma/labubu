/**
 * Geometry detail for character parts. 1 = full detail. Builders call `seg(n)` for every
 * segment count; `buildCharacter` sets the level for the duration of one (synchronous)
 * build, so a crowd view such as the 3D shelf can build lighter buddies.
 */
let level = 1;

export function withDetail<T>(k: number, fn: () => T): T {
  const prev = level;
  level = k;
  try {
    return fn();
  } finally {
    level = prev;
  }
}

/** A segment count scaled by the current detail level (never below 4). */
export function seg(n: number): number {
  return level === 1 ? n : Math.max(4, Math.round(n * level));
}
