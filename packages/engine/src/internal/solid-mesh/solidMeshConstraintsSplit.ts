import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { orientSolidChart } from "../solid-chart-mesh/orientSolidChart";
import { isOnSolidChartSegment } from "../solid-construction/isOnSolidChartSegment";
import type { ISolidMeshConstraintsCut } from "./ISolidMeshConstraintsCut";
import type { ISolidMeshConstraintsPreparedSubconstraint } from "./ISolidMeshConstraintsPreparedSubconstraint";
import { solidMeshConstraintsImages } from "./solidMeshConstraintsImages";

export function solidMeshConstraintsSplit(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  segments: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  period?: number,
): IAutoMovieResult<IAutoMovieSolidMeshConstraints.IEdge[], IAutoMovieGeometryError, null> {
  if (period !== undefined && period <= 0)
    return refuseGeometry("mesh", "constraint period must be positive");
  for (const entry of vertices) {
    const [id, point]: [number, Readonly<AutoMovieVector2Tuple>] = entry;
    if (id < 0 || point.length !== 2)
      return refuseGeometry("mesh", `constraint vertex ${id} needs an original nonnegative ID and chart coordinates`);
  }
  // The vertices by first coordinate: a vertex lies on a segment only inside
  // the segment's own range of it, which no lift changes, so each segment
  // reads that slice instead of every vertex.
  const sorted: [number, Readonly<AutoMovieVector2Tuple>][] = [
    ...vertices,
  ].sort(
    (
      x: [number, Readonly<AutoMovieVector2Tuple>],
      y: [number, Readonly<AutoMovieVector2Tuple>],
    ): number => x[1][0] - y[1][0],
  );
  /** Find the first sorted entry whose x is at least `value`. */
  function from(value: number): number {
    let low: number = 0;
    let high: number = sorted.length;
    while (low < high) {
      const middle: number = (low + high) >> 1;
      if (sorted[middle]![1][0] < value) low = middle + 1;
      else high = middle;
    }
    return low;
  }
  const pieces: Map<string, IAutoMovieSolidMeshConstraints.IEdge> = new Map();
  for (let source: number = 0; source < segments.length; source++) {
    const segment: IAutoMovieSolidMeshConstraints.ISegment =
      segments[source]!;
    const a: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(
      segment.a,
    );
    const stored: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(
      segment.b,
    );
    if (
      a === undefined ||
      stored === undefined ||
      (period === undefined && segment.turn !== 0)
    )
      return refuseGeometry("mesh", `constraint ${source} has an unavailable endpoint or invalid turn`, {
        path: `$input.constraints[${source}]`,
        value: segment,
        expected: "Both endpoints exist in the chart and a nonzero turn has a declared period.",
        fix: "Use existing endpoints and give a period for a constraint that crosses the chart seam.",
      });
    const b: Readonly<AutoMovieVector2Tuple> = [
      stored[0],
      stored[1] + segment.turn * (period ?? 0),
    ];
    if (a[0] === b[0] && a[1] === b[1])
      return refuseGeometry("mesh", `constraint ${source} has no nonzero lifted span`);
    if (period !== undefined) {
      const magnitude: number = Math.max(
        Math.abs(a[1]),
        Math.abs(b[1]),
        period,
      );
      // This reserve admits roundoff in the image-count bound only; it
      // never changes a coordinate or classifies a contact.
      if (
        Math.abs(b[1] / magnitude - a[1] / magnitude) >
        (period / magnitude) * (1 + 16 * Number.EPSILON)
      )
        return refuseGeometry("mesh", `constraint ${source} must be supplied as single-period primitives`);
    }
    const cuts: ISolidMeshConstraintsCut[] = [
      { id: segment.a, turn: 0, point: a },
      { id: segment.b, turn: segment.turn, point: b },
    ];
    const highest: number = Math.max(a[0], b[0]);
    for (
      let k: number = from(Math.min(a[0], b[0]));
      k < sorted.length && sorted[k]![1][0] <= highest;
      k++
    ) {
      const [id, point]: [number, Readonly<AutoMovieVector2Tuple>] =
        sorted[k]!;
      const shifts: number[] = solidMeshConstraintsImages(
        point[1],
        a[1],
        b[1],
        period,
      );
      for (const turn of shifts) {
        const lifted: Readonly<AutoMovieVector2Tuple> = [
          point[0],
          point[1] + turn * (period ?? 0),
        ];
        if (isOnSolidChartSegment(a, b, lifted))
          cuts.push({ id, turn, point: lifted });
      }
    }
    const axis: 0 | 1 =
      Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 0 : 1;
    const direction: number = b[axis] > a[axis] ? 1 : -1;
    cuts.sort(
      (x: ISolidMeshConstraintsCut, y: ISolidMeshConstraintsCut): number =>
        direction *
        (x.point[axis] < y.point[axis]
          ? -1
          : x.point[axis] > y.point[axis]
            ? 1
            : 0),
    );
    const ordered: ISolidMeshConstraintsCut[] = [];
    for (const cut of cuts) {
      const previous: ISolidMeshConstraintsCut | undefined = ordered[ordered.length - 1];
      if (
        previous !== undefined &&
        previous.point[0] === cut.point[0] &&
        previous.point[1] === cut.point[1]
      ) {
        if (previous.id !== cut.id || previous.turn !== cut.turn)
          return refuseGeometry("mesh", `constraint ${source} has coincident authoritative vertices ${previous.id} and ${cut.id}`);
      } else ordered.push(cut);
    }
    for (let k: number = 1; k < ordered.length; k++) {
      const from: ISolidMeshConstraintsCut = ordered[k - 1]!;
      const to: ISolidMeshConstraintsCut = ordered[k]!;
      const forward: boolean =
        from.id < to.id || (from.id === to.id && to.turn > from.turn);
      const edge: IAutoMovieSolidMeshConstraints.ISegment = forward
        ? { a: from.id, b: to.id, turn: to.turn - from.turn }
        : { a: to.id, b: from.id, turn: from.turn - to.turn };
      const key: string = `${edge.a}/${edge.b}/${edge.turn}`;
      const known: IAutoMovieSolidMeshConstraints.IEdge | undefined =
        pieces.get(key);
      if (known === undefined) pieces.set(key, { ...edge, sources: [source] });
      else if (known.sources[known.sources.length - 1] !== source)
        known.sources.push(source);
    }
  }
  const edges: IAutoMovieSolidMeshConstraints.IEdge[] = [...pieces.values()];

  // Jolt 7f019b736a52 (AABox::Overlaps, MIT) rejects disjoint closed bounds
  // before a narrow-phase test. Here the second range lives in the selected
  // phase image, so it can only reject a pair after image admission.
  const phasePeriod: number = period ?? 0;
  const prepared: ISolidMeshConstraintsPreparedSubconstraint[] = edges.map(
    (edge: IAutoMovieSolidMeshConstraints.IEdge): ISolidMeshConstraintsPreparedSubconstraint => {
      const a: Readonly<AutoMovieVector2Tuple> = vertices.get(edge.a)!;
      const target: Readonly<AutoMovieVector2Tuple> = vertices.get(edge.b)!;
      const b: Readonly<AutoMovieVector2Tuple> = [
        target[0],
        target[1] + edge.turn * phasePeriod,
      ];
      return {
        a,
        b,
        target,
        turn: edge.turn,
        minX: Math.min(a[0], b[0]),
        maxX: Math.max(a[0], b[0]),
        minY: Math.min(a[1], b[1]),
        maxY: Math.max(a[1], b[1]),
      };
    },
  );
  for (let i: number = 0; i < prepared.length; i++) {
    const { a, b, minX, maxX, minY, maxY }: ISolidMeshConstraintsPreparedSubconstraint =
      prepared[i]!;
    for (let j: number = i + 1; j < prepared.length; j++) {
      const other: ISolidMeshConstraintsPreparedSubconstraint = prepared[j]!;
      if (maxX < other.minX || other.maxX < minX) continue;
      const shifts: number[] = solidMeshConstraintsImages(
        other.a[1],
        a[1],
        b[1],
        period,
      );
      for (const turn of shifts) {
        const cy: number = other.a[1] + turn * phasePeriod;
        const dy: number =
          other.target[1] + (turn + other.turn) * phasePeriod;
        if (maxY < Math.min(cy, dy) || Math.max(cy, dy) < minY) continue;
        const c: Readonly<AutoMovieVector2Tuple> = [other.a[0], cy];
        const d: Readonly<AutoMovieVector2Tuple> = [other.target[0], dy];
        const crosses: boolean =
          orientSolidChart(a, b, c) * orientSolidChart(a, b, d) < 0 &&
          orientSolidChart(c, d, a) * orientSolidChart(c, d, b) < 0;
        if (crosses)
          return refuseGeometry("mesh", `subconstraints ${i} and ${j} cross without a supplied shared vertex`);
      }
    }
  }
  return { success: true, value: edges };
}
