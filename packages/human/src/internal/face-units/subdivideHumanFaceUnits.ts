import type { IHumanFaceUnits } from "./IHumanFaceUnits";
import type { IHumanFaceUnitsSubdivision } from "./IHumanFaceUnitsSubdivision";

/**
 * Subdivide HM08's sampled region by Catmull-Clark, so that a target's shifts
 * read on it vary smoothly across HM08's polygon edges.
 *
 * MakeHuman shows HM08 and its targets through a subdivided proxy, and on
 * HM08's own coarse polygons a shift read bilinearly turns at every edge. A
 * skin many times denser shades each such turn as a crease: beside F1's mouth,
 * 56 % of a smile's sharpest bends lay within half a millimetre of a warped
 * HM08 edge, against 6 % of the skin there. Catmull-Clark's limit surface is
 * smooth except at extraordinary vertices, and each level halves the edges
 * along which the remaining turns lie.
 *
 * The region is every polygon with a vertex outside HM08's oral cavity. An
 * edge with one polygon in it, the region's outer border, the eyes' openings
 * and the mouth's rim, is a boundary: its edge point is its midpoint, a vertex
 * on two such edges takes `(6 P + B1 + B2) / 8` of them and one on more stays
 * put. So a boundary curve depends only on its own vertices, and neither lip
 * nor lid reads the other's polygons. An interior edge point averages its
 * ends and its two face points, and an interior vertex of valence `n` moves to
 * `(Q + 2 R + (n - 3) P) / n` with `Q` its faces' points and `R` its edges'
 * midpoints.
 *
 * Every subdivided vertex is a fixed combination, its stencil, of the region's
 * vertices, and its place is the stencil applied to the warped region.
 *
 * References: E. Catmull and J. Clark, "Recursively generated B-spline
 * surfaces on arbitrary topological meshes", Computer-Aided Design 10(6),
 * 1978; boundary rules after H. Hoppe et al., "Piecewise smooth surface
 * reconstruction", SIGGRAPH 1994.
 *
 * @param units HM08's region.
 * @param warped HM08's region positions after the thin-plate spline, three
 *   per region vertex.
 * @param levels The number of subdivisions.
 * @returns The subdivided region.
 */
