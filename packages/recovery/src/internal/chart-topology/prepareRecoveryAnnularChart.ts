import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryAnnularChartPreparation,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { createRecoveryChartDistanceHeap } from "./createRecoveryChartDistanceHeap";

/**
 * Cut one admitted genus-zero annular mesh into a private four-sided disk
 * along existing source edges.
 */
export function prepareRecoveryAnnularChart(
  input: IAutoMovieRecoveryAnnularChartPreparation.IInput,
): IAutoMovieResult<IAutoMovieRecoveryAnnularChartPreparation.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  if (
    input.verticesMm.length !== input.vertexKeys.length ||
    input.before.length < 3 ||
    input.after.length < 3
  )
    return refuseRecoveryAdmission("$input", { vertices: input.verticesMm.length, keys: input.vertexKeys.length, before: input.before.length, after: input.after.length },
      "One key per vertex and two complete boundary cycles of at least three vertices.",
      "A private annulus needs two nonempty complete boundary cycles", "Supply the registered annular source mesh and both boundary cycles.");
  function edgeKey(a: number, b: number): string {
    return a < b ? `${a}:${b}` : `${b}:${a}`;
  }
  const incident: number[][] = Array.from(
    { length: input.verticesMm.length },
    (): number[] => [],
  ),
    adjacency: Map<number, number>[] = Array.from(
      { length: input.verticesMm.length },
      (): Map<number, number> => new Map(),
    );
  const edges: Map<string, IRecoveryAnnularChartEdgesEntryItem[]> = new Map();
  for (const [face, triangle] of input.triangles.entries()) {
      if (
        new Set(triangle).size !== 3 ||
        triangle.some(
          (id: number): boolean => !Number.isInteger(id) || id < 0 || id >= input.verticesMm.length,
        )
      )
        return refuseRecoveryAdmission(`$input.triangles[${face}]`, triangle,
          "Three distinct source vertex addresses.", "Private annular triangle addresses are invalid",
          "Use the original registered triangle indices.");
      for (const vertex of triangle) incident[vertex]!.push(face);
      for (let k: number = 0; k < 3; k++) {
        const a: number = triangle[k]!,
          b: number = triangle[(k + 1) % 3]!,
          key: string = edgeKey(a, b),
          p: Readonly<AutoMovieVector3Tuple> = input.verticesMm[a]!,
          q: Readonly<AutoMovieVector3Tuple> = input.verticesMm[b]!;
        const distance: number = Math.hypot(
          p[0] - q[0],
          p[1] - q[1],
          p[2] - q[2],
        );
        // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
        if (distance <= 0 || distance === Infinity)
          return refuseRecoveryAdmission(`$input.triangles[${face}]`, { edge: [a, b], distanceMm: distance },
            "An edge with positive representable physical length.", "A private annular chart edge is collapsed",
            "Remove the collapsed triangle or restore the registered edge endpoints.");
        adjacency[a]!.set(b, distance);
        adjacency[b]!.set(a, distance);
        const rows: IRecoveryAnnularChartRow[] = edges.get(key) ?? [];
        rows.push({ face, a, b });
        edges.set(key, rows);
      }
  }
  for (const [edge, rows] of edges)
    if (rows.length > 2 || (rows.length === 2 && rows[0]!.a !== rows[1]!.b))
      return refuseRecoveryAdmission("$input.triangles", { edge, rows },
        "At most two oppositely oriented incident faces per interior edge.",
        "A private annular chart must have coherent manifold edge incidence", "Correct face orientation or split the nonmanifold source sheet.");
  const boundary: Set<number> = new Set([...input.before, ...input.after]);
  if (boundary.size !== input.before.length + input.after.length)
    return refuseRecoveryAdmission("$input.before", { before: input.before, after: input.after },
      "Two disjoint boundary cycles with no repeated vertices.", "Annular boundary cycles intersect or repeat a vertex",
      "Use the distinct original boundary cycles from the annular component.");
  for (const side of ["before", "after"] as const) {
    const cycle: readonly number[] = input[side];
    for (let i: number = 0; i < cycle.length; i++) {
      const a: number = cycle[i]!,
        b: number = cycle[(i + 1) % cycle.length]!,
        rows: IRecoveryAnnularChartRowsRow[] | undefined = edges.get(
          edgeKey(a, b),
        );
      if (rows?.length !== 1 || rows[0]!.a !== a || rows[0]!.b !== b)
        return refuseRecoveryAdmission(`$input.${side}[${i}]`, { from: a, to: b },
          "An oriented edge on the original source boundary.", "An annular boundary cycle disagrees with oriented source triangles",
          "Walk the original boundary in its source face orientation.");
    }
  }
  function anchor(cycle: readonly number[]): number {
    return cycle.reduce(
      (best: number, id: number): number =>
        input.vertexKeys[id]! < input.vertexKeys[best]! ? id : best,
      cycle[0]!,
    );
  }
  const start: number = anchor(input.before),
    target: number = anchor(input.after),
    distance: Float64Array = new Float64Array(input.verticesMm.length).fill(
      Infinity,
    ),
    previous: Int32Array = new Int32Array(input.verticesMm.length).fill(-1);
  const heap = createRecoveryChartDistanceHeap(input.vertexKeys);
  distance[start] = 0;
  heap.push(start, 0);
  while (heap.size()) {
    const current: ReturnType<typeof heap.pop> = heap.pop();
    if (current.distance !== distance[current.vertex]) continue;
    if (current.vertex === target) break;
    for (const [next, length] of adjacency[current.vertex]!) {
      if (
        (boundary.has(next) && next !== target) ||
        edges.get(edgeKey(current.vertex, next))!.length !== 2
      )
        continue;
      const candidate: number = current.distance + length;
      if (candidate < distance[next]!) {
        distance[next] = candidate;
        previous[next] = current.vertex;
        heap.push(next, candidate);
      }
    }
  }
  if (distance[target] === Infinity)
    return refuseRecoveryAdmission("$input.triangles", { start, target },
      "A path of interior source edges between the registered annular anchors.",
      "No simple interior edge seam joins the deterministic annulus anchors", "Supply a connected annular sheet with a supported seam.");
  const seam: number[] = [target];
  while (seam[seam.length - 1] !== start) {
    const id: number = previous[seam.at(-1)!]!;
    if (id < 0 || seam.length > input.verticesMm.length)
      throw new Error("Annular seam predecessor is unresolved");
    seam.push(id);
  }
  seam.reverse();
  const seamEdges: Set<string> = new Set(
    seam.slice(1).map((id: number, i: number): string => edgeKey(seam[i]!, id)),
  );
  const labels: Map<number, Map<number, 0 | 1>> = new Map();
  for (let i: number = 0; i < seam.length; i++) {
    const vertex: number = seam[i]!,
      neighbors: Map<number, Set<number>> = new Map(
        incident[vertex]!.map((face: number): [number, Set<number>] => [
          face,
          new Set(),
        ]),
      ),
      seeds: Map<number, 0 | 1> = new Map();
    for (const neighbor of adjacency[vertex]!.keys()) {
      const key: string = edgeKey(vertex, neighbor),
        rows: IRecoveryAnnularChartRowsRow[] = edges.get(key)!;
      if (!seamEdges.has(key)) {
        if (rows.length === 2) {
          neighbors.get(rows[0]!.face)!.add(rows[1]!.face);
          neighbors.get(rows[1]!.face)!.add(rows[0]!.face);
        }
      } else {
        const from: number = neighbor === seam[i + 1] ? vertex : neighbor;
        for (const row of rows) {
          const value: 0 | 1 = row.a === from ? 0 : 1;
          if (seeds.has(row.face) && seeds.get(row.face) !== value)
            return refuseRecoveryAdmission("$input.triangles", { vertex, face: row.face },
              "A consistent oriented side on each seam-adjacent face.", "An oriented seam fan has contradictory sides",
              "Supply a coherent oriented annular source sheet.");
          seeds.set(row.face, value);
        }
      }
    }
    const values: Map<number, 0 | 1> = new Map(),
      queue: number[] = [...seeds.keys()];
    for (const [face, label] of seeds) values.set(face, label);
    for (let k: number = 0; k < queue.length; k++)
      for (const next of neighbors.get(queue[k]!)!) {
        const value: 0 | 1 = values.get(queue[k]!)!;
        if (values.has(next) && values.get(next) !== value)
          return refuseRecoveryAdmission("$input.triangles", { vertex, face: next },
            "Two consistently separated incident fans after selecting the seam.",
            "Cutting the seam does not separate two coherent vertex fans", "Use a source annulus with two supported oriented fans.");
        if (!values.has(next)) {
          values.set(next, value);
          queue.push(next);
        }
      }
    if (
      values.size !== incident[vertex]!.length ||
      new Set(values.values()).size !== 2
    )
      return refuseRecoveryAdmission("$input.triangles", { vertex, labeled: values.size, incident: incident[vertex]!.length },
        "Exactly two supported incident fans at every seam vertex.",
        "A seam vertex does not have exactly two supported incident fans", "Use a manifold annular source sheet at the seam.");
    labels.set(vertex, values);
  }
  function rotate(cycle: readonly number[], first: number): number[] {
    const at: number = cycle.indexOf(first);
    return [...cycle.slice(at), ...cycle.slice(0, at)];
  }
  const bottom: number[] = rotate(input.before, start),
    top: number[] = [target, ...rotate(input.after, target).slice(1).reverse()];
  const firstFace: number = edges.get(edgeKey(bottom[0]!, bottom[1]!))![0]!
      .face,
    left: 0 | 1 = labels.get(start)!.get(firstFace)!;
  const verticesMm: Readonly<AutoMovieVector3Tuple>[] = [...input.verticesMm],
    vertexKeys: string[] = [...input.vertexKeys],
    duplicate: Map<number, number> = new Map();
  for (const vertex of seam) {
    duplicate.set(vertex, verticesMm.length);
    verticesMm.push(input.verticesMm[vertex]!);
    vertexKeys.push(input.vertexKeys[vertex]!);
  }
  function relabel(vertex: number, face: number): number {
    return labels.has(vertex) && labels.get(vertex)!.get(face) !== left
      ? duplicate.get(vertex)!
      : vertex;
  }
  const triangles: [number, number, number][] = input.triangles.map(
    (
      triangle: readonly [number, number, number],
      face: number,
    ): [number, number, number] => [
      relabel(triangle[0], face),
      relabel(triangle[1], face),
      relabel(triangle[2], face),
    ],
  );
  const sides: [number[], number[], number[], number[]] = [
    [...bottom, duplicate.get(start)!],
    seam.map((id: number): number => duplicate.get(id)!),
    [...top, duplicate.get(target)!],
    [...seam],
  ];
  const generatedEdges: Set<string> = new Set(
    triangles.flatMap((triangle: readonly [number, number, number]): string[] =>
      triangle.map((id: number, k: number): string =>
        edgeKey(id, triangle[(k + 1) % 3]!),
      ),
    ),
  );
  for (const side of sides)
    for (let i: number = 1; i < side.length; i++)
      if (!generatedEdges.has(edgeKey(side[i - 1]!, side[i]!)))
        throw new Error(
          "Cut annulus side does not follow its actual triangle fan",
        );
  return { success: true, value: { verticesMm, triangles, vertexKeys, sides, seam, seamLengthMm: distance[target]! } };
}

interface IRecoveryAnnularChartEdgesEntryItem {
  face: number;
  a: number;
  b: number;
}

interface IRecoveryAnnularChartRow {
  face: number;
  a: number;
  b: number;
}

interface IRecoveryAnnularChartRowsRow {
  face: number;
  a: number;
  b: number;
}
