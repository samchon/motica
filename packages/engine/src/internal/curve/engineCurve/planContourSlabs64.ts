import {
  type AutoMovieVector3Tuple,
  type IAutoMovieContourLoft64,
  type IAutoMoviePlanContourSlabs64Group,
  type IAutoMoviePlanContourSlabs64Props,
  type IAutoMoviePlanContourSlabs64Ring,
  type IAutoMoviePlanContourSlabs64Slab,
  type IAutoMoviePreparedContourEvent64,
} from "@automovie/interface";

import { AutoMovieEngineContourLoftCurves64 } from "../../../geometry/AutoMovieEngineContourLoftCurves64";
import { AutoMovieEngineContourSlit64 } from "../../../geometry/AutoMovieEngineContourSlit64";
import type { IPlanContourSlabs64Candidate } from "./IPlanContourSlabs64Candidate";
import type { IPlanContourSlabs64CandidatesCandidate } from "./IPlanContourSlabs64CandidatesCandidate";
import type { IPlanContourSlabs64Incident } from "./IPlanContourSlabs64Incident";
import type { IPlanContourSlabs64Slice } from "./IPlanContourSlabs64Slice";
import { admitContourIntervals64 } from "./admitContourIntervals64";
import { explicitContourGroups64 } from "./explicitContourGroups64";

/**
 * Plan contour slabs from explicit incidence or the nearest-ring policy.
 *
 * Explicit mode uses exact event brackets and local loop ordinals. Missing or
 * conflicting partitions stay diagnosed gaps.
 */
