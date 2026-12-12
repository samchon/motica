import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanAidWalk,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../../../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";
import { UP } from "../../../reference-frames/UP";
import type { IAdvance } from "./IAdvance";
import type { ITrajectory } from "./ITrajectory";
import { prepareBracedAdvance } from "./prepareBracedAdvance";
import { refuse } from "./refuse";

/**
 * Resolve the same lift, touchdown and stationary windows for prop and body.
 */
export function trajectory(
  start: IAutoMovieRigidTransform,
  props: IAutoMovieMotionHumanAidWalk,
): IAutoMovieResult<ITrajectory, IAutoMovieMotionError, ITrajectory | null> {
  const first: IAutoMovieMotionHumanAidWalk.IStation | undefined =
    props.stations[0];
  if (first === undefined)
    return refuse("stations", 0, "an aided route needs at least one station");
  const ready: number = first.duration / 4;
  const walker: boolean = props.kind === "walker";
  let t: number = ready;
  let old: IAutoMovieRigidTransform = start;
  const moves: IAdvance[] = [];
  const about: (angleDeg: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(UP);
  for (const [index, station] of props.stations.entries()) {
    const heading: number = station.turn ?? 0;
    const allotted: IAutoMovieResult<number, IAutoMovieMotionError, null> =
      admitHumanNumericRange(`stations[${index}].duration`, station.duration, {
        kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
      });
    if (!allotted.success) return partial(allotted);
    const duration: number = allotted.value / (walker ? 3 : 2);
    // The aid moves rigidly with the walker: displaced by the station and
    // turned about the entry station (`origin`), or about its own staged
    // frame when none is given: p' = p + d + (R - I)(p - origin).
    const turn: IAutoMovieQuaternion = about(heading);
    const pivot: IAutoMovieVector3 = props.origin ?? start.position;
    const pose: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.add(pivot, {
          x: station.x,
          y: 0,
          z: station.z,
        }),
        AutoMovieEngineQuaternion.rotateVector(
          turn,
          AutoMovieEngineVector3.subtract(start.position, pivot),
        ),
      ),
      rotation: AutoMovieEngineQuaternion.multiply(turn, start.rotation),
    };
    const parked: number = t + allotted.value;
    const pause: number = station.pause ?? 0;
    const pauseAxis: string = `stations[${index}].pause`;
    const admittedPause: IAutoMovieResult<number, IAutoMovieMotionError, null> =
      admitHumanNumericRange(pauseAxis, pause, {
        kind: "range", minimum: 0, maximum: null, unit: "s",
      });
    if (!admittedPause.success) return partial(admittedPause);
    const next: number = parked + pause;
    if (pause > 0 && next <= parked)
      return partial(refuseHumanMotion({
        kind: "parameter",
        axis: pauseAxis,
        value: pause,
        reason: "the hold must advance the route clock",
        fix: "give the hold a duration that advances its closing second",
      }));
    const axis: string = `stations[${index}].brace`;
    const timing: IAutoMovieResult<number, IAutoMovieMotionError, null> | undefined = station.brace === undefined
      ? undefined
      : admitHumanNumericRange(`${axis}.advance`, station.brace.advance, {
        kind: "range", minimum: 0, maximum: allotted.value, unit: "s", open: "both",
      });
    if (timing?.success === false) return partial(timing);
    const advance: number = timing?.value ?? duration * (walker ? 1 : 2 / 3);
    const planted: number = t + advance;
    const brace: ReturnType<typeof prepareBracedAdvance> | undefined = station.brace === undefined
      ? undefined
      : prepareBracedAdvance(station.brace, axis, planted, parked);
    if (brace?.success === false) return partial(brace);
    moves.push({
      start: t,
      end: planted,
      from: old,
      to: pose,
      ...(brace === undefined ? {} : { brace: brace.value }),
      pause: pause === 0 ? undefined : { start: parked, end: next },
    });
    old = pose;
    t = next;
  }
  return { success: true, value: { ready, moves } };

  function partial(
    refused: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): IAutoMovieResult.IFailure<ITrajectory | null, IAutoMovieMotionError> {
    return { ...refused, value: moves.length === 0 ? null : { ready, moves } };
  }
}
