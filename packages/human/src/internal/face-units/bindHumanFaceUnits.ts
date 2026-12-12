import type { IHumanFaceUnits } from "./IHumanFaceUnits";
import type { IHumanFaceUnitsBinding } from "./IHumanFaceUnitsBinding";
import type { IHumanFaceUnitsGrid } from "./IHumanFaceUnitsGrid";
import type { IHumanFaceUnitsPool } from "./IHumanFaceUnitsPool";
import type { IHumanFaceUnitsSubdivision } from "./IHumanFaceUnitsSubdivision";

/**
 * Bind each face vertex of a prepared skin to HM08's region warped onto it:
 * the vertex takes the modified Shepard interpolant, with Renka's QSHEP3D
 * weights, of HM08's subdivided surface (`subdivideHumanFaceUnits`) sampled
 * at 1 mm.
 *
 * Each subdivided quad is sampled on a grid of its bilinear parameters, fine
 * enough that no two samples lie more than 1 mm apart along an edge; a
 * sample's shift is its quad's interpolation of its corners' shifts. A vertex
 * takes its 32 closest samples, Renka's recommended count, weighted by
 * `((R - d) / (R d))^2` with `d` a sample's distance and `R` the 33rd's,
 * the weights normalized. A vertex lying on a sample takes the mean of the
 * samples there, so the subdivided surface bound to itself reproduces its own
 * shifts.
 *
 * Renka fixes each node's radius so that 32 nodes lie within it. A skin vertex
 * may lie millimetres off HM08's surface after the landmark spline, outside
 * every such radius, so here the radius is taken at the vertex. The 33rd
 * closest distance is continuous in the vertex's place, and a sample's weight
 * vanishes as it reaches that radius, so the binding varies continuously along
 * the skin.
 *
 * MPFB2's `EXTENDED_FACE` binds a proxy vertex to the closest of 20 polygons
 * instead. A proxy is modelled on the base mesh, but a person's face lies 1 to
 * 6 mm off HM08's after the landmarks: the closest polygon then switches
 * between surfaces that face each other, such as the walls of HM08's lid
 * crease, and its choice of corners switches inside a quad, and the carried
 * shifts tore F1's dense skin by up to 5 mm across a half-millimetre edge.
 *
 * A vertex whose samples no target moves stays unbound: every target would
 * leave it still. Each 4.5 mm cell gathers its candidate samples once for
 * every vertex in it, sorted by distance from the cell's centre, and a
 * vertex's scan stops where no farther sample can be among its closest.
 *
 * A vertex's class keeps the fissures closed to the binding, and a quad
 * admits what its region polygon admits. Beside the mouth's slit, a vertex
 * names its lip, and a polygon admits it only with a vertex on that lip's side
 * of the mouth (MPFB2's jaw weight under or at least one half). Beside an eye,
 * a vertex names its lid, and a polygon admits it unless its every lid vertex
 * belongs to the other lid (MPFB2's `orbicularis03` against
 * `orbicularis04`). The lips meet only at the commissures and the lids at the
 * canthi, so no binding crosses a fissure. Away from the fissures a vertex
 * names no side: the skin's and HM08's borders between the jaw's side and the
 * head's need not coincide, and a vertex held to its side of its own border
 * would bind past HM08's and tear from its neighbours.
 *
 * References: R. J. Renka, "Multivariate interpolation of large sets of
 * scattered data", ACM TOMS 14(2), 1988, and its Algorithm 661 (QSHEP3D),
 * read as an algorithm only; MakeHuman community, MPFB2 d9648f3,
 * `src/mpfb/entities/clothes/vertexmatch.py` (GPL-3, read as an algorithm
 * only).
 *
 * @param units HM08's region.
 * @param subdivision HM08's region warped and subdivided.
 * @param points The skin's positions, metres.
 * @param vertices The skin vertices to bind, ascending.
 * @param classes Per vertex to bind: bit 1 beside the mouth's slit, bit 2 then
 *   on the lower lip's side, bit 4 an upper lid, bit 8 a lower lid.
 * @returns The binding.
 */
