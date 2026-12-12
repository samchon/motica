/**
 * The distance from `origin` along the unit `direction` to the nearest
 * triangle of a mesh the ray meets ahead of it, by the Moller-Trumbore test
 * against every triangle; `Infinity` when it meets none.
 *
 * Reference: T. Moller and B. Trumbore, "Fast, minimum storage ray-triangle
 * intersection", Journal of Graphics Tools 2(1), 1997.
 *
 * @param positions The mesh's vertex positions, xyz triples.
 * @param indices The mesh's triangles, index triples.
 * @param origin The ray's start.
 * @param direction The ray's unit direction.
 */
export function castHumanSkinRay(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  origin: readonly [number, number, number],
  direction: readonly [number, number, number],
): number {
  const [ox, oy, oz] = origin;
  const [dx, dy, dz] = direction;
  let best: number = Infinity;
  for (let t: number = 0; t + 2 < indices.length; t += 3) {
    const a: number = 3 * indices[t]!;
    const b: number = 3 * indices[t + 1]!;
    const c: number = 3 * indices[t + 2]!;
    const ax: number = positions[a]!;
    const ay: number = positions[a + 1]!;
    const az: number = positions[a + 2]!;
    const e1x: number = positions[b]! - ax;
    const e1y: number = positions[b + 1]! - ay;
    const e1z: number = positions[b + 2]! - az;
    const e2x: number = positions[c]! - ax;
    const e2y: number = positions[c + 1]! - ay;
    const e2z: number = positions[c + 2]! - az;
    const px: number = dy * e2z - dz * e2y;
    const py: number = dz * e2x - dx * e2z;
    const pz: number = dx * e2y - dy * e2x;
    const det: number = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-18) continue;
    const inv: number = 1 / det;
    const tx: number = ox - ax;
    const ty: number = oy - ay;
    const tz: number = oz - az;
    const u: number = (tx * px + ty * py + tz * pz) * inv;
    if (u < 0 || u > 1) continue;
    const qx: number = ty * e1z - tz * e1y;
    const qy: number = tz * e1x - tx * e1z;
    const qz: number = tx * e1y - ty * e1x;
    const v: number = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < 0 || u + v > 1) continue;
    const distance: number = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (distance > 1e-9 && distance < best) best = distance;
  }
  return best;
}
