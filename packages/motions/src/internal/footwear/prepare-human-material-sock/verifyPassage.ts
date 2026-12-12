import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGeometry,
  AutoMovieEnginePhysics,
  AutoMovieEnginePlanarGeometry,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3 as vector,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  IAutoMovieMeshRayCaster,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareLayPreparedLimb } from "../../prepared-track-sampling/prepareLayPreparedLimb";
import type { ISockFaceScreen } from "../ISockFaceScreen";
import type { ISockObservedSolid } from "../ISockObservedSolid";
import { placeSockSolids } from "../placeSockSolids";
import { readSockFaceClearance } from "../readSockFaceClearance";
import { screenSockInterval } from "../screenSockInterval";
import type { ISockInterval } from "./ISockInterval";
import type { ISockObservation } from "./ISockObservation";
import type { ISockPassage } from "./ISockPassage";
import type { ISockProbe } from "./ISockProbe";
import type { ISockSample } from "./ISockSample";
import type { ISockSight } from "./ISockSight";
import { refuse } from "./refuse";

/** Check the displayed limb against the cloth intervals and the capped volume. */
export function verifyPassage(
  { body, entry, offset }: IAutoMovieMotionHumanActionContext,
  track: IAutoMovieMotionHumanPreparedLimb,
  probes: readonly ISockProbe[],
  samples: readonly ISockSample[],
  cuff: readonly number[],
  indices: number[],
  { ready, opening, clear, approach, first, last, sight }: ISockPassage,
): ReturnType<typeof refuse> | undefined {
  const lay: ReturnType<typeof prepareLayPreparedLimb> = prepareLayPreparedLimb(
    body,
    track,
  );
  const queries: AutoMovieEnginePhysicsGjkTypes.IAdmittedQueries =
    AutoMovieEnginePhysics.preparePhysicalShapeGjkAdmitted(
      AutoMovieEngineFilmTolerance.REFINEMENT,
    );
  const faces: number[][] = Array.from(
    { length: indices.length / 3 },
    (_, index): number[] => indices.slice(index * 3, index * 3 + 3),
  );
  // Place the displayed foot once at every second the passage reads, with the
  // cue that second breaks. Each check below refuses in reading order.
  const observed: ISockObservation[] = [];
  function observe(time: number): number {
    const seen: ISockSight = sight(lay(time, [], entry.posture));
    observed.push({
      ...seen,
      time,
      broken: brokenCue(time, seen.front, seen.back, seen.solids),
    });
    return observed.length - 1;
  }
  function brokenCue(
    time: number,
    front: IAutoMovieVector3,
    back: IAutoMovieVector3,
    solids: readonly ISockObservedSolid[],
  ): string | undefined {
    if (time === opening && (vector.length(front) > AutoMovieEngineFilmTolerance.SITE || back.z >= first))
      return "the displayed toe must reach the cuff before the heel";
    for (const [index, probe] of probes.entries()) {
      if (probe.part === "shin") continue;
      if (time === ready && solids[index]!.bounds.max.z >= first)
        return "align the whole foot outside the cuff at ready";
      if (time >= clear && (solids[index]!.bounds.min.z <= last || back.z <= last))
        return "the displayed heel and toe must lie fully past the cuff at clear";
    }
    return undefined;
  }
  // An interval reads its earlier key, its midpoint, any retreat's end and its
  // later key. It places its later key first.
  const start: number = observe(samples[0]!.time);
  const intervals: ISockInterval[] = [
    { before: samples[0]!, after: samples[0]!, read: [start], fresh: [start] },
  ];
  let prior: number = start;
  for (let index: number = 1; index < samples.length; ++index) {
    const previous: ISockSample = samples[index - 1]!;
    const sample: ISockSample = samples[index]!;
    const next: number = observe(sample.time);
    const times: number[] = [(previous.time + sample.time) / 2];
    if (previous.time < approach && approach < sample.time) times.push(approach);
    const between: number[] = times.map(observe);
    intervals.push({
      before: previous,
      after: sample,
      read: [prior, ...between, next],
      fresh: [next, ...between],
    });
    prior = next;
  }
  const solids: ISockObservedSolid[][] = observed.map(
    ({ solids }): ISockObservedSolid[] => solids,
  );
  const screens: ISockFaceScreen[][] = intervals.map(
    ({ before, after, read }): ISockFaceScreen[] =>
      screenSockInterval(faces, before.points, after.points, solids, read),
  );
  const admitted: ReturnType<typeof placeSockSolids> = placeSockSolids(
    probes,
    solids,
    screens.flat(),
    queries.admit,
  );
  // The cloth moves and its triangles stay: index them once at the first
  // clear sample, from that sample's own positions, and refit the index to
  // each later sample's, as FCL `ae86ecde78`
  // `BVH_model-inl.h:recursiveRefitTree_bottomup` does (#4717). A refitted
  // caster casts and attributes exactly as a fresh one over the same positions.
  const cleared: ISockInterval | undefined = intervals.find(
    ({ after }: ISockInterval): boolean => after.time >= clear,
  );
  const refit: ((positions: readonly number[]) => IAutoMovieMeshRayCaster) | undefined =
    cleared === undefined
      ? undefined
      : AutoMovieEngineGeometry.createMeshRayRefitter({
          positions: cleared.after.points.flatMap(vector.toTuple),
          indices,
          normals: null,
          uvs: null,
          skin: null,
        });
  for (const [order, { after, read, fresh }] of intervals.entries()) {
    for (const observation of fresh) {
      const { time, broken }: ISockObservation = observed[observation]!;
      if (broken !== undefined) return refuse("opening", offset + time, broken, offset + time);
    }
    for (const screen of screens[order]!) {
      const clearance: ReturnType<typeof readSockFaceClearance> =
        readSockFaceClearance(screen, probes, solids, admitted, queries);
      if (clearance.success) continue;
      const probe: ISockProbe = probes[clearance.probe]!;
      return refuse(
        "opening",
        clearance.distance,
        `sock face ${screen.face} leaves insufficient clearance for ${probe.bone}/${probe.id} at film second ${offset + after.time}`,
        offset + after.time,
      );
    }
    if (after.time < clear) continue;
    const next: ISockObservation = observed[read[read.length - 1]!]!;
    const rim: IAutoMovieVector3[] = cuff.map(
      (index): IAutoMovieVector3 => after.points[index]!,
    );
    const ray: IAutoMovieMeshRayCaster = refit!(
      after.points.flatMap(vector.toTuple),
    );
    // The cuff closes the shell for the membership test. A rearward ray
    // crosses that cap alone. A forward hit verifies the closed toe end.
    for (const point of [next.front, next.back, ...next.solids.flatMap(({ pose }, index): IAutoMovieVector3[] =>
      probes[index]!.part === "shin"
        ? []
        : [AutoMovieEngineRigidTransform.preparePoint(pose)(probes[index]!.interior)])]) {
      const origin: readonly number[] = vector.toTuple(point);
      if (!AutoMovieEnginePlanarGeometry.pointInPolygon(point, rim) ||
          ray.blocked(origin, [0, 0, -1], Infinity) ||
          !ray.blocked(origin, [0, 0, 1], Infinity))
        return refuse("opening", offset + after.time, "the displayed foot must stay within the sock's closed chamber", offset + after.time);
    }
  }
  return undefined;
}
