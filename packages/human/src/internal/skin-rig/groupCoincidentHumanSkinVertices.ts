/**
 * Map every vertex to the first vertex, in index order, whose position rounds
 * to the same integer grid point, `Math.round(coordinate * scale)` on each
 * axis.
 *
 * Seam copies the realization emits are bitwise equal, so they share a grid
 * point at any scale. The table is open addressing with linear probing over
 * the vertex indices themselves (Knuth, TAOCP vol. 3, section 6.4, algorithm
 * L): a slot holds the first vertex of its grid point, and a probe compares
 * the rounded coordinates of that vertex, so no key is stored and no string or
 * `BigInt` is built.
 *
 * V vertices cost O(V) expected time and one `Int32Array` of the next power of
 * two at least twice V.
 */
export function groupCoincidentHumanSkinVertices(
  positions: readonly number[],
  scale: number,
): Int32Array {
  const count: number = positions.length / 3;
  const first: Int32Array = new Int32Array(count);
  let capacity: number = 1;
  while (capacity < 2 * count) capacity *= 2;
  const mask: number = capacity - 1;
  const table: Int32Array = new Int32Array(capacity).fill(-1);
  for (let v: number = 0; v < count; ++v) {
    const x: number = Math.round(positions[3 * v]! * scale);
    const y: number = Math.round(positions[3 * v + 1]! * scale);
    const z: number = Math.round(positions[3 * v + 2]! * scale);
    // Multiplicative hash of each axis's low 32 bits by the xxHash32 primes
    // PRIME32_1 to PRIME32_3; equality still compares every bit.
    let slot: number =
      (Math.imul(x | 0, 0x9e3779b1) ^
        Math.imul(y | 0, 0x85ebca77) ^
        Math.imul(z | 0, 0xc2b2ae3d)) &
      mask;
    for (;;) {
      const held: number = table[slot]!;
      if (held === -1) {
        table[slot] = v;
        first[v] = v;
        break;
      }
      if (
        Math.round(positions[3 * held]! * scale) === x &&
        Math.round(positions[3 * held + 1]! * scale) === y &&
        Math.round(positions[3 * held + 2]! * scale) === z
      ) {
        first[v] = held;
        break;
      }
      slot = (slot + 1) & mask;
    }
  }
  return first;
}
