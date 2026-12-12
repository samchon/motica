/**
 * Two capped tubes along x, 20 cm long and 3 cm in radius, one about the
 * origin and one about `(0, 0, lift)`, for implicit contact tests: rings of
 * 32 vertices every 5 mm, then each tube's two cap centres, the second tube's
 * vertices after the first's.
 *
 * @returns Rest positions and unit normals `[x, y, z, ...]`, triangle
 *   indices, and the vertex count of one tube.
 */
export function buildTestCapsules(lift: number): {
  positions: number[];
  normals: number[];
  indices: number[];
  count: number;
} {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const count: number = RINGS * AROUND + 2;
  for (const [tube, z] of [
    [0, 0],
    [1, lift],
  ] as const) {
    const base: number = tube * count;
    for (let i: number = 0; i < RINGS; ++i)
      for (let j: number = 0; j < AROUND; ++j) {
        const angle: number = (2 * Math.PI * j) / AROUND;
        positions.push(
          -TEST_CAPSULE_HALF + (2 * TEST_CAPSULE_HALF * i) / (RINGS - 1),
          TEST_CAPSULE_RADIUS * Math.cos(angle),
          z + TEST_CAPSULE_RADIUS * Math.sin(angle),
        );
        normals.push(0, Math.cos(angle), Math.sin(angle));
      }
    positions.push(-TEST_CAPSULE_HALF, 0, z, TEST_CAPSULE_HALF, 0, z);
    normals.push(-1, 0, 0, 1, 0, 0);
    for (let i: number = 0; i + 1 < RINGS; ++i)
      for (let j: number = 0; j < AROUND; ++j) {
        const a: number = base + i * AROUND + j;
        const b: number = base + i * AROUND + ((j + 1) % AROUND);
        indices.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
      }
    const low: number = base + RINGS * AROUND;
    const last: number = base + (RINGS - 1) * AROUND;
    for (let j: number = 0; j < AROUND; ++j) {
      const next: number = (j + 1) % AROUND;
      indices.push(low, base + j, base + next);
      indices.push(low + 1, last + next, last + j);
    }
  }
  return { positions, normals, indices, count };
}

export const TEST_CAPSULE_RADIUS: number = 0.03;
export const TEST_CAPSULE_HALF: number = 0.1;
const RINGS: number = 41;
const AROUND: number = 32;