export function subdivideHumanFaceUnits(
  units: IHumanFaceUnits,
  warped: Float64Array,
  levels: number,
): IHumanFaceUnitsSubdivision {
  // The sampled polygons, and their vertices renumbered from zero.
  const accumulator: Float64Array = new Float64Array(units.vertexCount);
  const touched: number[] = [];
  let stencils: [Int32Array, Float64Array][] = [];
  const renumbered: Map<number, number> = new Map();
  let faces: number[][] = [];
  let parents: number[] = [];
  for (let f: number = 0; f + 1 < units.polygonStarts.length; ++f) {
    const polygon: number[] = Array.from(
      units.polygons.subarray(
        units.polygonStarts[f]!,
        units.polygonStarts[f + 1]!,
      ),
    );
    if (polygon.length < 3 || polygon.length > 4)
      throw new Error(`HM08 polygon ${f} has ${polygon.length} corners`);
    if (polygon.every((u: number): boolean => (units.flags[u]! & 3) !== 0))
      continue;
    faces.push(
      polygon.map((u: number): number => {
        let at: number | undefined = renumbered.get(u);
        if (at === undefined) {
          at = stencils.length;
          renumbered.set(u, at);
          stencils.push([Int32Array.of(u), Float64Array.of(1)]);
        }
        return at;
      }),
    );
    parents.push(f);
  }

  // A weighted sum of stencils, its entries ascending by region vertex.
  const combine = (
    parts: readonly (readonly [[Int32Array, Float64Array], number])[],
  ): [Int32Array, Float64Array] => {
    for (const [[sources, weights], share] of parts)
      sources.forEach((u: number, k: number): void => {
        if (accumulator[u] === 0) touched.push(u);
        accumulator[u] = accumulator[u]! + share * weights[k]!;
      });
    touched.sort((a: number, b: number): number => a - b);
    const out: [Int32Array, Float64Array] = [
      Int32Array.from(touched),
      Float64Array.from(touched, (u: number): number => accumulator[u]!),
    ];
    for (const u of touched) accumulator[u] = 0;
    touched.length = 0;
    return out;
  };

  for (let level: number = 0; level < levels; ++level) {
    const count: number = stencils.length;
    const facePoints: [Int32Array, Float64Array][] = faces.map(
      (face: number[]): [Int32Array, Float64Array] =>
        combine(
          face.map((v: number): [[Int32Array, Float64Array], number] => [
            stencils[v]!,
            1 / face.length,
          ]),
        ),
    );

    // Edges by key, each with its polygons; each vertex's edges and polygons.
    const edgeOf: Map<number, number> = new Map();
    const edgeEnds: [number, number][] = [];
    const edgeFaces: number[][] = [];
    const vertexEdges: number[][] = Array.from(
      { length: count },
      (): number[] => [],
    );
    const vertexFaces: number[][] = Array.from(
      { length: count },
      (): number[] => [],
    );
    faces.forEach((face: number[], f: number): void =>
      face.forEach((a: number, q: number): void => {
        vertexFaces[a]!.push(f);
        const b: number = face[(q + 1) % face.length]!;
        const key: number = a < b ? a * count + b : b * count + a;
        let e: number | undefined = edgeOf.get(key);
        if (e === undefined) {
          e = edgeEnds.length;
          edgeOf.set(key, e);
          edgeEnds.push([a, b]);
          edgeFaces.push([]);
          vertexEdges[a]!.push(e);
          vertexEdges[b]!.push(e);
        }
        edgeFaces[e]!.push(f);
      }),
    );
    const boundary = (e: number): boolean => edgeFaces[e]!.length !== 2;

    const edgePoints: [Int32Array, Float64Array][] = edgeEnds.map(
      ([a, b]: [number, number], e: number): [Int32Array, Float64Array] =>
        boundary(e)
          ? combine([
              [stencils[a]!, 0.5],
              [stencils[b]!, 0.5],
            ])
          : combine([
              [stencils[a]!, 0.25],
              [stencils[b]!, 0.25],
              [facePoints[edgeFaces[e]![0]!]!, 0.25],
              [facePoints[edgeFaces[e]![1]!]!, 0.25],
            ]),
    );
    const vertexPoints: [Int32Array, Float64Array][] = stencils.map(
      (
        own: [Int32Array, Float64Array],
        v: number,
      ): [Int32Array, Float64Array] => {
        const other = (e: number): number =>
          edgeEnds[e]![0] === v ? edgeEnds[e]![1] : edgeEnds[e]![0];
        const rims: number[] = vertexEdges[v]!.filter(boundary).map(other);
        if (rims.length === 2)
          return combine([
            [own, 0.75],
            [stencils[rims[0]!]!, 0.125],
            [stencils[rims[1]!]!, 0.125],
          ]);
        if (rims.length > 0) return own;
        const n: number = vertexEdges[v]!.length;
        const m: number = vertexFaces[v]!.length;
        return combine([
          [own, (n - 2) / n],
          ...vertexEdges[v]!.map(
            (e: number): [[Int32Array, Float64Array], number] => [
              stencils[other(e)]!,
              1 / (n * n),
            ],
          ),
          ...vertexFaces[v]!.map(
            (f: number): [[Int32Array, Float64Array], number] => [
              facePoints[f]!,
              1 / (n * m),
            ],
          ),
        ]);
      },
    );

    // Each polygon of k corners becomes k quads: corner, next edge, face,
    // previous edge, in the polygon's turning order.
    const edgeBase: number = count;
    const faceBase: number = count + edgeEnds.length;
    const edgeBetween = (a: number, b: number): number =>
      edgeBase + edgeOf.get(a < b ? a * count + b : b * count + a)!;
    const nextFaces: number[][] = [];
    const nextParents: number[] = [];
    faces.forEach((face: number[], f: number): void =>
      face.forEach((a: number, q: number): void => {
        const b: number = face[(q + 1) % face.length]!;
        const z: number = face[(q + face.length - 1) % face.length]!;
        nextFaces.push([a, edgeBetween(a, b), faceBase + f, edgeBetween(z, a)]);
        nextParents.push(parents[f]!);
      }),
    );
    stencils = [...vertexPoints, ...edgePoints, ...facePoints];
    faces = nextFaces;
    parents = nextParents;
  }

  // Flatten, and place each vertex by its stencil.
  const vertexCount: number = stencils.length;
  const stencilStarts: Int32Array = new Int32Array(vertexCount + 1);
  stencils.forEach(([sources]: [Int32Array, Float64Array], v: number): void => {
    stencilStarts[v + 1] = stencilStarts[v]! + sources.length;
  });
  const stencilSources: Int32Array = new Int32Array(
    stencilStarts[vertexCount]!,
  );
  const stencilWeights: Float64Array = new Float64Array(
    stencilStarts[vertexCount]!,
  );
  const positions: Float64Array = new Float64Array(3 * vertexCount);
  stencils.forEach(
    ([sources, weights]: [Int32Array, Float64Array], v: number): void => {
      stencilSources.set(sources, stencilStarts[v]!);
      stencilWeights.set(weights, stencilStarts[v]!);
      sources.forEach((u: number, k: number): void => {
        for (let a: number = 0; a < 3; ++a)
          positions[3 * v + a]! += weights[k]! * warped[3 * u + a]!;
      });
    },
  );
  return {
    vertexCount,
    positions,
    quads: Int32Array.from(faces.flat()),
    parents: Int32Array.from(parents),
    stencilStarts,
    stencilSources,
    stencilWeights,
  };
}
