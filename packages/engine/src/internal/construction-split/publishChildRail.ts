import type {
  IAutoMovieConstructionState,
  IAutoMovieSolidBody,
  IAutoMovieSolidCycle,
} from "@automovie/interface";

import type { IConstructionSplitRealizeChildRailPublication } from "./IConstructionSplitRealizeChildRailPublication";
import type { ISplitRailVertices } from "./prepareSplitRailVertices";
import { constructionSplitRealizeEnds } from "./constructionSplitRealizeEnds";

/*
 * Publish the child's rail cycle in increasing child phase, each edge
 * neighbouring the band's end cycle and the last wrapping one turn, then
 * register the band's face, chain and surface. Both split forms call it inside
 * their transaction, so a failed publication is restored with the rest.
 */
export function publishChildRail(
  body: IAutoMovieSolidBody.IBody,
  state: IAutoMovieConstructionState.IState,
  bandId: string,
  bandFace: number,
  child: IConstructionSplitRealizeChildRailPublication,
  sampled: ISplitRailVertices,
  n: number,
  clock: (column: number) => number,
  turn: number,
): void {
  const { band, rail } = child;
  const { indices: vertices, chart } = sampled;
  const rising: boolean = band.childPhases[n - 1]! > band.childPhases[0]!;
  const order: number[] = Array.from(
    { length: n },
    (_: unknown, j: number): number => (rising ? j : n - 1 - j),
  );
  body.faces[child.index]!.cycles.push({
    kind: child.kind,
    vertices: order.map((k: number): number => vertices[k]!),
    chart: order.map((k) => [...chart[k]!]),
    ...(rail.cut === undefined ? {} : { along: rail.at }),
    ...constructionSplitRealizeEnds(child.edge, n, band.length).child,
    neighbours: order.map(
      (k: number, j: number): IAutoMovieSolidCycle.INeighbour => {
        const next: number = order[(j + 1) % n]!;
        const wraps: boolean = j + 1 === n;
        return {
          face: bandFace,
          from: [band.length, clock(k)],
          to: [
            band.length,
            clock(next) + (wraps ? (rising ? turn : -turn) : 0),
          ],
        };
      },
    ),
  });
  state.faces.set(bandId, bandFace);
  state.chains.set(bandId, band.chain);
  state.chainList.push(band.chain);
  state.chainSurfaces.push(child.face);
}
