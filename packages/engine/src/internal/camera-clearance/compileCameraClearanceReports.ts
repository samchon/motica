import {
  IAutoMovieCamera,
  IAutoMovieCameraClearanceReport,
  IAutoMovieClip,
  IAutoMovieShot,
  IAutoMovieShotCoverage,
  IAutoMovieTrack,
  type IAutoMovieCameraClearanceEvaluation,
  type IAutoMovieCameraClearanceRuntime,
  type IAutoMovieCompileCameraClearanceReports,
  type IAutoMovieConstraintError,
  type IAutoMovieResolvedCamera,
  type IAutoMovieResult,
  type IAutoMovieSampledChannel,
} from "@automovie/interface";

import { prepareResolveCameraAt } from "../camera-moves/prepareResolveCameraAt";
import { ISampleClipSequence } from "../keyframes/clip-playback/ISampleClipSequence";
import { prepareSampleClipSequence } from "../keyframes/clip-playback/prepareSampleClipSequence";
import type { IClearanceClockSample } from "./IClearanceClockSample";
import type { IMeasuredObstacle } from "./IMeasuredObstacle";
import type { IObstacleState } from "./IObstacleState";
import type { IScheduledTake } from "./IScheduledTake";
import type { ITake } from "./ITake";
import { cameraClearanceSampleTimes } from "./cameraClearanceSampleTimes";
import { evaluateCameraClearanceOutcome } from "./evaluateCameraClearance";
import { measureObstacles } from "./measureObstacles";
import { prepareMovingBounds } from "./prepareMovingBounds";
import { refuseEvaluation } from "./refuseEvaluation";

