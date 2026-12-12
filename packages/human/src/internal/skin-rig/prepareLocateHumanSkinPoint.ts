import type {
  IAutoMovieHumanMaterialCoordinate,
  IAutoMovieHumanSkinPoint,
} from "@automovie/interface";

/**
 * Locate material coordinates on the skin. Prepare the immutable index
 * on the first query, as Three.js r180 Mesh.raycast prepares its bounding
 * sphere. Rendering and posing alone need neither a chart scan nor a sort.
 *
 * Each surface owner's chart lays its vertices out by station and phase.
 * A triangle across a port contributes only its edge or corner in that chart.
 * A sorted index of incident corners locates a vertex in logarithmic time.
 * A coordinate lies in the triangle whose chart holds it, at its barycentric
 * weights there, or, outside every triangle, at the chart's nearest point of
 * the nearest triangle (Ericson 2005, "Real-Time Collision Detection" 5.1.5,
 * closest point on a triangle). Phase is an angle, so each triangle's corners
 * and the coordinate are read within half a turn of the triangle's first
 * corner.
 *
 * @param mesh The skin's flat `[owner, station, phase]` per vertex, its
 *   owners' names by index and its triangles.
 * @returns The point a coordinate locates; it throws for an owner with no
 *   triangle.
 */
export function prepareLocateHumanSkinPoint(mesh: {
  coordinates: ArrayLike<number>;
  owners: readonly string[];
  indices: ArrayLike<number>;
}): (coord: IAutoMovieHumanMaterialCoordinate) => IAutoMovieHumanSkinPoint {
  let locate: ReturnType<typeof prepareLocateHumanSkinPoint> | undefined;
  return (coord: IAutoMovieHumanMaterialCoordinate): IAutoMovieHumanSkinPoint => {
    locate ??= indexMaterialTriangles(mesh);
    return locate(coord);
  };
}

/** Share one incident-corner index among all attachments on the skin. */
function indexMaterialTriangles(
  mesh: Parameters<typeof prepareLocateHumanSkinPoint>[0],
): ReturnType<typeof prepareLocateHumanSkinPoint> {
  const { coordinates, indices } = mesh;
  const triangles: number[][] = mesh.owners.map((): number[] => []);
  const incident: Int32Array = new Int32Array(coordinates.length / 3).fill(-1);
  for (let i: number = 0; i < indices.length; i += 3) {
    const a: number = coordinates[3 * indices[i]!]!;
    const b: number = coordinates[3 * indices[i + 1]!]!;
    const c: number = coordinates[3 * indices[i + 2]!]!;
    // Each owner's corners are consecutive in cyclic order. Index the
    // first one of each run, retaining the original winding.
    if (a === b && b === c) triangles[a]!.push(i);
    else {
      if (a !== c) triangles[a]!.push(i);
      if (b !== a) triangles[b]!.push(i + 1);
      if (c !== b) triangles[c]!.push(i + 2);
    }
    for (let k: number = i; k < i + 3; ++k) {
      const v: number = indices[k]!;
      if (incident[v] === -1) incident[v] = k;
    }
  }
  // Keep one incident corner per referenced vertex. The stable sort
  // breaks ties between identical material coordinates by vertex index.
  let count: number = 0;
  for (const corner of incident)
    if (corner !== -1) incident[count++] = corner;
  const corners: Int32Array = incident.subarray(0, count);
  function compare(corner: number, owner: number, station: number, phase: number): number {
    const at: number = 3 * indices[corner]!;
    return coordinates[at]! - owner || coordinates[at + 1]! - station || coordinates[at + 2]! - phase;
  }
  corners.sort((a: number, b: number): number => {
    const at: number = 3 * indices[b]!;
    return compare(a, coordinates[at]!, coordinates[at + 1]!, coordinates[at + 2]!);
  });
  const ownerIndex: Map<string, number> = new Map(
    mesh.owners.map((name: string, index: number): [string, number] => [name, index]),
  );
  const weights: [number, number, number] = [0, 0, 0];
  return (coord: IAutoMovieHumanMaterialCoordinate): IAutoMovieHumanSkinPoint => {
    const owner: number | undefined = ownerIndex.get(coord.owner);
    if (owner === undefined || triangles[owner]!.length === 0)
      throw new Error(
        `IAutoMovieHumanPreparedSkin.locate: no triangle of surface owner "${coord.owner}"`,
      );
    let lo: number = 0;
    let hi: number = count;
    while (lo < hi) {
      const mid: number = (lo + hi) >>> 1;
      if (compare(corners[mid]!, owner, coord.station, coord.phase) < 0) lo = mid + 1;
      else hi = mid;
    }
    if (lo < count && compare(corners[lo]!, owner, coord.station, coord.phase) === 0) {
      const k: number = corners[lo]!;
      const i: number = k - (k % 3);
      const unit: [number, number, number] = [0, 0, 0];
      unit[k - i] = 1;
      return { vertices: [indices[i]!, indices[i + 1]!, indices[i + 2]!], weights: unit };
    }
    let best: IAutoMovieHumanSkinPoint | null = null;
    let nearest: number = Infinity;
    for (const i of triangles[owner]!) {
      const a: number = indices[i]!;
      const b: number = indices[i % 3 === 2 ? i - 2 : i + 1]!;
      const c: number = indices[i % 3 === 0 ? i + 2 : i - 1]!;
      // Collapse the foreign corners onto the last point in this chart.
      // The closest-point edge tests then give them zero weight.
      const second: number = coordinates[3 * b] === owner ? b : a;
      const third: number = coordinates[3 * c] === owner ? c : second;
      const phase: number = coordinates[3 * a + 2]!;
      const ax: number = coordinates[3 * a + 1]!;
      const bx: number = coordinates[3 * second + 1]!;
      const cx: number = coordinates[3 * third + 1]!;
      const by: number = phase + wrap(coordinates[3 * second + 2]! - phase);
      const cy: number = phase + wrap(coordinates[3 * third + 2]! - phase);
      const px: number = coord.station;
      const py: number = phase + wrap(coord.phase - phase);
      closest(ax, phase, bx, by, cx, cy, px, py, weights);
      const dx: number = weights[0] * ax + weights[1] * bx + weights[2] * cx - px;
      const dy: number = weights[0] * phase + weights[1] * by + weights[2] * cy - py;
      const distance: number = dx * dx + dy * dy;
      if (distance < nearest) {
        nearest = distance;
        best = { vertices: [a, b, c], weights: [weights[0], weights[1], weights[2]] };
        if (distance === 0) break;
      }
    }
    return best!;
  };
}

