/**
 * Seed the procedural palette by 32-bit FNV-1a over UTF-16 code units.
 *
 * Collisions are allowed, so the seed certifies no plan or asset identity.
 *
 * @param value The text to fold.
 * @returns The unsigned 32-bit seed.
 */
export function soundSeed(value: string): number {
  let hash: number = 0x811c9dc5;
  for (let index: number = 0; index < value.length; ++index) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