export function compileCameraClearanceReports(
  props: IAutoMovieCompileCameraClearanceReports.IProps,
): IAutoMovieCameraClearanceReport[] | undefined {
  const baseline: number = props.out.items.length;
  function refused(): boolean {
    return props.out.items.slice(baseline).some((item) => item.severity === "error");
  }
  const takes: ITake[] = [];
  function addTake(
    id: string,
    path: string,
    motion: IAutoMovieShot["cameraMotion"],
    motionPath: string,
    supplied?: IAutoMovieCamera,
  ): void {
    const index: number = props.scene.cameras.findIndex(
      (candidate: IAutoMovieCamera): boolean => candidate.id === id,
    );
    if (index < 0) {
      props.out.push(
        "type",
        path,
        `camera "${id}" must be a camera the scene stages`,
        id,
      );
      return;
    }
    const camera: IAutoMovieCamera =
      supplied === undefined ? props.scene.cameras[index]! : supplied;
    if (camera.clearance !== undefined) takes.push({ camera, index, motion, motionPath });
  }
  addTake(
    props.hero.camera.id,
    "$input.hero.camera.id",
    props.hero.motion,
    "$input.hero.motion",
    props.hero.camera,
  );
  props.coverage.forEach((take: IAutoMovieShotCoverage, index: number): void =>
    addTake(take.camera, `$input.coverage[${index}].camera`, take.cameraMotion, `$input.coverage[${index}].cameraMotion`),
  );
  if (refused() || takes.length === 0) return undefined;
  const runtime: IAutoMovieCameraClearanceRuntime | undefined = props.runtime;
  if (runtime === undefined) {
    props.out.push(
      "type",
      "$input.cameraClearance",
      "a camera with a physical clearance envelope requires builder-owned geometry revision and fixed-clock context",
      undefined,
    );
    return undefined;
  }
  // An unbounded sample rate would never finish sampling, so it stays refused.
  if (!(runtime.sampleRate > 0 && Number.isFinite(runtime.sampleRate))) {
    props.out.push(
      "range",
      "$input.cameraClearance.sampleRate",
      "camera clearance sample rate must be greater than zero and bounded",
      runtime.sampleRate,
    );
    return undefined;
  }
  if (runtime.revision !== runtime.currentRevision) {
    for (const take of takes)
      props.out.push(
        "type",
        "$input.cameraClearance.currentRevision",
        `camera "${take.camera.id}" clearance read geometry revision "${runtime.revision}", but "${runtime.currentRevision}" is current; recompile against one current snapshot`,
        runtime.currentRevision,
      );
    return undefined;
  }

  props.objectMotions.forEach((clip: IAutoMovieClip, clipIndex: number): void =>
    clip.tracks.forEach((track: IAutoMovieTrack, trackIndex: number): void => {
      if (track.channel.kind === "node" && track.channel.path === "weights")
        props.out.push(
          "type",
          `$input.objectMotions[${clipIndex}].tracks[${trackIndex}].channel.path`,
          `camera clearance cannot conservatively bound morph weights in clip "${clip.id}" because the portable model carries no morph-target expansion envelope`,
          track.channel.path,
        );
    }),
  );
  if (refused()) return undefined;

  const measured: IMeasuredObstacle[] = measureObstacles(props);
  if (refused()) return undefined;

  let prepared: NonNullable<ReturnType<typeof cameraClearanceSampleTimes>["value"]>;
  let objects: ISampleClipSequence;
  let movers: (ReturnType<typeof prepareMovingBounds> | undefined)[];
  try {
    const preparedClock = cameraClearanceSampleTimes({
      duration: props.duration,
      sampleRate: runtime.sampleRate,
      motions: props.motions,
      objectMotions: props.objectMotions,
    });
    if (!preparedClock.success) {
      props.out.items.push(...preparedClock.errors);
      return undefined;
    }
    prepared = preparedClock.value;
    objects = prepareSampleClipSequence(
      props.objectMotions,
    );
    movers = measured.map(
      (obstacle: IMeasuredObstacle) =>
        obstacle.bounds === null
          ? prepareMovingBounds(
              obstacle,
              props.motions[obstacle.node.id],
              objects.keys,
            )
          : undefined,
    );
  } catch (error) {
    for (const take of takes) refuseEvaluation(props.out, take, error);
    return undefined;
  }

  function sampleObstacles(time: number): IAutoMovieResult<IObstacleState[], IAutoMovieConstraintError, null> {
    const sampled: (IAutoMovieSampledChannel | undefined)[] =
      objects.sample(time);
    const obstacles: IObstacleState[] = [];
    for (const [place, obstacle] of measured.entries()) {
      if (obstacle.bounds !== null) {
        obstacles.push({ node: obstacle.node.id, bounds: obstacle.bounds });
        continue;
      }
      const derived: ReturnType<ReturnType<typeof prepareMovingBounds>> = movers[place]!(sampled, time);
      if (!derived.success) return derived;
      obstacles.push({ node: obstacle.node.id, bounds: derived.value });
    }
    return { success: true, value: obstacles };
  }

  // Assign one obstacle place to the same instant in every take before
  // sampling. Materialize those places in take order, after the owning
  // camera sample succeeds, so an earlier refusal still wins.
  const scheduled: IScheduledTake[] = takes.map((take): IScheduledTake => {
    try {
      const preparedClock = prepared.forTake(take.motion, take.motionPath);
      if (!preparedClock.success)
        return { take, ready: false, errors: preparedClock.errors };
      const clock: IClearanceClockSample[] = preparedClock.value.map(
        (time) => ({ time, place: -1 }),
      );
      const cameraAt = prepareResolveCameraAt(
        take.camera.transform,
        take.motion,
        take.camera.id,
      );
      return { take, ready: true, cameraAt, clock };
    } catch (error) {
      return { take, ready: false, error };
    }
  });
  const shared: IClearanceClockSample[] = scheduled.flatMap((plan) =>
    plan.ready ? plan.clock : [],
  );
  // Equal seconds compare first, so infinite seconds compare equal too.
  shared.sort((left, right) =>
    left.time === right.time ? 0 : left.time - right.time,
  );
  let place: number = -1;
  let previous: IClearanceClockSample | undefined;
  for (const sample of shared) {
    if (
      previous === undefined ||
      previous.time !== sample.time
    )
      ++place;
    sample.place = place;
    previous = sample;
  }
  const obstacleSamples: (ReturnType<typeof sampleObstacles> | undefined)[] = [];

  const reports: IAutoMovieCameraClearanceReport[] = [];
  for (const scheduledTake of scheduled) {
    const { take } = scheduledTake;
    if (!scheduledTake.ready) {
      if ("errors" in scheduledTake) props.out.items.push(...scheduledTake.errors);
      else refuseEvaluation(props.out, take, scheduledTake.error);
      continue;
    }
    let report: IAutoMovieCameraClearanceReport;
    try {
      const samples: IAutoMovieCameraClearanceEvaluation["samples"][number][] =
        [];
      for (const sample of scheduledTake.clock) {
        const { time, place } = sample;
        const resolved: IAutoMovieResolvedCamera = scheduledTake.cameraAt(time);
        let obstacles: ReturnType<typeof sampleObstacles> | undefined = obstacleSamples[place];
        if (obstacles === undefined) {
          obstacles = sampleObstacles(time);
          obstacleSamples[place] = obstacles;
        }
        if (!obstacles.success) {
          props.out.items.push(...obstacles.errors);
          break;
        }
        samples.push({
          time,
          camera: {
            translation: resolved.position,
            rotation: resolved.rotation,
            scale: take.camera.transform.scale,
          },
          obstacles: obstacles.value,
        });
      }
      if (samples.length !== scheduledTake.clock.length) continue;
      const evaluated = evaluateCameraClearanceOutcome({
        camera: take.camera.id,
        envelope: take.camera.clearance!,
        revision: runtime.revision,
        currentRevision: runtime.currentRevision,
        sampleRate: runtime.sampleRate,
        duration: props.duration,
        samples,
      }, prepared.fixed);
      if (!evaluated.success) {
        props.out.items.push(...evaluated.errors.map((error) => ({
          ...error,
          path: `$staged.scene.cameras[${take.index}].clearance${error.path.slice("$input".length)}`,
        })));
        continue;
      }
      report = evaluated.value;
    } catch (error) {
      refuseEvaluation(props.out, take, error);
      continue;
    }
    for (const finding of report.findings)
      props.out.push(
        "range",
        `$staged.scene.cameras[${take.index}].clearance.${finding.part === "body" ? "body" : "parentRig"}`,
        `camera "${take.camera.id}" ${finding.part} contacts obstacle "${finding.obstacle}" over the inclusive interval [${finding.start}, ${finding.end}]s; change the path, rig, or scene clearance`,
        finding,
      );
    if (report.status === "clear") reports.push(report);
  }
  return refused() ? undefined : reports;
}