/** An angle difference within half a turn. */
function wrap(angle: number): number {
  return angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));
}

/**
 * The barycentric weights of the point of triangle `abc` nearest `p`, by
 * Voronoi region (Ericson 2005, 5.1.5); a degenerate edge or face answers its
 * first corner.
 */
function closest(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  px: number,
  py: number,
  out: [number, number, number],
): void {
  const set = (u: number, v: number, w: number): void => {
    out[0] = u;
    out[1] = v;
    out[2] = w;
  };
  const abx: number = bx - ax;
  const aby: number = by - ay;
  const acx: number = cx - ax;
  const acy: number = cy - ay;
  const d1: number = abx * (px - ax) + aby * (py - ay);
  const d2: number = acx * (px - ax) + acy * (py - ay);
  if (d1 <= 0 && d2 <= 0) return set(1, 0, 0);
  const d3: number = abx * (px - bx) + aby * (py - by);
  const d4: number = acx * (px - bx) + acy * (py - by);
  if (d3 >= 0 && d4 <= d3) return set(0, 1, 0);
  const vc: number = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v: number = d1 - d3 > 0 ? d1 / (d1 - d3) : 0;
    return set(1 - v, v, 0);
  }
  const d5: number = abx * (px - cx) + aby * (py - cy);
  const d6: number = acx * (px - cx) + acy * (py - cy);
  if (d6 >= 0 && d5 <= d6) return set(0, 0, 1);
  const vb: number = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w: number = d2 - d6 > 0 ? d2 / (d2 - d6) : 0;
    return set(1 - w, 0, w);
  }
  const va: number = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const span: number = d4 - d3 + (d5 - d6);
    const w: number = span > 0 ? (d4 - d3) / span : 0;
    return set(0, 1 - w, w);
  }
  const total: number = va + vb + vc;
  if (!(total > 0)) return set(1, 0, 0);
  const v: number = vb / total;
  const w: number = vc / total;
  set(1 - v - w, v, w);
}
