import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieSolidBody,
  IAutoMovieSolidClip,
  IAutoMovieSolidCycle,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { solidCyclePiece } from "../solid-cycle/solidCyclePiece";
import { keepsSolidClipSide } from "./keepsSolidClipSide";
import { solidCycleShift } from "../solid-cycle/solidCycleShift";
import { SOLID_CLIP_SIDE } from "./SOLID_CLIP_SIDE";
import { solidClipCarried } from "./solidClipCarried";
import { solidClipPlace } from "./solidClipPlace";

/**
 * Clip one face by two rail runs that each join its two trims.
 *
 * As a cut crossing a band rim to rim and back, the runs together replace
 * the two trims by one island: one trim's arc, the first run, the other
 * trim's arc, the second run. Of the two such cycles, the one keeping the
 * side past the rail is kept, by the same probe as `clip`.
 */
export function solidClipClipPair(
  body: IAutoMovieSolidBody.IBody,
  face: number,
  first: IAutoMovieSolidClip.IRailPoint[],
  second: IAutoMovieSolidClip.IRailPoint[],
  along: (
    a: IAutoMovieSolidClip.IRailPoint,
    b: IAutoMovieSolidClip.IRailPoint,
  ) => IAutoMovieSolidCycle.INeighbour,
): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
  const f: IAutoMovieSolidBody.IFace = body.faces[face]!;
  const period: number | undefined = f.surface.period;
  const [e1, x1, e2, x2]: IAutoMovieSolidClip.IRailPoint[] = [
    first[0]!,
    first[first.length - 1]!,
    second[0]!,
    second[second.length - 1]!,
  ];
  const placed: ([IAutoMovieSolidCycle.ICycle, number] | null)[] = [
    e1,
    x1,
    e2,
    x2,
  ].map(
    (
      p: IAutoMovieSolidClip.IRailPoint,
    ): [IAutoMovieSolidCycle.ICycle, number] | null => solidClipPlace(body, face, p),
  );
  if (
    placed.some(
      (p: [IAutoMovieSolidCycle.ICycle, number] | null): boolean =>
        p === null,
    )
  )
    return refuseGeometry("construction", `face ${f.surface.name} has no trim for the rail to cross`);
  const a: IAutoMovieSolidCycle.ICycle = placed[0]![0];
  const b: IAutoMovieSolidCycle.ICycle = placed[1]![0];
  if (a === b || placed[2]![0] !== b || placed[3]![0] !== a)
    return refuseGeometry("construction", `the rail's two runs across face ${f.surface.name} do not each join its two trims`);
  /**
   * Walk a trim's arc between crossings, with (`step` 1) or against (-1).
   *
   * The band's rims run the same way round, so one arc is walked against its
   * trim's order, or the new cycle would wind once round the period.
   */
  function arc(
    cycle: IAutoMovieSolidCycle.ICycle,
    from: IAutoMovieSolidClip.IRailPoint,
    to: IAutoMovieSolidClip.IRailPoint,
    step: 1 | -1,
  ): number[] {
    const m: number = cycle.vertices.length;
    const out: number[] = [];
    for (
      let k: number = cycle.vertices.indexOf(from.vertex);
      ;
      k = (k + step + m) % m
    ) {
      out.push(k);
      if (cycle.vertices[k] === to.vertex) break;
    }
    return out;
  }
  /** Reverse a neighbour record's direction. */
  function reverse(
    n: IAutoMovieSolidCycle.INeighbour,
  ): IAutoMovieSolidCycle.INeighbour {
    return {
      face: n.face,
      from: n.to,
      to: n.from,
    };
  }

  /** Build one cycle: arc of `p`, run `r`, arc of `q`, run `s`. */
  function build(
    p: IAutoMovieSolidCycle.ICycle,
    pArc: number[],
    r: IAutoMovieSolidClip.IRailPoint[],
    q: IAutoMovieSolidCycle.ICycle,
    qArc: number[],
    s: IAutoMovieSolidClip.IRailPoint[],
  ): IAutoMovieSolidCycle.ICycle {
    const vertices: number[] = [];
    const chart: [number, number][] = [];
    const neighbours: IAutoMovieSolidCycle.INeighbour[] = [];

    // Each arc's segments stay on the exact boundary their trim lies on, an arc walked against its trim reversing their sense; the
    // runs are this clip's own chords.
    const segments: (IAutoMovieSolidCycle.IExactSegment | null)[] = [];
    for (const [cycle, positions, run] of [
      [p, pArc, r],
      [q, qArc, s],
    ] satisfies [
      IAutoMovieSolidCycle.ICycle,
      number[],
      IAutoMovieSolidClip.IRailPoint[],
    ][]) {
      const m: number = cycle.vertices.length;
      positions.forEach((k: number, i: number): void => {
        vertices.push(cycle.vertices[k]!);
        chart.push(cycle.chart[k]!);
        if (i + 1 < positions.length) {
          const next: number = positions[i + 1]!;
          const forward: boolean = next === (k + 1) % m;
          neighbours.push(
            forward ? cycle.neighbours[k]! : reverse(cycle.neighbours[next]!),
          );
          segments.push(
            forward
              ? solidCyclePiece(cycle, k)
              : solidCyclePiece(cycle, next, true),
          );
        }
      });
      for (let i: number = 0; i + 1 < run.length; i++) {
        if (i > 0) {
          vertices.push(run[i]!.vertex);
          chart.push(run[i]!.chart.get(face)!);
        }
        neighbours.push(along(run[i]!, run[i + 1]!));
        segments.push(null);
      }
    }
    for (let k: number = 1; k < chart.length; k++)
      chart[k] = [
        chart[k]![0],
        solidCycleShift(
          chart[k]![1],
          chart[k - 1]![1],
          period,
        ),
      ];
    return {
      kind: "island",
      vertices,
      chart,
      neighbours,
      ...solidClipCarried(segments),
    };
  }
  /** Pick the second trim's arc direction whose cycle does not wind. */
  function unwound(
    make: (step: 1 | -1) => IAutoMovieSolidCycle.ICycle,
  ): IAutoMovieSolidCycle.ICycle {
    /** Measure how far a cycle's phase drifts from start to end. */
    function turn(k: IAutoMovieSolidCycle.ICycle): number {
      return period === undefined
        ? 0
        : Math.abs(k.chart[k.chart.length - 1]![1] - k.chart[0]![1]);
    }
    const [plus, minus]: IAutoMovieSolidCycle.ICycle[] = [make(1), make(-1)];
    return turn(plus) <= turn(minus) ? plus : minus;
  }
  const one: IAutoMovieSolidCycle.ICycle = unwound(
    (step: 1 | -1): IAutoMovieSolidCycle.ICycle =>
      build(a, arc(a, x2, e1, 1), first, b, arc(b, x1, e2, step), second),
  );
  const two: IAutoMovieSolidCycle.ICycle = unwound(
    (step: 1 | -1): IAutoMovieSolidCycle.ICycle =>
      build(
        a,
        arc(a, e1, x2, 1),
        [...second].reverse(),
        b,
        arc(b, e2, x1, step),
        [...first].reverse(),
      ),
  );

  // The candidate that keeps the side past the rail, probed as `clip` does.
  const inner: IAutoMovieSolidClip.IRailPoint[] = first.slice(1, -1);
  const probe: IAutoMovieSolidClip.IRailPoint | undefined =
    inner[Math.floor(inner.length / 2)];
  let chosen: IAutoMovieSolidCycle.ICycle = one;
  if (probe !== undefined && probe.across !== undefined) {
    /** Read a rail point's mesh position. */
    function at(p: IAutoMovieSolidClip.IRailPoint): number[] {
      return body.mesh.positions.slice(3 * p.vertex, 3 * p.vertex + 3);
    }
    const gap = (
      u: IAutoMovieSolidClip.IRailPoint,
      v: IAutoMovieSolidClip.IRailPoint,
    ): number =>
      Math.hypot(
        ...[0, 1, 2].map((i: number): number => at(u)[i]! - at(v)[i]!),
      );
    const index: number = first.indexOf(probe);
    const side: number =
      SOLID_CLIP_SIDE *
      Math.min(gap(probe, first[index - 1]!), gap(probe, first[index + 1]!));
    const c: [number, number] = probe.chart.get(face)!;
    const e: [number, number] = probe.across;
    const secondHeld: ReturnType<typeof keepsSolidClipSide> = keepsSolidClipSide(two, c, e, side, period);
    if (!secondHeld.success) return secondHeld;
    const firstHeld: ReturnType<typeof keepsSolidClipSide> = keepsSolidClipSide(one, c, e, side, period);
    if (!firstHeld.success) return firstHeld;
    if (secondHeld.value && !firstHeld.value) chosen = two;
    else if (!firstHeld.value)
      return refuseGeometry("construction", `neither side of the rail's two runs across face ${f.surface.name} keeps the face past the rail`);
  }
  f.cycles.splice(f.cycles.indexOf(a), 1, chosen);
  f.cycles.splice(f.cycles.indexOf(b), 1);
  return { success: true, value: null };
}
