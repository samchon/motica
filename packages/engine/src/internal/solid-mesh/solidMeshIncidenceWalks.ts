import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshIncidence,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { ISolidMeshIncidenceHalfedge } from "./ISolidMeshIncidenceHalfedge";
import { solidMeshIncidenceOrder } from "./solidMeshIncidenceOrder";

export function solidMeshIncidenceWalks(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  segments: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  period?: number,
): IAutoMovieResult<IAutoMovieSolidMeshIncidence.IWalk[], IAutoMovieGeometryError, null> {
  if (period !== undefined && period <= 0)
    return refuseGeometry("mesh", "incidence period must be positive");
  for (const entry of vertices) {
    const [id, point]: [number, Readonly<AutoMovieVector2Tuple>] = entry;
    if (id < 0 || point.length !== 2)
      return refuseGeometry("mesh", "incidence needs original nonnegative IDs and chart coordinates");
  }
  const halves: ISolidMeshIncidenceHalfedge[] = [];
  const around: Map<number, number[]> = new Map();
  for (const segment of segments) {
    const a: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(
      segment.a,
    );
    const b: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(
      segment.b,
    );
    if (
      a === undefined ||
      b === undefined ||
      (period === undefined && segment.turn !== 0)
    )
      return refuseGeometry("mesh", "incidence needs original endpoints and valid turns");
    const forward: Readonly<AutoMovieVector2Tuple> = [
      b[0],
      b[1] + segment.turn * (period ?? 0),
    ];
    const reverse: Readonly<AutoMovieVector2Tuple> = [
      a[0],
      a[1] - segment.turn * (period ?? 0),
    ];
    if (
      (a[0] === forward[0] && a[1] === forward[1]) ||
      (b[0] === reverse[0] && b[1] === reverse[1])
    )
      return refuseGeometry("mesh", "incidence has an unrepresentable lifted direction");
    const index: number = halves.length;
    halves.push(
      {
        from: segment.a,
        to: segment.b,
        turn: segment.turn,
        twin: index + 1,
        end: forward,
      },
      {
        from: segment.b,
        to: segment.a,
        turn: -segment.turn,
        twin: index,
        end: reverse,
      },
    );
    const first: number[] = around.get(segment.a) ?? [];
    first.push(index);
    around.set(segment.a, first);
    const second: number[] = around.get(segment.b) ?? [];
    second.push(index + 1);
    around.set(segment.b, second);
  }
  const positions: Map<number, number> = new Map();
  for (const entry of around) {
    const [vertex, outgoing]: [number, number[]] = entry;
    const origin: Readonly<AutoMovieVector2Tuple> = vertices.get(vertex)!;
    outgoing.sort(
      (a: number, b: number): number =>
        solidMeshIncidenceOrder(origin, halves[a]!.end, halves[b]!.end) || a - b,
    );
    for (let k: number = 0; k < outgoing.length; k++) {
      if (
        k > 0 &&
        solidMeshIncidenceOrder(
          origin,
          halves[outgoing[k - 1]!]!.end,
          halves[outgoing[k]!]!.end,
        ) === 0
      )
        return refuseGeometry("mesh", `vertex ${vertex} has overlapping outgoing directions; constraints must be split first`);
      positions.set(outgoing[k]!, k);
    }
  }
  const next: number[] = halves.map((edge: ISolidMeshIncidenceHalfedge): number => {
    const outgoing: number[] = around.get(edge.to)!;
    return outgoing[
      (positions.get(edge.twin)! + outgoing.length - 1) % outgoing.length
    ]!;
  });
  const seen: Uint8Array = new Uint8Array(halves.length);
  const result: IAutoMovieSolidMeshIncidence.IWalk[] = [];
  for (let first: number = 0; first < halves.length; first++) {
    if (seen[first] === 1) continue;
    const ids: number[] = [];
    const lifts: number[] = [];
    let winding: number = 0;
    let edge: number = first;
    while (seen[edge] === 0) {
      const at: ISolidMeshIncidenceHalfedge = halves[edge]!;
      seen[edge] = 1;
      ids.push(at.from);
      lifts.push(winding);
      winding += at.turn;
      edge = next[edge]!;
    }
    if (edge !== first)
      return refuseGeometry("mesh", "boundary incidences do not form disjoint successor cycles");
    result.push({ vertices: ids, lifts, winding });
  }
  return { success: true, value: result };
}
