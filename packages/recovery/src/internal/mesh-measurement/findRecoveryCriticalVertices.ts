import {
  AutoMovieEngineSolidVector,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieMeshCriticalVertex,
  IAutoMovieRecoveryIndexedMesh,
} from "@automovie/interface";

/**
 * Classify critical vertices of a piecewise-linear height function.
 *
 * A vertex is classified by its connected lower and upper links (Bremer et
 * al. 2004, sections II.C and III.A). Equal heights are ordered by a private
 * symbolic address order, without perturbing physical coordinates. A strict
 * regular boundary fan is regular, not an event: a connected simple path,
 * qualified incident faces and radial edge incidence, no tied neighbour
 * height, connected nonempty lower and upper links and opposite boundary-end
 * signs (Turner, Robins and Morgan 2024, Definition 4.6). That condition is a
 * sufficient local half-disk chart, not an embedding certificate.
 *
 * @param skin The indexed mesh with its canonical addresses.
 * @param axis The height direction, used when no scalar heights are given.
 * @param scalarHeights One height per vertex, in place of the axis.
 * @returns The critical vertices; a manifold flag marks a link of one cycle,
 *   and every other link stays an unresolved observation.
 * @throws For a zero axis, heights or canonical addresses that do not align
 *   with the vertices, and an address out of range.
 * @see https://web.cs.ucdavis.edu/~hamann/BremerEdelsbrunnerHamannPascucci2004TVCG.pdf
 * @see https://doi.org/10.1007/s41468-024-00175-8
 */
