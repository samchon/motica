import type { IAutoMovieHumanOralAnatomy } from "@automovie/interface";

import { prepareHumanMouthLiningBinding } from "../skin-rig/prepareHumanMouthLiningBinding";
import type { IHumanFaceUnitsFollowers } from "./IHumanFaceUnitsFollowers";

/**
 * Let the mouth's free lining follow its lips' rims in every face target.
 *
 * The lining past a fornix is the alveolar mucosa bound to the bone
 * (`prepareHumanMouthLiningBinding`): the jaw and the head move it, and no face target
 * does. Between the fornices it is free, and the lips' rims pull it. Distances
 * run along the lining, the shortest paths over its edges, which leave a rim
 * only into its own lip and pass from one lip to the other only round the
 * commissures through the cheeks. A free vertex takes the rims' shifts
 * averaged by the Poisson kernel of a half-plane, `1 / g^2` normalized over
 * the rim vertices with `g` a rim vertex's distance: the harmonic extension of
 * the rims' shifts away from a straight rim, which takes a rim vertex's own
 * shift at the rim. It takes the share `b / (r + b)` of that average, with `r`
 * its distance to the closest rim vertex and `b` to the closest bound lining:
 * one at the rim, none at the bound mucosa, and in between the harmonic
 * function of a straight strip between the two. It is the skin weights'
 * reading of the lining (`fillHumanMouthLining`) applied to the shifts, in
 * closed form.
 *
 * HM08's inner mouth is not bound instead: a person's lining differs from it
 * in shape, so the closest of its walls switches between the palate, the
 * cheeks and the inner lips along the lining, and their shifts differ there by
 * up to 14 mm across a 0.25 mm edge on F1.
 *
 * @param input The skin's positions in metres, its triangles and each
 *   vertex's first coincident copy; its lining vertices; the rim vertices, the
 *   outer skin's along the slit; the mouth in millimetres.
 * @returns The followers.
 */
