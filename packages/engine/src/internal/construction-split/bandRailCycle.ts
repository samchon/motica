import type { IAutoMovieSolidCycle } from "@automovie/interface";

import type { IConstructionSplitRealizeChildRailPublication } from "./IConstructionSplitRealizeChildRailPublication";
import type { ISplitRailVertices } from "./prepareSplitRailVertices";
import { constructionSplitRealizeEnds } from "./constructionSplitRealizeEnds";

/*
 * The band's end cycle over its own copy of the child-rail vertices: charted
 * at the band's length and the shared clock, each edge neighbouring the child
 * face from one child phase to the next, the last wrapping one turn in the
 * phases' own direction.
 */
export function bandRailCycle(
  child: IConstructionSplitRealizeChildRailPublication,
  sampled: ISplitRailVertices,
  n: number,
  clock: (column: number) => number,
): IAutoMovieSolidCycle.ICycle {
  const { band } = child;
  const { indices: vertices, chart, closing } = sampled;
  return {
    kind: "end",
    vertices: vertices.slice(),
    chart: vertices.map((_: number, k: number): [number, number] => [
      band.length,
      clock(k),
    ]),
    neighbours: vertices.map(
      (_: number, k: number): IAutoMovieSolidCycle.INeighbour => {
        const from = chart[k]!;
        const to = chart[k + 1] ?? closing;
        return { face: child.index, from: [...from], to: [...to] };

      },
    ),
    ...constructionSplitRealizeEnds(child.edge, n, band.length).band,
  };
}
