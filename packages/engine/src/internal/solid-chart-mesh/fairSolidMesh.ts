import type {
  AutoMovieVector3Tuple,
  IAutoMovieFairSolidMesh,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IFairSolidMeshCellsEntryItem } from "./IFairSolidMeshCellsEntryItem";
import type { IFairSolidMeshHeapEntry } from "./IFairSolidMeshHeapEntry";

export function fairSolidMesh(
  mesh: IAutoMovieSolidMesh.IMesh,
  regions: IAutoMovieFairSolidMesh.IRegions,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const count: number = mesh.positions.length / 3;
  if (regions.length === 0) return { success: true, value: 0 };
  let radius: number = 0;
  for (const region of regions) {
    if (
      region.vertices.length === 0 ||
      region.vertices.some((v: number): boolean => v < 0 || v >= count) ||
      region.radius <= 0
    )
      return refuseGeometry(
        "mesh",
        `fairAutoMovieSolidMesh: a region of radius ${region.radius} has no sources, a source that is no vertex, or no positive radius`,
        { path: "regions", value: region },
      );
    radius = Math.max(radius, region.radius);
  }
  function at(v: number): AutoMovieVector3Tuple {
    return [
      mesh.positions[3 * v]!,
      mesh.positions[3 * v + 1]!,
      mesh.positions[3 * v + 2]!,
    ];
  }

  // Only vertices within a generous ball of some source matter: a path shorter than the radius stays inside the ball of that radius, and
  // the two fixed rings lie within two edges more, which the ball's margin of three radii covers on any mesh whose edges near a region
  // are shorter than a radius. The sources are hashed in cells as wide as the largest reach, so each vertex reads 27 cells.
  const cell: number = 3 * radius;
  function key(p: readonly number[]): string {
    return p.map((x: number): number => Math.floor(x / cell)).join(",");
  }
  const cells: Map<string, IFairSolidMeshCellsEntryItem[]> = new Map();
  for (const region of regions)
    for (const v of region.vertices) {
      const p: AutoMovieVector3Tuple = at(v);
      const k: string = key(p);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k)!.push({ p, reach: 3 * region.radius });
    }
  function near(v: number): boolean {
    const p: AutoMovieVector3Tuple = at(v);
    const c: number[] = p.map((x: number): number => Math.floor(x / cell));
    for (let i: number = -1; i <= 1; ++i)
      for (let j: number = -1; j <= 1; ++j)
        for (let k: number = -1; k <= 1; ++k)
          for (const s of cells.get(`${c[0]! + i},${c[1]! + j},${c[2]! + k}`) ??
            [])
            if (
              Math.hypot(p[0] - s.p[0], p[1] - s.p[1], p[2] - s.p[2]) < s.reach
            )
              return true;
    return false;
  }

  // Coincident vertices read as one: each near vertex's representative is the first near vertex at its exact position.
  const representative: Map<number, number> = new Map();
  const members: Map<number, number[]> = new Map();
  const byPosition: Map<string, number> = new Map();
  for (let v: number = 0; v < count; ++v) {
    if (!near(v)) continue;
    const position: string = at(v).join(",");
    const first: number | undefined = byPosition.get(position);
    const r: number = first ?? v;
    if (first === undefined) {
      byPosition.set(position, v);
      members.set(v, []);
    }
    representative.set(v, r);
    members.get(r)!.push(v);
  }

  // Each representative's neighbours along the edges of the triangles whose three vertices are near.
  const neighbours: Map<number, Set<number>> = new Map();
  for (let t: number = 0; t < mesh.indices.length; t += 3) {
    const a: number | undefined = representative.get(mesh.indices[t]!);
    const b: number | undefined = representative.get(mesh.indices[t + 1]!);
    const c: number | undefined = representative.get(mesh.indices[t + 2]!);
    if (a === undefined || b === undefined || c === undefined)
      continue;
    if (a === b || b === c || c === a) continue;
    for (const { p, q } of [{ p: a, q: b }, { p: b, q: c }, { p: c, q: a }]) {
      if (!neighbours.has(p)) neighbours.set(p, new Set());
      if (!neighbours.has(q)) neighbours.set(q, new Set());
      neighbours.get(p)!.add(q);
      neighbours.get(q)!.add(p);
    }
  }
  function length(p: number, q: number): number {
    const x: AutoMovieVector3Tuple = at(p);
    const y: AutoMovieVector3Tuple = at(q);
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  }

  // Each region by Dijkstra's search along the edges from all its sources at once, on a binary heap of `[distance, vertex]`.
  const free: Set<number> = new Set();
  for (const region of regions) {
    const distance: Map<number, number> = new Map();
    const heap: IFairSolidMeshHeapEntry[] = [];
    function push(d: number, v: number): void {
      heap.push({ distance: d, vertex: v });
      for (let i: number = heap.length - 1; i > 0; ) {
        const parent: number = (i - 1) >> 1;
        if (heap[parent]!.distance <= heap[i]!.distance) break;
        [heap[parent], heap[i]] = [heap[i]!, heap[parent]!];
        i = parent;
      }
    }
    function pop(): IFairSolidMeshHeapEntry {
      const top: IFairSolidMeshHeapEntry = heap[0]!;
      const last: IFairSolidMeshHeapEntry = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        for (let i: number = 0; ; ) {
          const [l, r]: number[] = [2 * i + 1, 2 * i + 2];
          let least: number = i;
          if (l < heap.length && heap[l]!.distance < heap[least]!.distance) least = l;
          if (r < heap.length && heap[r]!.distance < heap[least]!.distance) least = r;
          if (least === i) break;
          [heap[least], heap[i]] = [heap[i]!, heap[least]!];
          i = least;
        }
      }
      return top;
    }
    for (const v of region.vertices) {
      const source: number = representative.get(v)!;
      distance.set(source, 0);
      push(0, source);
    }
    while (heap.length > 0) {
      const { distance: d, vertex: v } = pop();
      if (d > distance.get(v)!) continue;
      free.add(v);
      for (const w of neighbours.get(v) ?? []) {
        const next: number = d + length(v, w);
        if (next < region.radius && next < (distance.get(w) ?? Infinity)) {
          distance.set(w, next);
          push(next, w);
        }
      }
    }
  }

  // The two fixed rings: the first holds the fill's position at its rim, the second, with the first, its tangent plane there.
  function ring(inside: Set<number>): Set<number> {
    const out: Set<number> = new Set();
    for (const v of inside)
      for (const w of neighbours.get(v) ?? []) if (!inside.has(w)) out.add(w);
    return out;
  }
  const first: Set<number> = ring(free);
  const rows: Set<number> = new Set([...free, ...first]);
  const second: Set<number> = ring(rows);
  const local: Set<number> = new Set([...rows, ...second]);
  if (
    second.size === 0 ||
    [...rows].some((v: number): boolean => !neighbours.has(v))
  )
    return refuseGeometry(
      "mesh",
      "fairAutoMovieSolidMesh: a region covers its whole component, so no rim holds it",
      { path: "regions", value: regions },
    );

  // Dense local numbering: the regions' vertices first, then the first ring, then the second.
  const order: number[] = [...free, ...first, ...second];
  const index: Map<number, number> = new Map();
  order.forEach((v: number, i: number): void => { index.set(v, i); });
  const [nFree, nRows, nLocal]: number[] = [free.size, rows.size, local.size];

  // The umbrella's rows at the regions and their first ring: each vertex's neighbours along the mesh's edges, all weighted one.
  const start: Int32Array = new Int32Array(nRows + 1);
  const columns: number[] = [];
  for (let i: number = 0; i < nRows; ++i) {
    for (const w of neighbours.get(order[i]!)!) columns.push(index.get(w)!);
    start[i + 1] = columns.length;
  }
  const column: Int32Array = Int32Array.from(columns);

  // The energy's operator on a displacement zero off the regions, `U^T U` at their vertices with `U` read at the rows, and its
  // diagonal for a Jacobi preconditioner: the valence squared plus one for every neighbour that is a row.
  const z: Float64Array = new Float64Array(nLocal);
  function umbrella(x: Float64Array, i: number): number {
    let sum: number = -(start[i + 1]! - start[i]!) * x[i]!;
    for (let k: number = start[i]!; k < start[i + 1]!; ++k)
      sum += x[column[k]!]!;
    return sum;
  }
  function apply(x: Float64Array, out: Float64Array): void {
    for (let k: number = 0; k < nRows; ++k) z[k] = umbrella(x, k);
    for (let i: number = 0; i < nFree; ++i) out[i] = umbrella(z, i);
  }
  const diagonal: Float64Array = new Float64Array(nFree);
  for (let i: number = 0; i < nFree; ++i) {
    let d: number = (start[i + 1]! - start[i]!) ** 2;
    for (let k: number = start[i]!; k < start[i + 1]!; ++k)
      if (column[k]! < nRows) d += 1;
    diagonal[i] = d;
  }

  // Preconditioned conjugate gradients per coordinate on the displacement, from none, to a residual a ten-billionth of the first.
  const positions: Float64Array[] = [0, 1, 2].map(
    (axis: number): Float64Array =>
      Float64Array.from(order, (v: number): number => at(v)[axis]!),
  );
  const full: Float64Array = new Float64Array(nLocal);
  const gradient: Float64Array = new Float64Array(nLocal);
  const [r, s, p, q, d]: Float64Array[] = Array.from(
    { length: 5 },
    (): Float64Array => new Float64Array(nFree),
  );
  function dot(a: Float64Array, b: Float64Array): number {
    let sum: number = 0;
    for (let i: number = 0; i < nFree; ++i) sum += a[i]! * b[i]!;
    return sum;
  }
  for (const x of positions) {
    apply(x, gradient);
    d.fill(0);
    for (let i: number = 0; i < nFree; ++i) {
      r[i] = -gradient[i]!;
      s[i] = r[i]! / diagonal[i]!;
      p[i] = s[i]!;
    }
    let rs: number = dot(r, s);
    const goal: number = dot(r, r) * 1e-20;
    for (
      let iteration: number = 0;
      iteration < Math.max(50, nFree) && dot(r, r) > goal;
      ++iteration
    ) {
      full.fill(0);
      full.set(p);
      apply(full, q);
      const pq: number = dot(p, q);
      if (pq <= 0) break;
      const alpha: number = rs / pq;
      for (let i: number = 0; i < nFree; ++i) {
        d[i] = d[i]! + alpha * p[i]!;
        r[i] = r[i]! - alpha * q[i]!;
        s[i] = r[i]! / diagonal[i]!;
      }
      const next: number = dot(r, s);
      for (let i: number = 0; i < nFree; ++i)
        p[i] = s[i]! + (next / rs) * p[i]!;
      rs = next;
    }
    for (let i: number = 0; i < nFree; ++i) x[i] = x[i]! + d[i]!;
  }

  // Every coincident member of a moved representative takes its new position.
  for (let i: number = 0; i < nFree; ++i)
    for (const m of members.get(order[i]!)!)
      for (let axis: number = 0; axis < 3; ++axis)
        mesh.positions[3 * m + axis] = positions[axis]![i]!;
  return { success: true, value: nFree };
}