export function followHumanMouthRims(input: {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
  coincident: Int32Array;
  lining: readonly number[];
  rims: readonly number[];
  mouth: IAutoMovieHumanOralAnatomy;
}): IHumanFaceUnitsFollowers {
  const { positions, indices, coincident, mouth } = input;

  // Nodes: the coincident groups of the lining and the rims, each free,
  // bound or a rim.
  const FREE: number = 1;
  const BOUND: number = 2;
  const RIM: number = 3;
  const kinds: Map<number, number> = new Map();
  const binding = prepareHumanMouthLiningBinding(mouth);
  for (const v of input.lining) {
    const node: number = coincident[v]!;
    if (kinds.get(node) === BOUND) continue;
    kinds.set(
      node,
      binding([
        positions[3 * v]! * 1000,
        positions[3 * v + 1]! * 1000,
        positions[3 * v + 2]! * 1000,
      ]).bound
        ? BOUND
        : FREE,
    );
  }
  for (const v of input.rims) kinds.set(coincident[v]!, RIM);
  const nodes: number[] = [...kinds.keys()].sort(
    (a: number, b: number): number => a - b,
  );
  const indexOf: Map<number, number> = new Map(
    nodes.map((node: number, i: number): [number, number] => [node, i]),
  );
  const kind: Uint8Array = Uint8Array.from(nodes, (node: number): number =>
    kinds.get(node)!,
  );
  const nodeOf: Int32Array = new Int32Array(coincident.length).fill(-1);
  for (const v of [...input.lining, ...input.rims])
    nodeOf[v] = indexOf.get(coincident[v]!)!;

  // Edges between nodes, by triangle, as adjacency lists.
  const lists: Map<number, number>[] = nodes.map(
    (): Map<number, number> => new Map(),
  );
  for (let t: number = 0; t < indices.length; t += 3)
    for (let e: number = 0; e < 3; ++e) {
      const a: number = indices[t + e]!;
      const b: number = indices[t + ((e + 1) % 3)]!;
      const i: number = nodeOf[a]!;
      const j: number = nodeOf[b]!;
      if (i === -1 || j === -1 || i === j) continue;
      const length: number = Math.hypot(
        positions[3 * a]! - positions[3 * b]!,
        positions[3 * a + 1]! - positions[3 * b + 1]!,
        positions[3 * a + 2]! - positions[3 * b + 2]!,
      );
      lists[i]!.set(j, length);
      lists[j]!.set(i, length);
    }

  // Shortest distances from some nodes, expanding only through `through`.
  const heap: number[] = [];
  const shortest = (
    sources: readonly number[],
    through: (i: number) => boolean,
  ): Float64Array => {
    const distance: Float64Array = new Float64Array(nodes.length).fill(
      Infinity,
    );
    const push = (i: number, d: number): void => {
      distance[i] = d;
      heap.push(i);
      let at: number = heap.length - 1;
      while (at > 0) {
        const parent: number = (at - 1) >> 1;
        if (distance[heap[parent]!]! <= distance[heap[at]!]!) break;
        [heap[parent], heap[at]] = [heap[at]!, heap[parent]!];
        at = parent;
      }
    };
    const pop = (): number => {
      const top: number = heap[0]!;
      const last: number = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        let at: number = 0;
        for (;;) {
          const l: number = 2 * at + 1;
          const r: number = l + 1;
          let least: number = at;
          if (l < heap.length && distance[heap[l]!]! < distance[heap[least]!]!)
            least = l;
          if (r < heap.length && distance[heap[r]!]! < distance[heap[least]!]!)
            least = r;
          if (least === at) break;
          [heap[least], heap[at]] = [heap[at]!, heap[least]!];
          at = least;
        }
      }
      return top;
    };
    heap.length = 0;
    for (const s of sources) push(s, 0);
    const done: Uint8Array = new Uint8Array(nodes.length);
    while (heap.length > 0) {
      const i: number = pop();
      if (done[i] === 1) continue;
      done[i] = 1;
      if (!through(i) && distance[i]! > 0) continue;
      for (const [j, length] of lists[i]!) {
        const d: number = distance[i]! + length;
        if (d < distance[j]!) push(j, d);
      }
    }
    return distance;
  };

  const free = (i: number): boolean => kind[i] === FREE;
  const bound: Float64Array = shortest(
    nodes.flatMap((_, i: number): number[] => (kind[i] === BOUND ? [i] : [])),
    free,
  );
  const rims: number[] = nodes.flatMap((_, i: number): number[] =>
    kind[i] === RIM ? [i] : [],
  );
  const reach: Float64Array[] = rims.map((r: number): Float64Array =>
    shortest([r], (i: number): boolean => kind[i] !== BOUND),
  );
  // A skin vertex of each rim node, to read its shift.
  const leaderOf: Map<number, number> = new Map();
  for (const v of input.rims)
    if (!leaderOf.has(coincident[v]!)) leaderOf.set(coincident[v]!, v);

  const vertices: number[] = [];
  const starts: number[] = [0];
  const leaders: number[] = [];
  const weights: number[] = [];
  for (const v of input.lining) {
    const i: number = nodeOf[v]!;
    if (kind[i] !== FREE) continue;
    let r: number = Infinity;
    let at: number = -1;
    let total: number = 0;
    reach.forEach((g: Float64Array, k: number): void => {
      const d: number = g[i]!;
      if (d < r) {
        r = d;
        at = k;
      }
      if (d > 0 && d < Infinity) total += 1 / (d * d);
    });
    if (at === -1) continue;
    const b: number = bound[i]!;
    const share: number = b === Infinity ? 1 : b / (r + b);
    vertices.push(v);
    if (r === 0) {
      leaders.push(leaderOf.get(nodes[rims[at]!]!)!);
      weights.push(share);
    } else
      reach.forEach((g: Float64Array, k: number): void => {
        const d: number = g[i]!;
        if (d === Infinity) return;
        leaders.push(leaderOf.get(nodes[rims[k]!]!)!);
        weights.push(share / (d * d) / total);
      });
    starts.push(leaders.length);
  }
  return {
    vertices: Int32Array.from(vertices),
    starts: Int32Array.from(starts),
    leaders: Int32Array.from(leaders),
    weights: Float64Array.from(weights),
  };
}
