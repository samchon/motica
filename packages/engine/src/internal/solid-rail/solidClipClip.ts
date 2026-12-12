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
import type { SolidClipDisposition } from "./SolidClipDisposition";
import { solidClipCarried } from "./solidClipCarried";
import { solidClipLost } from "./solidClipLost";
import { solidClipPlace } from "./solidClipPlace";

/** Clip one face by one run of the rail. */
export function solidClipClip(
  body: IAutoMovieSolidBody.IBody,
  face: number,
  run: IAutoMovieSolidClip.IRailPoint[],
  along: (
    a: IAutoMovieSolidClip.IRailPoint,
    b: IAutoMovieSolidClip.IRailPoint,
  ) => IAutoMovieSolidCycle.INeighbour,
): IAutoMovieResult<SolidClipDisposition, IAutoMovieGeometryError, null> {
  const f: IAutoMovieSolidBody.IFace = body.faces[face]!;
  const period: number | undefined = f.surface.period;
  const entry: IAutoMovieSolidClip.IRailPoint = run[0]!;
  const exit: IAutoMovieSolidClip.IRailPoint = run[run.length - 1]!;

  // Both crossings into the cycle they lie on.
  const inPlace: [IAutoMovieSolidCycle.ICycle, number] | null = solidClipPlace(
    body,
    face,
    entry,
  );
  const outPlace: [IAutoMovieSolidCycle.ICycle, number] | null = solidClipPlace(
    body,
    face,
    exit,
  );
  if (inPlace === null || outPlace === null)
    return refuseGeometry("construction", `face ${f.surface.name} has no trim for the rail to cross`);
  // A run that joins two trims cuts nothing off by itself; `trim` pairs it with the next such run.
  if (inPlace[0] !== outPlace[0]) return { success: true, value: "across" };
  const cycle: IAutoMovieSolidCycle.ICycle = inPlace[0];
  const ia: number = cycle.vertices.indexOf(entry.vertex);
  const ib: number = cycle.vertices.indexOf(exit.vertex);
  if (ia < 0 || ib < 0)
    return refuseGeometry("construction", `the rail's run on face ${f.surface.name} does not meet its trim at both ends (entry at ${ia}, exit at ${ib})`);
  const off: IAutoMovieSolidClip.IRailPoint | undefined = run.find(
    (p: IAutoMovieSolidClip.IRailPoint): boolean => !p.chart.has(face),
  );
  if (off !== undefined)
    return refuseGeometry("construction", `the rail's run on face ${f.surface.name} holds a point at phase ${off.phase} with no chart on that face (faces ${off.faces.join(", ")})`);
  const short: boolean =
    cycle.chart.length !== cycle.vertices.length ||
    cycle.neighbours.length !== cycle.vertices.length;
  if (short)
    return refuseGeometry("construction", `face ${f.surface.name}'s trim holds ${cycle.vertices.length} vertices, ${cycle.chart.length} chart points and ${cycle.neighbours.length} neighbours`);

  // The two candidates: the arc from the exit round to the entry, then the
  // run; or the arc from the entry to the exit, then the run backwards.
  const m: number = cycle.vertices.length;
  /** List trim positions from `from` to `to` in the trim's order. */
  function arc(from: number, to: number): number[] {
    const out: number[] = [];
    for (let k: number = from; ; k = (k + 1) % m) {
      out.push(k);
      if (k === to) break;
    }
    return out;
  }
  const inner: IAutoMovieSolidClip.IRailPoint[] = run.slice(1, -1);
  /** Build a candidate cycle from trim positions and a run. */
  function build(
    positions: number[],
    tail: IAutoMovieSolidClip.IRailPoint[],
    head: IAutoMovieSolidClip.IRailPoint,
    last: IAutoMovieSolidClip.IRailPoint,
  ): IAutoMovieSolidCycle.ICycle {
    const vertices: number[] = positions.map(
      (k: number): number => cycle.vertices[k]!,
    );
    const chart: [number, number][] = positions.map(
      (k: number): [number, number] => cycle.chart[k]!,
    );
    const neighbours: IAutoMovieSolidCycle.INeighbour[] = positions
      .slice(0, -1)
      .map(
        (k: number): IAutoMovieSolidCycle.INeighbour => cycle.neighbours[k]!,
      );
    // The arc's segments stay on the exact boundary the trim lies on; the run's are this clip's own chords.
    const segments: (IAutoMovieSolidCycle.IExactSegment | null)[] = positions
      .slice(0, -1)
      .map((k: number): IAutoMovieSolidCycle.IExactSegment | null =>
        solidCyclePiece(cycle, k),
      );
    const chain: IAutoMovieSolidClip.IRailPoint[] = [head, ...tail, last];
    for (let k: number = 0; k + 1 < chain.length; k++) {
      if (k > 0) {
        vertices.push(chain[k]!.vertex);
        chart.push(chain[k]!.chart.get(face)!);
      }
      neighbours.push(along(chain[k]!, chain[k + 1]!));
      segments.push(null);
    }
    // One branch of the periodic phase along the whole cycle.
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
      kind: cycle.kind,
      vertices,
      chart,
      neighbours,
      ...(cycle.along === undefined ? {} : { along: cycle.along }),
      ...solidClipCarried(segments),
    };
  }
  const one: IAutoMovieSolidCycle.ICycle = build(
    arc(ib, ia),
    inner,
    entry,
    exit,
  );
  const two: IAutoMovieSolidCycle.ICycle = build(
    arc(ia, ib),
    [...inner].reverse(),
    exit,
    entry,
  );

  // The candidate that keeps the side past the rail and removes the side before it.
  const probe: IAutoMovieSolidClip.IRailPoint | undefined =
    inner[Math.floor(inner.length / 2)];
  let chosen: IAutoMovieSolidCycle.ICycle = one;
  if (probe !== undefined && probe.across !== undefined) {
    /** Read a rail point's mesh position. */
    function at(p: IAutoMovieSolidClip.IRailPoint): number[] {
      return body.mesh.positions.slice(3 * p.vertex, 3 * p.vertex + 3);
    }
    const gap = (
      a: IAutoMovieSolidClip.IRailPoint,
      b: IAutoMovieSolidClip.IRailPoint,
    ): number =>
      Math.hypot(
        ...[0, 1, 2].map((i: number): number => at(a)[i]! - at(b)[i]!),
      );
    const index: number = run.indexOf(probe);
    const side: number =
      SOLID_CLIP_SIDE *
      Math.min(gap(probe, run[index - 1]!), gap(probe, run[index + 1]!));
    const c: [number, number] = probe.chart.get(face)!;
    const e: [number, number] = probe.across;
    const second: ReturnType<typeof keepsSolidClipSide> = keepsSolidClipSide(two, c, e, side, period);
    if (!second.success) return second;
    const first: ReturnType<typeof keepsSolidClipSide> = keepsSolidClipSide(one, c, e, side, period);
    if (!first.success) return first;
    if (second.value && !first.value) chosen = two;
    else if (!first.value)
      return refuseGeometry("construction", `neither side of the rail's run on face ${f.surface.name} keeps the face past the rail`);
    // Both keep the side past the rail where the run's two crossings lie on a trim whose removed side the run stands outside, as a
    // cut under a port's band runs over the host's skin below the port's hole: one candidate is the hole widened by the cut, the
    // other the cut alone, which would give the face back the hole's whole inside. A cut only takes more of a face away, so the one
    // that removes everything the trim removed is kept.
    else if (second.value) {
      const secondLost: ReturnType<typeof solidClipLost> = solidClipLost(cycle, two, period);
      if (!secondLost.success) return secondLost;
      const firstLost: ReturnType<typeof solidClipLost> = solidClipLost(cycle, one, period);
      if (!firstLost.success) return firstLost;
      if (secondLost.value < firstLost.value) chosen = two;
    }
  }
  f.cycles.splice(f.cycles.indexOf(cycle), 1, chosen);
  return { success: true, value: "clipped" };
}