export function planContourSlabs64(
  props: IAutoMoviePlanContourSlabs64Props,
  sourceOrdinalBySlab?: Map<number, number>,
  intervalSlabs?: readonly (number | undefined)[],
): IAutoMoviePlanContourSlabs64Slab[] {
  function separation(
    a: IAutoMoviePlanContourSlabs64Ring,
    b: IAutoMoviePlanContourSlabs64Ring,
  ): number {
    if (a.unsupported !== undefined || b.unsupported !== undefined)
      return Infinity;
    if (a === b) return 0;
    const ap: AutoMovieVector3Tuple[] = AutoMovieEngineContourLoftCurves64.sample(
      AutoMovieEngineContourLoftCurves64.curve(a.points),
      16,
    ),
      bp: AutoMovieVector3Tuple[] = AutoMovieEngineContourLoftCurves64.sample(
        AutoMovieEngineContourLoftCurves64.curve(b.points),
        16,
      );
    function directed(p: AutoMovieVector3Tuple[], q: AutoMovieVector3Tuple[]): number {
      return (
        p.reduce(
          (sum: number, v: AutoMovieVector3Tuple): number =>
            sum +
            Math.min(
              ...q.map(
                (w: AutoMovieVector3Tuple, i: number): number =>
                  AutoMovieEngineContourSlit64.closest(v, w, q[(i + 1) % q.length]).distance,
              ),
            ),
          0,
        ) / p.length
      );
    }
    return (directed(ap, b.points) + directed(bp, a.points)) / 2;
  }
  const referenceSlice: Map<number, number> = new Map(
    props.slices.map(
      (s: IPlanContourSlabs64Slice, i: number): [number, number] => [s.y, i],
    ),
  );
  const plans: IAutoMoviePlanContourSlabs64Slab[] = [];
  const explicit: Map<number, IAutoMovieContourLoft64.IInterval> | undefined =
    admitContourIntervals64(props, sourceOrdinalBySlab, intervalSlabs);
  for (let k: number = 1; k < props.slices.length; k++) {
    const below: IPlanContourSlabs64Slice = props.slices[k - 1],
      above: IPlanContourSlabs64Slice = props.slices[k];
    const a: IAutoMoviePlanContourSlabs64Ring[] = props.rings[k - 1],
      b: IAutoMoviePlanContourSlabs64Ring[] = props.rings[k];
    if (explicit !== undefined) {
      plans.push({
        k,
        groups: explicitContourGroups64(
          explicit.get(k)!,
          a,
          b,
          props.events,
          props.declaredEvents,
        ),
      });
      continue;
    }
    const parent: number[] = Array.from(
      { length: a.length + b.length },
      (_: unknown, i: number): number => i,
    );
    function root(i: number): number {
      while (parent[i] !== i) i = parent[i];
      return i;
    }
    function connect(i: number, j: number): void {
      parent[root(j)] = root(i);
    }
    const reserved: Set<number> = new Set();
    const critical: IAutoMoviePreparedContourEvent64[] = (
      props.events ?? []
    ).filter((e: IAutoMoviePreparedContourEvent64): boolean =>
      e.unsupported === undefined
        ? e.y > below.y && e.y <= above.y
        : e.y0 < above.y && e.y1 >= above.y,
    );
    const eventNodes: Map<IAutoMoviePreparedContourEvent64, number[]> =
      new Map();
    const invalidEvents: Set<IAutoMoviePreparedContourEvent64> = new Set();
    for (const event of critical) {
      const nodes: number[] = [];
      if (event.unsupported !== undefined) {
        // Exact boundary ordinals remain addressable. Within a wider invalid
        // bracket, no nearest tracing may invent the missing event authority.
        for (const [incidents, saved, current, coordinate, offset] of [
          [event.below, event.y0, a, below.y, 0],
          [event.above, event.y1, b, above.y, a.length],
        ] as [
          IPlanContourSlabs64Incident[],
          number,
          IAutoMoviePlanContourSlabs64Ring[],
          number,
          number,
        ][])
          for (const id of saved === coordinate
            ? incidents.map((incident: IPlanContourSlabs64Incident): number => incident.loop)
            : incidents.length
              ? current.map(
                  (_: IAutoMoviePlanContourSlabs64Ring, i: number): number => i,
                )
              : [])
            if (!nodes.includes(id + offset)) nodes.push(id + offset);
        for (const node of nodes) {
          reserved.add(node);
          connect(nodes[0], node);
        }
        eventNodes.set(event, nodes);
        invalidEvents.add(event);
        continue;
      }
      for (const [incidents, refY, current, offset] of [
        [event.below, event.y0, a, 0],
        [event.above, event.y1, b, a.length],
      ] as [IPlanContourSlabs64Incident[], number, IAutoMoviePlanContourSlabs64Ring[], number][]) {
        const ref: IAutoMoviePlanContourSlabs64Ring[] =
          props.rings[referenceSlice.get(refY)!];
        const assigned: Set<number> = new Set();
        for (const incident of incidents) {
          const original: IAutoMoviePlanContourSlabs64Ring = ref[incident.loop];
          const candidates: IPlanContourSlabs64Candidate[] = current
            .map(
              (
                r: IAutoMoviePlanContourSlabs64Ring,
                i: number,
              ): { i: number; error: number } => ({
                i,
                error:
                  !assigned.has(i) && r.winding === incident.winding
                    ? separation(original, r)
                    : Infinity,
              }),
            )
            .sort(
              (
                x: { i: number; error: number },
                y: { i: number; error: number },
              ): number => x.error - y.error,
            );
          if (!candidates.length) {
            invalidEvents.add(event);
            continue;
          }
          assigned.add(candidates[0].i);
          const node: number = candidates[0].i + offset;
          if (!nodes.includes(node)) nodes.push(node);
        }
      }
      for (const n of nodes) {
        reserved.add(n);
        connect(nodes[0], n);
      }
      eventNodes.set(event, nodes);
    }
    const candidates: IPlanContourSlabs64CandidatesCandidate[] = [];
    for (let i: number = 0; i < a.length; i++)
      for (let j: number = 0; j < b.length; j++)
        if (
          !reserved.has(i) &&
          !reserved.has(a.length + j) &&
          a[i].unsupported === undefined &&
          b[j].unsupported === undefined &&
          a[i].winding === b[j].winding
        )
          candidates.push({ i, j, error: separation(a[i], b[j]) });
    candidates.sort(
      (
        x: { i: number; j: number; error: number },
        y: { i: number; j: number; error: number },
      ): number => x.error - y.error,
    );
    const usedA: Set<number> = new Set(),
      usedB: Set<number> = new Set();
    for (const pair of candidates)
      if (!usedA.has(pair.i) && !usedB.has(pair.j)) {
        connect(pair.i, a.length + pair.j);
        usedA.add(pair.i);
        usedB.add(pair.j);
      }
    const groups: Map<number, IAutoMoviePlanContourSlabs64Group> = new Map();
    for (let i: number = 0; i < parent.length; i++) {
      const key: number = root(i);
      if (!groups.has(key)) groups.set(key, { a: [], b: [], critical: [] });
      if (i < a.length) groups.get(key)!.a.push(i);
      else groups.get(key)!.b.push(i - a.length);
    }
    for (const [event, nodes] of eventNodes)
      if (nodes.length) {
        const group: IAutoMoviePlanContourSlabs64Group = groups.get(
          root(nodes[0]),
        )!;
        group.critical.push(event);
        if (invalidEvents.has(event))
          group.unsupported =
            event.unsupported ??
            "Critical-event incident curve representation cannot be traced";
      } else if (invalidEvents.has(event))
        groups.set(-(groups.size + 1), {
          a: [],
          b: [],
          critical: [event],
          unsupported:
            event.unsupported ??
            "Critical-event incident curve representation cannot be traced",
        });
    plans.push({ k, groups: [...groups.values()] });
  }

  return plans;
}
