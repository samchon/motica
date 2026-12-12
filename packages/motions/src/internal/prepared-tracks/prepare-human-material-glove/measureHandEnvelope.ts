import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePropBox,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanGloveMaterialKey } from "../../glove-fit/IHumanGloveMaterialKey";
import type { IHumanGloveProbe } from "../../glove-fit/IHumanGloveProbe";
import { preparePlacePreparedBone } from "../../prepared-track-sampling/preparePlacePreparedBone";
import type { IBodyEnvelope } from "./IBodyEnvelope";
import type { IGloveProbes } from "./IGloveProbes";
import type { IGloveTimes } from "./IGloveTimes";
import { placeGloveProbe } from "./placeGloveProbe";
import { projectSection } from "./projectSection";
import { refuse } from "./refuse";
import { vector } from "./vector";

/** Measure the actual laid limb against the cuff and the common chamber. */
export function measureHandEnvelope(
  probes: readonly IHumanGloveProbe[],
  placeBones: IGloveProbes["place"],
  project: (point: IAutoMovieVector3) => IAutoMovieVector3,
  relative: (world: IAutoMovieRigidTransform) => IAutoMovieRigidTransform,
  readPosture: (time: number) => IAutoMovieMotionHumanPosture,
  wrist: ReturnType<typeof preparePlacePreparedBone>,
  palm: IAutoMovieVector3,
  samples: readonly IHumanGloveMaterialKey[],
  { ready, opening, clear }: IGloveTimes,
  firstCuff: number,
  lastCuff: number,
  offset: number,
): IAutoMovieResult<readonly (readonly IBodyEnvelope[])[], IAutoMovieMotionError, null> {
  const plane: number = firstCuff - AutoMovieEngineFilmTolerance.SITE;
  function read(time: number): IAutoMovieResult<IBodyEnvelope[], IAutoMovieMotionError, null> {
    const posture: IAutoMovieMotionHumanPosture = readPosture(time);
    if (time === opening) {
      const point = AutoMovieEngineRigidTransform.preparePoint(wrist(posture))(palm);
      const gap: number = vector.length(project(point));
      if (gap > AutoMovieEngineFilmTolerance.SITE)
        return refuse("opening", gap, "land the palm centre on the measured cuff at the opening cue", offset + time, point);
    }
    const frames: IAutoMovieRigidTransform[] = placeBones(posture);
    const envelopes: IBodyEnvelope[] = [];
    for (const probe of probes) {
      const placed = placeGloveProbe(frames, probe);
      const transform = relative(placed);
      const tight: IAutoMoviePropBox = probe.bounds(transform);
      if (probe.digit && time === ready && tight.max.z >= firstCuff)
        return refuse("opening", time, "align the entire hand outside the material cuff before insertion", offset + time, placed.position);
      if (probe.digit && time >= clear && tight.min.z <= lastCuff)
        return refuse("opening", time, "place the entire displayed hand past the material cuff at clear", offset + time, placed.position);
      envelopes.push(projectSection(probe.corners, transform, tight, plane));
    }
    return { success: true, value: envelopes };
  }
  const observations: IBodyEnvelope[][] = [];
  for (const { time } of samples) {
    const observed = read(time);
    if (!observed.success) return observed;
    observations.push(observed.value);
  }
  const swept: IBodyEnvelope[][] = observations.slice(0, 1);
  for (let index = 1; index < observations.length; ++index) {
    const at = observations[index]!;
    const before = observations[index - 1]!;
    const midway = read(
      (samples[index - 1]!.time + samples[index]!.time) / 2,
    );
    if (!midway.success) return midway;
    swept.push(at.map((current, shape): IBodyEnvelope => {
      const first: IBodyEnvelope = before[shape]!;
      const middle: IBodyEnvelope = midway.value[shape]!;
      return {
        minX: Math.min(first.minX, middle.minX, current.minX),
        maxX: Math.max(first.maxX, middle.maxX, current.maxX),
        minY: Math.min(first.minY, middle.minY, current.minY),
        maxY: Math.max(first.maxY, middle.maxY, current.maxY),
        near: Math.min(first.near, middle.near, current.near),
        depth: Math.max(first.depth, middle.depth, current.depth),
      };
    }));
  }
  return { success: true, value: swept };
}
