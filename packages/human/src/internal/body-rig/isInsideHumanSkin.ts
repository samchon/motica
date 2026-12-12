/**
 * Count crossings of the positive (1,1,1) ray through a closed skin.
 *
 * Shear the ray onto X and use projected edge functions as in Woop,
 * Benthin and Wald, Watertight Ray/Triangle Intersection, JCGT 2013,
 * section 2 (https://jcgt.org/published/0002/01/05/paper.pdf). Parity
 * requires a single owner for a shared edge. Use the half-open raster
 * rule on consistently oriented projections, including at a vertex.
 */
export function isInsideHumanSkin(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  point: readonly [number, number, number],
): boolean {
  const [ox, oy, oz] = point;
  let inside: boolean = false;
  for (let t: number = 0; t < indices.length; t += 3) {
    const a: number = 3 * indices[t]!;
    const b: number = 3 * indices[t + 1]!;
    const c: number = 3 * indices[t + 2]!;
    const ax: number = positions[a]! - ox;
    const bx: number = positions[b]! - ox;
    const cx: number = positions[c]! - ox;
    if (ax <= 0 && bx <= 0 && cx <= 0) continue;
    const ay: number = positions[a + 1]! - oy - ax;
    const by: number = positions[b + 1]! - oy - bx;
    const cy: number = positions[c + 1]! - oy - cx;
    if ((ay > 0 && by > 0 && cy > 0) || (ay < 0 && by < 0 && cy < 0)) continue;
    const az: number = positions[a + 2]! - oz - ax;
    const bz: number = positions[b + 2]! - oz - bx;
    const cz: number = positions[c + 2]! - oz - cx;
    const u: number = by * cz - bz * cy;
    const v: number = cy * az - cz * ay;
    const w: number = ay * bz - az * by;
    const orientation: number = Math.sign(u + v + w);
    if (orientation === 0) continue;
    if (u * orientation < 0 || v * orientation < 0 || w * orientation < 0) continue;
    if (u === 0 && (bz === cz ? cy - by : bz - cz) * orientation <= 0) continue;
    if (v === 0 && (cz === az ? ay - cy : cz - az) * orientation <= 0) continue;
    if (w === 0 && (az === bz ? by - ay : az - bz) * orientation <= 0) continue;
    if ((u * ax + v * bx + w * cx) * orientation > 0) inside = !inside;
  }
  return inside;
}
