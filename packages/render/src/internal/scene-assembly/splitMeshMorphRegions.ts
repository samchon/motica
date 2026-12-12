import type {
  IAutoMovieMesh,
  IAutoMovieMeshMorphTarget,
} from "@automovie/interface";
import type { IMorphRegion } from "./IMorphRegion";

/**
 * Split an indexed mesh into one static piece and one piece per morph region,
 * so each `three.js` geometry packs only its own targets into its morph
 * texture, as a glTF mesh of several primitives carries each target on every
 * primitive and one weight per target name across them.
 *
 * A region is a connected component of the graph whose nodes are targets and
 * whose edges join two targets that move a common vertex; its support is the
 * union of their moved vertices. A triangle with a vertex in a region's
 * support goes to that region, and a triangle touching two regions joins
 * them. The other triangles form the static piece, which carries no targets.
 * Pieces come static first, then regions in the order of their first target;
 * an empty static piece is left out. Contact separates the triangles it may
 * move from the fixed triangles of every piece.
 *
 * Every piece copies each of its vertices whole: position, normal (taken from
 * the whole mesh, area weighted there when absent, so no shading seam
 * appears), UV, colour, relief weight, skin binding and physical vertex
 * identity. Each region piece carries each target of its region, restricted
 * to the piece's vertices, under the same name and driver. A mesh without
 * indices or without either morphs or contact, or whose triangles form one
 * piece, returns itself alone.
 *
 * For V vertices, F triangles, M targets of which T are dense, N sparse
 * entries and P contact pairs, the scans cost O(V + F + M + T V + N + P)
 * plus disjoint-set operations and sorting each moving piece's vertices.
 * Each region feeds at most two pieces. A dense target copies each piece's
 * kept vertices. A sparse target shares its delta arrays when fully retained
 * and copies only surviving entries otherwise. GPU expansion happens later.
 */