export function findRecoveryCriticalVertices(
  skin: IAutoMovieRecoveryIndexedMesh,
  axis: AutoMovieVector3Tuple | undefined = [0, 1, 0],
  scalarHeights?: readonly number[] | undefined,
): IAutoMovieMeshCriticalVertex[] {
  const direction: AutoMovieVector3Tuple = AutoMovieEngineVector3.normalizeTuple(
    axis,
  );
  if (AutoMovieEngineSolidVector.dot(direction, direction) === 0)
    throw new Error("Critical height axis is zero");
  if (scalarHeights && scalarHeights.length !== skin.vertices.length)
    throw new Error("PL scalar chart must align with source vertices");
  const heights: readonly number[] =
    scalarHeights ??
    skin.vertices.map((point: AutoMovieVector3Tuple): number =>
      AutoMovieEngineSolidVector.dot(point, direction),
    );
  const invalidStars: Set<number> = new Set();
  const invalidAliases: Set<number> = new Set();
  const faces: Set<string> = new Set();
  const radialEdges: Map<string, ICriticalRadialEdgesEntry> = new Map();
  function edgeKey(a: number, b: number): string {
    return a < b ? `${a},${b}` : `${b},${a}`;
  }
  if (skin.canon.length !== skin.vertices.length)
    throw new Error(
      "Critical classification needs aligned canonical addresses",
    );
  for (let i: number = 0; i < skin.vertices.length; i++) {
    const canonical: number = skin.canon[i]!;
    if (canonical < 0 || canonical >= skin.vertices.length)
      throw new Error(
        "Critical classification needs positions and scalar heights",
      );
    if (
      skin.canon[canonical] !== canonical ||
      heights[i] !== heights[canonical] ||
      skin.vertices[i]!.some(
        (x: number, k: number): boolean => x !== skin.vertices[canonical]![k],
      )
    )
      invalidAliases.add(canonical);
  }
  const links: Map<number, Map<number, Set<number>>> = new Map();
  function edge(vertex: number, a: number, b: number): void {
    if (!links.has(vertex)) links.set(vertex, new Map());
    const link: Map<number, Set<number>> = links.get(vertex)!;
    if (!link.has(a)) link.set(a, new Set());
    if (!link.has(b)) link.set(b, new Set());
    link.get(a)!.add(b);
    link.get(b)!.add(a);
  }
  for (const triangle of skin.triangles) {
    if (
      triangle.some(
        (i: number): boolean => i < 0 || i >= skin.vertices.length,
      )
    )
      throw new Error(
        "Critical classification needs valid source face addresses",
      );
    const t: number[] = triangle.map((i: number): number => skin.canon[i]);
    const id: string = [...t]
      .sort((a: number, b: number): number => a - b)
      .join(",");
    const a: AutoMovieVector3Tuple = skin.vertices[t[0]]!,
      b: AutoMovieVector3Tuple = skin.vertices[t[1]]!,
      c: AutoMovieVector3Tuple = skin.vertices[t[2]]!;
    const u: number[] = b.map((x: number, i: number): number => x - a[i]!);
    const v: number[] = c.map((x: number, i: number): number => x - a[i]!);
    const area: number = Math.hypot(
      u[1]! * v[2]! - u[2]! * v[1]!,
      u[2]! * v[0]! - u[0]! * v[2]!,
      u[0]! * v[1]! - u[1]! * v[0]!,
    );
    // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
    if (
      new Set(t).size !== 3 ||
      faces.has(id) ||
      area <= 0 ||
      area === Infinity
    )
      for (const vertex of t) invalidStars.add(vertex);
    faces.add(id);
    // Count source uses before Set-based links can erase duplicate or collapsed incidence.
    for (let k: number = 0; k < 3; k++) {
      const p: number = t[k]!,
        q: number = t[(k + 1) % 3]!;
      const key: string = edgeKey(p, q);
      if (!radialEdges.has(key))
        radialEdges.set(key, { uses: 0, orientation: 0 });
      const incident: ICriticalIncident = radialEdges.get(key)!;
      incident.uses++;
      incident.orientation += p < q ? 1 : p > q ? -1 : 0;
    }
    if (new Set(t).size !== 3) continue;
    for (let k: number = 0; k < 3; k++)
      edge(t[k], t[(k + 1) % 3], t[(k + 2) % 3]);
  }
  const events: IAutoMovieMeshCriticalVertex[] = [];
  for (const [vertex, link] of links) {
    const level: number = heights[vertex];
    function below(other: number): boolean {
      return (
        heights[other] < level || (heights[other] === level && other < vertex)
      );
    }
    function components(lower: boolean): number {
      const seen: Set<number> = new Set();
      let count: number = 0;
      for (const start of link.keys()) {
        if (seen.has(start) || below(start) !== lower) continue;
        count++;
        seen.add(start);
        const queue: number[] = [start];
        for (let k: number = 0; k < queue.length; k++)
          for (const other of link.get(queue[k])!)
            if (!seen.has(other) && below(other) === lower) {
              seen.add(other);
              queue.push(other);
            }
      }
      return count;
    }
    const lower: number = components(true),
      upper: number = components(false);
    const first: number = link.keys().next().value!;
    const connected: Set<number> = new Set([first]);
    const queue: number[] = [first];
    for (let k: number = 0; k < queue.length; k++)
      for (const other of link.get(queue[k])!)
        if (!connected.has(other)) {
          connected.add(other);
          queue.push(other);
        }
    const manifold: boolean =
      connected.size === link.size &&
      [...link.values()].every(
        (neighbours: Set<number>): boolean => neighbours.size === 2,
      );
    const flat: boolean = [...link.keys()].some(
      (other: number): boolean => heights[other] === level,
    );
    if (
      lower === 1 &&
      upper === 1 &&
      !flat &&
      !invalidStars.has(vertex) &&
      !invalidAliases.has(vertex) &&
      connected.size === link.size
    ) {
      const ends: number[] = [...link.keys()].filter(
        (other: number): boolean => link.get(other)!.size === 1,
      );
      const path: boolean =
        ends.length === 2 &&
        [...link.values()].every(
          (neighbors: Set<number>): boolean =>
            neighbors.size === 1 || neighbors.size === 2,
        );
      const opposite: boolean =
        path &&
        ((heights[ends[0]!]! < level && heights[ends[1]!]! > level) ||
          (heights[ends[0]!]! > level && heights[ends[1]!]! < level));
      const incidence: boolean =
        opposite &&
        [...link.keys()].every((other: number): boolean => {
          const radial: ICriticalRadial | undefined = radialEdges.get(
            edgeKey(vertex, other),
          );
          return (
            !invalidAliases.has(other) &&
            radial !== undefined &&
            (link.get(other)!.size === 1
              ? radial.uses === 1
              : radial.uses === 2 && radial.orientation === 0)
          );
        });
      // A simple path split into one strict lower and one strict upper interval has
      // exactly one sign transition. Its cone is a half-disk with a regular boundary
      // restriction, so the scalar is a local boundary-preserving chart coordinate.
      if (incidence) continue;
    }
    if (lower !== 1 || upper !== 1 || !manifold)
      events.push({
        vertex,
        level,
        p: skin.vertices[vertex],
        lower,
        upper,
        flat,
        manifold,
      });
  }
  return events.sort(
    (
      a: IAutoMovieMeshCriticalVertex,
      b: IAutoMovieMeshCriticalVertex,
    ): number => a.level - b.level || a.vertex - b.vertex,
  );
}

interface ICriticalRadialEdgesEntry {
  uses: number;
  orientation: number;
}

interface ICriticalIncident {
  uses: number;
  orientation: number;
}

interface ICriticalRadial {
  uses: number;
  orientation: number;
}