export function bindHumanFaceUnits(
  units: IHumanFaceUnits,
  subdivision: IHumanFaceUnitsSubdivision,
  points: ArrayLike<number>,
  vertices: Int32Array,
  classes: Uint8Array,
): IHumanFaceUnitsBinding {
  const SPACING: number = 0.001;
  const NEIGHBOURS: number = 32;
  const TIE: number = 1e-18;

  // The subdivided vertices whose stencils reach a vertex some target moves.
  const movingVertex: Uint8Array = new Uint8Array(units.vertexCount);
  for (const target of units.targets)
    for (const v of target.indices) movingVertex[v] = 1;
  const {
    positions: warped,
    quads,
    parents,
    stencilStarts,
    stencilSources,
  } = subdivision;
  const moving: Uint8Array = new Uint8Array(subdivision.vertexCount);
  for (let v: number = 0; v < subdivision.vertexCount; ++v)
    for (let k: number = stencilStarts[v]!; k < stencilStarts[v + 1]!; ++k)
      if (movingVertex[stencilSources[k]!] === 1) {
        moving[v] = 1;
        break;
      }

  // Each region polygon's admissions: bit 1 a vertex on the head's side of
  // the mouth, 2 on the jaw's, 4 an upper lid's, 8 a lower lid's.
  const admissions: Map<number, number> = new Map();
  const admissionOf = (f: number): number => {
    const known: number | undefined = admissions.get(f);
    if (known !== undefined) return known;
    let mask: number = 0;
    for (
      let k: number = units.polygonStarts[f]!;
      k < units.polygonStarts[f + 1]!;
      ++k
    ) {
      const v: number = units.polygons[k]!;
      mask |= units.jaw[v]! >= 0.5 ? 2 : 1;
      if (units.upperLid[v]! > units.lowerLid[v]!) mask |= 4;
      if (units.lowerLid[v]! > units.upperLid[v]!) mask |= 8;
    }
    admissions.set(f, mask);
    return mask;
  };

  // Samples of every subdivided quad: place, admissions, whether a target
  // moves it, and four corners with weights.
  const places: number[] = [];
  const masks: number[] = [];
  const movers: number[] = [];
  const corners: number[] = [];
  const shares: number[] = [];
  const length = (a: number, b: number): number =>
    Math.hypot(
      warped[3 * a]! - warped[3 * b]!,
      warped[3 * a + 1]! - warped[3 * b + 1]!,
      warped[3 * a + 2]! - warped[3 * b + 2]!,
    );
  for (let q: number = 0; 4 * q < quads.length; ++q) {
    const quad: number[] = [0, 1, 2, 3].map(
      (c: number): number => quads[4 * q + c]!,
    );
    const mask: number = admissionOf(parents[q]!);
    const edges: number = Math.max(
      ...quad.map((v: number, c: number): number =>
        length(v, quad[(c + 1) % 4]!),
      ),
    );
    const n: number = Math.max(1, Math.ceil(edges / SPACING));
    for (let i: number = 0; i <= n; ++i)
      for (let j: number = 0; j <= n; ++j) {
        const u: number = i / n;
        const v: number = j / n;
        const w: number[] = [
          (1 - u) * (1 - v),
          u * (1 - v),
          u * v,
          (1 - u) * v,
        ];
        for (let a: number = 0; a < 3; ++a) {
          let x: number = 0;
          w.forEach((share: number, c: number): void => {
            if (share !== 0) x += share * warped[3 * quad[c]! + a]!;
          });
          places.push(x);
        }
        masks.push(mask);
        movers.push(
          quad.some(
            (corner: number, c: number): boolean =>
              w[c] !== 0 && moving[corner] === 1,
          )
            ? 1
            : 0,
        );
        quad.forEach((corner: number, c: number): void => {
          corners.push(corner);
          shares.push(w[c]!);
        });
      }
  }
  const sampleCount: number = masks.length;
  // A power of two above every sample's index, so a distance in nanometres
  // times it plus the index stays an exact float64 below 2^53 for any
  // distance under a metre.
  const sampleSpan: number = 2 ** Math.ceil(Math.log2(sampleCount + 1));
  if (1e9 * sampleSpan >= 2 ** 53)
    throw new Error(`Too many samples to key: ${sampleCount}`);
  const admitted = (c: number, a: number): boolean => {
    if ((c & 1) !== 0 && (a & ((c & 2) !== 0 ? 2 : 1)) === 0) return false;
    if ((c & 4) !== 0 && (a & 12) === 8) return false;
    if ((c & 8) !== 0 && (a & 12) === 4) return false;
    return true;
  };

  // Per class, a uniform grid of 4.5 mm cells over the samples it admits, each
  // cell's samples listed contiguously.
  const cell: number = 0.0045;
  const grids: Map<number, IHumanFaceUnitsGrid> = new Map();
  const gridOf = (c: number): IHumanFaceUnitsGrid => {
    const known: IHumanFaceUnitsGrid | undefined = grids.get(c);
    if (known !== undefined) return known;
    const members: number[] = [];
    for (let s: number = 0; s < sampleCount; ++s)
      if (admitted(c, masks[s]!)) members.push(s);
    const lo: number[] = [0, 1, 2].map((a: number): number =>
      members.reduce(
        (m: number, s: number): number => Math.min(m, places[3 * s + a]!),
        members.length === 0 ? 0 : Infinity,
      ),
    );
    const dims: number[] = [0, 1, 2].map((a: number): number =>
      members.reduce(
        (m: number, s: number): number =>
          Math.max(m, Math.floor((places[3 * s + a]! - lo[a]!) / cell) + 1),
        1,
      ),
    );
    const key = (s: number): number =>
      (Math.floor((places[3 * s]! - lo[0]!) / cell) * dims[1]! +
        Math.floor((places[3 * s + 1]! - lo[1]!) / cell)) *
        dims[2]! +
      Math.floor((places[3 * s + 2]! - lo[2]!) / cell);
    const starts: Int32Array = new Int32Array(
      dims[0]! * dims[1]! * dims[2]! + 1,
    );
    for (const s of members) ++starts[key(s) + 1]!;
    for (let k: number = 1; k < starts.length; ++k)
      starts[k]! += starts[k - 1]!;
    const items: Int32Array = new Int32Array(members.length);
    const next: Int32Array = starts.slice(0, -1);
    for (const s of members) items[next[key(s)]!++] = s;
    const grid: IHumanFaceUnitsGrid = {
      lo,
      dims,
      starts,
      items,
      pools: new Map(),
    };
    grids.set(c, grid);
    return grid;
  };

  // A point's 33 closest samples lie within r + 2h of its cell's centre, r
  // the centre's 33rd closest distance and h the cell's half diagonal: the
  // centre's 33 lie within r + h of the point. So each cell gathers that pool
  // once for every point inside it.
  const halfDiagonal: number = (cell * Math.sqrt(3)) / 2;

  // Every admitted sample within r + 2h of `p`, unsorted into the found
  // buffers, ring by ring of cells, the 33 closest distances so far in a
  // max-heap. Returns r + 2h, infinite when the class admits 32 samples or
  // fewer.
  let foundDistances: Float64Array = new Float64Array(1 << 12);
  let foundSamples: Int32Array = new Int32Array(1 << 12);
  let foundCount: number = 0;
  const heap: Float64Array = new Float64Array(NEIGHBOURS + 1);
  const gather = (grid: IHumanFaceUnitsGrid, p: readonly number[]): number => {
    const { lo, dims, starts, items } = grid;
    const [ci, cj, ck] = [0, 1, 2].map((a: number): number =>
      Math.min(dims[a]! - 1, Math.max(0, Math.floor((p[a]! - lo[a]!) / cell))),
    ) as [number, number, number];
    const visit = (i: number, j: number, k: number): void => {
      const key: number = (i * dims[1]! + j) * dims[2]! + k;
      for (let q: number = starts[key]!; q < starts[key + 1]!; ++q) {
        const s: number = items[q]!;
        const dx: number = places[3 * s]! - p[0]!;
        const dy: number = places[3 * s + 1]! - p[1]!;
        const dz: number = places[3 * s + 2]! - p[2]!;
        const d: number = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (foundCount === foundDistances.length) {
          const distances: Float64Array = new Float64Array(2 * foundCount);
          const samples: Int32Array = new Int32Array(2 * foundCount);
          distances.set(foundDistances);
          samples.set(foundSamples);
          foundDistances = distances;
          foundSamples = samples;
        }
        foundDistances[foundCount] = d;
        foundSamples[foundCount] = s;
        ++foundCount;
        if (size <= NEIGHBOURS) {
          let at: number = size++;
          heap[at] = d;
          while (at > 0) {
            const parent: number = (at - 1) >> 1;
            if (heap[parent]! >= heap[at]!) break;
            [heap[parent], heap[at]] = [heap[at]!, heap[parent]!];
            at = parent;
          }
        } else if (d < heap[0]!) {
          heap[0] = d;
          let at: number = 0;
          for (;;) {
            const l: number = 2 * at + 1;
            const r: number = l + 1;
            let most: number = at;
            if (l < size && heap[l]! > heap[most]!) most = l;
            if (r < size && heap[r]! > heap[most]!) most = r;
            if (most === at) break;
            [heap[most], heap[at]] = [heap[at]!, heap[most]!];
            at = most;
          }
        }
      }
    };
    const limit = (): number =>
      size > NEIGHBOURS ? heap[0]! + 2 * halfDiagonal : Infinity;
    foundCount = 0;
    let size: number = 0;
    const reach: number = Math.max(...dims);
    for (let ring: number = 0; ring <= reach; ++ring) {
      // Every cell not yet searched lies at least (ring - 1) cells away, a
      // point outside the grid farther still.
      if ((ring - 1) * cell > limit()) break;
      // The shell of cells `ring` away from the centre, within the grid.
      for (
        let i: number = Math.max(0, ci - ring);
        i <= Math.min(dims[0]! - 1, ci + ring);
        ++i
      )
        for (
          let j: number = Math.max(0, cj - ring);
          j <= Math.min(dims[1]! - 1, cj + ring);
          ++j
        )
          if (Math.abs(i - ci) === ring || Math.abs(j - cj) === ring)
            for (
              let k: number = Math.max(0, ck - ring);
              k <= Math.min(dims[2]! - 1, ck + ring);
              ++k
            )
              visit(i, j, k);
          else {
            if (ck - ring >= 0) visit(i, j, ck - ring);
            if (ring > 0 && ck + ring < dims[2]!) visit(i, j, ck + ring);
          }
    }
    return limit();
  };

  const pool = (
    grid: IHumanFaceUnitsGrid,
    p: readonly number[],
  ): IHumanFaceUnitsPool | null => {
    // The cell's integer coordinates, inside the grid or past its edge.
    const index: number[] = [0, 1, 2].map((a: number): number =>
      Math.floor((p[a]! - grid.lo[a]!) / cell),
    );
    const key: number =
      ((index[0]! + 4096) * 8192 + (index[1]! + 4096)) * 8192 +
      (index[2]! + 4096);
    const known: IHumanFaceUnitsPool | null | undefined = grid.pools.get(key);
    if (known !== undefined) return known;
    const centre: number[] = [0, 1, 2].map(
      (a: number): number => grid.lo[a]! + (index[a]! + 0.5) * cell,
    );
    const limit: number = gather(grid, centre);
    let kept: number = 0;
    let moves: boolean = false;
    for (let i: number = 0; i < foundCount; ++i)
      if (foundDistances[i]! <= limit) {
        ++kept;
        if (movers[foundSamples[i]!] === 1) moves = true;
      }
    if (kept <= NEIGHBOURS || !moves) {
      grid.pools.set(key, null);
      return null;
    }
    // Ascending by distance floored to the nanometre, then by sample, as one
    // float64 key each; a floored distance bounds the true one from below.
    const keys: Float64Array = new Float64Array(kept);
    kept = 0;
    for (let i: number = 0; i < foundCount; ++i)
      if (foundDistances[i]! <= limit)
        keys[kept++] =
          Math.floor(foundDistances[i]! * 1e9) * sampleSpan + foundSamples[i]!;
    keys.sort();
    const members: Int32Array = new Int32Array(kept);
    const distances: Float64Array = new Float64Array(kept);
    const local: Float64Array = new Float64Array(3 * kept);
    keys.forEach((k: number, i: number): void => {
      const sample: number = k % sampleSpan;
      members[i] = sample;
      distances[i] = (k - sample) / sampleSpan / 1e9;
      local[3 * i] = places[3 * sample]!;
      local[3 * i + 1] = places[3 * sample + 1]!;
      local[3 * i + 2] = places[3 * sample + 2]!;
    });
    const made: IHumanFaceUnitsPool = {
      centre,
      members,
      distances,
      places: local,
    };
    grid.pools.set(key, made);
    return made;
  };

  const count: number = vertices.length;
  const starts: Int32Array = new Int32Array(count + 1);
  const sources: number[] = [];
  const weights: number[] = [];
  // The 33 closest samples' squared distances and indices, ascending.
  const near: Float64Array = new Float64Array(NEIGHBOURS + 1);
  const nearest: Int32Array = new Int32Array(NEIGHBOURS + 1);
  const amounts: Float64Array = new Float64Array(subdivision.vertexCount);
  const touched: number[] = [];
  const add = (s: number, w: number): void => {
    if (w === 0) return;
    for (let q: number = 4 * s; q < 4 * s + 4; ++q) {
      const share: number = shares[q]!;
      if (share === 0) continue;
      const u: number = corners[q]!;
      if (amounts[u] === 0) touched.push(u);
      amounts[u] = amounts[u]! + w * share;
    }
  };
  const p: number[] = [0, 0, 0];
  for (let n: number = 0; n < count; ++n) {
    starts[n] = sources.length;
    const v: number = vertices[n]!;
    p[0] = points[3 * v]!;
    p[1] = points[3 * v + 1]!;
    p[2] = points[3 * v + 2]!;
    const candidates: IHumanFaceUnitsPool | null = pool(gridOf(classes[n]!), p);
    if (candidates === null) continue;
    const { centre, members, distances } = candidates;
    const local: Float64Array = candidates.places;
    // A sample lies at least its distance from the centre less the vertex's,
    // so the scan stops once that bound passes the 33rd closest so far.
    const offset: number = Math.hypot(
      p[0] - centre[0]!,
      p[1] - centre[1]!,
      p[2] - centre[2]!,
    );
    let kept: number = 0;
    let reach: number = Infinity;
    for (let i: number = 0; i < members.length; ++i) {
      if (distances[i]! - offset > reach) break;
      const s: number = members[i]!;
      const d: number =
        (local[3 * i]! - p[0]) ** 2 +
        (local[3 * i + 1]! - p[1]) ** 2 +
        (local[3 * i + 2]! - p[2]) ** 2;
      if (kept === NEIGHBOURS + 1 && d >= near[NEIGHBOURS]!) continue;
      let at: number = Math.min(kept, NEIGHBOURS);
      if (kept <= NEIGHBOURS) ++kept;
      while (
        at > 0 &&
        (near[at - 1]! > d || (near[at - 1] === d && nearest[at - 1]! > s))
      ) {
        near[at] = near[at - 1]!;
        nearest[at] = nearest[at - 1]!;
        --at;
      }
      near[at] = d;
      nearest[at] = s;
      if (kept === NEIGHBOURS + 1) reach = Math.sqrt(near[NEIGHBOURS]!);
    }
    if (near[0]! <= TIE) {
      // On HM08's surface: the samples there, all of one shift.
      let on: number = 0;
      while (on < NEIGHBOURS && near[on]! <= TIE) ++on;
      for (let q: number = 0; q < on; ++q) add(nearest[q]!, 1 / on);
    } else {
      const radius: number = Math.sqrt(near[NEIGHBOURS]!);
      let total: number = 0;
      for (let q: number = 0; q < NEIGHBOURS; ++q) {
        const d: number = Math.sqrt(near[q]!);
        const x: number = Math.max(0, radius - d) / (radius * d);
        total += x * x;
      }
      if (total > 0)
        for (let q: number = 0; q < NEIGHBOURS; ++q) {
          const d: number = Math.sqrt(near[q]!);
          const x: number = Math.max(0, radius - d) / (radius * d);
          add(nearest[q]!, (x * x) / total);
        }
      else {
        // Every sample as far as the 33rd: the closest ones alike.
        let tied: number = 0;
        while (tied < NEIGHBOURS && near[tied] === near[0]) ++tied;
        for (let q: number = 0; q < tied; ++q) add(nearest[q]!, 1 / tied);
      }
    }
    touched.sort((a: number, b: number): number => a - b);
    for (const u of touched) {
      sources.push(u);
      weights.push(amounts[u]!);
      amounts[u] = 0;
    }
    touched.length = 0;
  }
  starts[count] = sources.length;
  return {
    vertices,
    starts,
    sources: Int32Array.from(sources),
    weights: Float64Array.from(weights),
  };
}