export function splitMeshMorphRegions(mesh: IAutoMovieMesh): IMorphRegion[] {
  const targets: readonly IAutoMovieMeshMorphTarget[] = mesh.targets ?? [];
  if (
    mesh.indices === null ||
    (targets.length === 0 && mesh.contact === undefined)
  )
    return [mesh];
  const indices: readonly number[] = mesh.indices;
  const vertexCount: number = mesh.positions.length / 3;
  const triangleCount: number = indices.length / 3;

  // Targets meeting at a vertex, or on a triangle, share a region.
  const parent: Int32Array = Int32Array.from(
    { length: targets.length },
    (_: unknown, t: number): number => t,
  );
  const find = (t: number): number => {
    while (parent[t] !== t) {
      parent[t] = parent[parent[t]!]!;
      t = parent[t]!;
    }
    return t;
  };
  const join = (a: number, b: number): void => {
    const ra: number = find(a);
    const rb: number = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  const owner: Int32Array = new Int32Array(vertexCount).fill(-1);
  targets.forEach((target: IAutoMovieMeshMorphTarget, t: number): void =>
    forEachMoved(target, vertexCount, (v: number): void => {
      if (owner[v] === -1) owner[v] = t;
      else join(owner[v]!, t);
    }),
  );
  for (let f: number = 0; f < triangleCount; ++f) {
    let first: number = -1;
    for (let k: number = 0; k < 3; ++k) {
      const t: number = owner[indices[3 * f + k]!]!;
      if (t === -1) continue;
      if (first === -1) first = t;
      else join(first, t);
    }
  }

  // Piece 0 is static; region r is piece r + 1, numbered by its first target.
  const regionOfRoot: Int32Array = new Int32Array(targets.length).fill(-1);
  // Group by final representative once, as in NetworkX UnionFind.to_sets.
  // Preserve source order within each group for the render weight indices.
  // https://github.com/networkx/networkx/blob/4fa222d2fb157e1b7f8c753c9f92e5907d1ddeb4/networkx/utils/union_find.py#L66-L82
  const regions: IAutoMovieMeshMorphTarget[][] = [];
  for (let t: number = 0; t < targets.length; ++t) {
    const root: number = find(t);
    if (regionOfRoot[root] === -1) {
      regionOfRoot[root] = regions.length;
      regions.push([]);
    }
    regions[regionOfRoot[root]!]!.push(targets[t]!);
  }
  // Treat contact as a second support bit. It must never connect otherwise
  // disjoint regions into a single texture covering every expression.
  const active: Set<number> = new Set(mesh.contact?.pairs.flat());
  const offset: number = regions.length + 1;
  const pieceCount: number = active.size === 0 ? offset : 2 * offset;
  const pieceOfTriangle: Int32Array = new Int32Array(triangleCount);
  const start: Int32Array = new Int32Array(pieceCount + 1);
  for (let f: number = 0; f < triangleCount; ++f) {
    let piece: number = 0;
    for (let k: number = 0; k < 3 && piece === 0; ++k) {
      const t: number = owner[indices[3 * f + k]!]!;
      if (t !== -1) piece = 1 + regionOfRoot[find(t)]!;
    }
    if (mesh.contact !== undefined)
      for (let k: number = 0; k < 3; ++k) {
        if (!active.has(mesh.contact.vertexRegions[indices[3 * f + k]!]!))
          continue;
        piece += offset;
        break;
      }
    pieceOfTriangle[f] = piece;
    ++start[piece + 1];
  }
  let occupied: number = 0;
  for (let p: number = 0; p < pieceCount; ++p) {
    if (start[p + 1] !== 0) ++occupied;
    start[p + 1] = start[p + 1]! + start[p]!;
  }
  if (occupied <= 1) return [mesh];
  const order: Int32Array = new Int32Array(triangleCount);
  const fill: Int32Array = start.slice(0, pieceCount);
  for (let f: number = 0; f < triangleCount; ++f)
    order[fill[pieceOfTriangle[f]!]!++] = f;

  const normals: readonly number[] = mesh.normals ?? areaWeightedNormals(mesh);
  const local: Int32Array = new Int32Array(vertexCount).fill(-1);
  const pieces: IMorphRegion[] = [];
  for (let piece: number = 0; piece < pieceCount; ++piece) {
    if (start[piece] === start[piece + 1]) continue;
    const kept: number[] = [];
    const pieceIndices: number[] = new Array<number>(
      3 * (start[piece + 1]! - start[piece]!),
    );
    for (let at: number = start[piece]!; at < start[piece + 1]!; ++at) {
      const f: number = order[at]!;
      for (let k: number = 0; k < 3; ++k) {
        const v: number = indices[3 * f + k]!;
        if (local[v] === -1) {
          local[v] = kept.length;
          kept.push(v);
        }
      }
    }
    // Order a moving piece by source index so a sparse accessor stays
    // increasing without reordering or duplicating either delta buffer.
    if (piece % offset !== 0) {
      kept.sort((a: number, b: number): number => a - b);
      kept.forEach((v: number, i: number): void => {
        local[v] = i;
      });
    }
    let corner: number = 0;
    for (let at: number = start[piece]!; at < start[piece + 1]!; ++at) {
      const face: number = order[at]!;
      for (let i: number = 0; i < 3; ++i)
        pieceIndices[corner++] = local[indices[3 * face + i]!]!;
    }
    const pieceTargets: IAutoMovieMeshMorphTarget[] = [];
    if (piece % offset !== 0)
      for (const target of regions[(piece % offset) - 1]!)
        pieceTargets.push(restrictTarget(target, local, kept));
    pieces.push(gatherPiece(mesh, normals, kept, pieceIndices, pieceTargets));
    for (const v of kept) local[v] = -1;
  }
  return pieces;
}

function gatherPiece(
  mesh: IAutoMovieMesh,
  normals: readonly number[],
  kept: readonly number[],
  indices: number[],
  targets: IAutoMovieMeshMorphTarget[],
): IMorphRegion {
  const piece: IMorphRegion = {
    sourceVertices: Int32Array.from(kept),
    positions: gather(mesh.positions, kept, 3),
    normals: gather(normals, kept, 3),
    uvs: mesh.uvs === null ? null : gather(mesh.uvs, kept, 2),
    indices,
    skin:
      mesh.skin === null
        ? null
        : {
            ...mesh.skin,
            boneIndices: gather(mesh.skin.boneIndices, kept, 4),
            weights: gather(mesh.skin.weights, kept, 4),
          },
  };
  if (mesh.colors !== undefined) piece.colors = gather(mesh.colors, kept, 3);
  if (mesh.reliefWeights !== undefined)
    piece.reliefWeights = gather(mesh.reliefWeights, kept, 1);
  if (mesh.physicalVertices !== undefined) {
    const vertices: readonly (number | null)[] = mesh.physicalVertices.vertices;
    piece.physicalVertices = {
      sources: mesh.physicalVertices.sources,
      vertices: kept.map((v: number): number | null => vertices[v] ?? null),
    };
  }
  if (targets.length !== 0) piece.targets = targets;
  return piece;
}

function forEachMoved(
  target: IAutoMovieMeshMorphTarget,
  vertexCount: number,
  visit: (v: number) => void,
): void {
  const vertices: readonly number[] | null = target.indices ?? null;
  const count: number = vertices === null ? vertexCount : vertices.length;
  for (let k: number = 0; k < count; ++k) {
    let moved: boolean = false;
    for (let a: number = 0; a < 3 && !moved; ++a)
      moved =
        target.positions[3 * k + a] !== 0 ||
        (target.normals !== null && target.normals[3 * k + a] !== 0);
    if (moved) visit(vertices === null ? k : vertices[k]!);
  }
}

function restrictTarget(
  target: IAutoMovieMeshMorphTarget,
  local: Int32Array,
  kept: readonly number[],
): IAutoMovieMeshMorphTarget {
  const source: readonly number[] | null = target.indices ?? null;
  if (source === null)
    return {
      ...target,
      positions: gather(target.positions, kept, 3),
      normals: target.normals === null ? null : gather(target.normals, kept, 3),
    };
  const indices: number[] = [];
  for (const v of source) if (local[v] !== -1) indices.push(local[v]!);
  if (indices.length === source.length) return { ...target, indices };
  // A contact boundary may divide one static morph across both pieces.
  const entries: number[] = [];
  source.forEach((v: number, k: number): void => {
    if (local[v] !== -1) entries.push(k);
  });
  return {
    ...target,
    indices,
    positions: gather(target.positions, entries, 3),
    normals:
      target.normals === null ? null : gather(target.normals, entries, 3),
  };
}

function gather(
  source: readonly number[],
  kept: readonly number[],
  size: number,
): number[] {
  const out: number[] = new Array<number>(kept.length * size);
  kept.forEach((v: number, i: number): void => {
    for (let a: number = 0; a < size; ++a)
      out[i * size + a] = source[v * size + a]!;
  });
  return out;
}

/**
 * Unit vertex normals summed from unnormalized triangle normals, as `three.js`
 * `BufferGeometry.computeVertexNormals` gives an indexed geometry.
 */
function areaWeightedNormals(mesh: IAutoMovieMesh): number[] {
  const p: readonly number[] = mesh.positions;
  const indices: readonly number[] = mesh.indices!;
  const sum: Float64Array = new Float64Array(p.length);
  for (let i: number = 0; i < indices.length; i += 3) {
    const a: number = 3 * indices[i]!;
    const b: number = 3 * indices[i + 1]!;
    const c: number = 3 * indices[i + 2]!;
    const ex: number = p[c]! - p[b]!;
    const ey: number = p[c + 1]! - p[b + 1]!;
    const ez: number = p[c + 2]! - p[b + 2]!;
    const fx: number = p[a]! - p[b]!;
    const fy: number = p[a + 1]! - p[b + 1]!;
    const fz: number = p[a + 2]! - p[b + 2]!;
    const nx: number = ey * fz - ez * fy;
    const ny: number = ez * fx - ex * fz;
    const nz: number = ex * fy - ey * fx;
    for (const v of [a, b, c]) {
      sum[v] = sum[v]! + nx;
      sum[v + 1] = sum[v + 1]! + ny;
      sum[v + 2] = sum[v + 2]! + nz;
    }
  }
  const out: number[] = new Array<number>(p.length);
  for (let v: number = 0; v < p.length; v += 3) {
    const length: number = Math.hypot(sum[v]!, sum[v + 1]!, sum[v + 2]!) || 1;
    out[v] = sum[v]! / length;
    out[v + 1] = sum[v + 1]! / length;
    out[v + 2] = sum[v + 2]! / length;
  }
  return out;
}
