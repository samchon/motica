import {
  IAutoMovieConstraintError,
  IAutoMovieMotion,
  IAutoMovieResult,
  IAutoMovieShot,
  type IAutoMovieCameraClearanceSampleTimes,
} from "@automovie/interface";

import { prepareWindowSampleTimes } from "../keyframes/motionSampling";
import { actorLoopIsClosed } from "./actorLoopIsClosed";
import { addSequenceBoundaries } from "./addSequenceBoundaries";
import { clearanceFinding } from "./clearanceFinding";
import { clipBoundFailure } from "./clipBoundFailure";
import { clipSequence } from "./clipSequence";

/**
 * Build the clearance sample clock of one shot: a function from a take's
 * camera motion to the strictly increasing shot-local seconds at which that
 * take must be inspected.
 *
 * The clock is the endpoint-inclusive fixed clock of `sampleRate` over
 * `duration`, refined by every key time of every actor motion, object clip
 * and the take's camera clip that falls strictly inside the shot, repeated
 * per cycle for a looping sequence. Each interval stays within one key
 * segment. Under admitted motion inputs, linear, step and named
 * non-overshooting easing keep translation and scale within their endpoint
 * ranges; quaternion rotation follows an arc instead of that chord and needs
 * the evaluator's separate rotation bound. This clock refuses `cubicBezier`
 * actor easing, `cubicspline` clip tracks and an open loop seam on a channel
 * the bound reads. It does not certify the evaluator's normalized-lerp or
 * changing-scale limits.
 *
 * The actor/object part is computed once and each take adds its camera
 * boundaries. Unboundable motion or clip interpolation and open seams identify
 * the responsible input. A loop cycle count must also be a non-negative safe
 * integer so incrementing its enumeration index can progress. This
 * representability gate is not a workload budget, and representable
 * populations can still exhaust host resources.
 */
export function cameraClearanceSampleTimes(
  props: IAutoMovieCameraClearanceSampleTimes.IProps,
): IAutoMovieResult<IPreparedClearanceClock, IAutoMovieConstraintError, null> {
  const motions = Object.entries(props.motions);
  for (const [node, motion] of motions) {
    const path = `$input.motions[${JSON.stringify(node)}]`;
    const cubic = motion.keyframes.findIndex((keyframe) => keyframe.easing === "cubicBezier");
    if (cubic >= 0)
      return failure(clearanceFinding(
        "type",
        `${path}.keyframes[${cubic}].easing`,
        "cubicBezier",
        `camera clearance cannot conservatively bound actor motion "${motion.id}" with cubicBezier easing; use linear, step, or named non-overshooting easing`,
        "Use linear, step, or a named non-overshooting easing",
      ));
    if (!actorLoopIsClosed(motion))
      return failure(clearanceFinding(
        "coverage",
        `${path}.loop`,
        motion.loop,
        `camera clearance cannot conservatively bound actor motion "${motion.id}" across an open loop seam; close its root translation and clearance radius`,
        "Close the root translation and clearance radius at the loop seam",
      ));
  }
  for (const [index, clip] of props.objectMotions.entries()) {
    const error = clipBoundFailure(clip, `$input.objectMotions[${index}]`, false, "its node translation and scale channels");
    if (error !== null) return failure(error);
  }
  // An unbounded rate or duration would never finish sampling, so it stays refused.
  if (props.sampleRate <= 0 || props.sampleRate === Infinity)
    return failure(clearanceFinding("range", "$input.cameraClearance.sampleRate", props.sampleRate,
      "Camera clearance sample rate must be greater than zero and bounded",
      "Use a positive bounded sample rate"));
  if (props.duration < 0 || props.duration === Infinity)
    return failure(clearanceFinding("range", "$input.duration", props.duration,
      "Camera clearance duration must be non-negative and bounded",
      "Use a non-negative bounded duration"));

  const fixed: number[] = prepareWindowSampleTimes(
    0,
    props.duration,
    props.sampleRate,
  );
  const shared = [...fixed];
  for (const [node, motion] of motions) {
    const error = addSequenceBoundaries(shared, props.duration, {
      duration: motion.duration,
      loop: motion.loop,
      times: motion.keyframes.map(
        (keyframe: IAutoMovieMotion["keyframes"][number]): number =>
          keyframe.time,
      ),
    }, `$input.motions[${JSON.stringify(node)}]`);
    if (error !== null) return failure(error);
  }
  for (const [index, clip] of props.objectMotions.entries()) {
    const error = addSequenceBoundaries(shared, props.duration, clipSequence(clip), `$input.objectMotions[${index}]`);
    if (error !== null) return failure(error);
  }
  const forTake: IPreparedClearanceClock["forTake"] = (cameraMotion, path) => {
    const result: number[] = [...shared];
    if (cameraMotion !== null) {
      const error = clipBoundFailure(cameraMotion, path, true, "its camera transform channels") ??
        addSequenceBoundaries(result, props.duration, clipSequence(cameraMotion), path);
      if (error !== null) return failure(error);
    }
    const times = result
      .sort((left: number, right: number): number => left - right)
      .filter(
        (time: number, index: number, sorted: number[]): boolean =>
          index === 0 || time !== sorted[index - 1],
      );
    return { success: true, value: times };
  };
  return { success: true, value: { fixed, forTake } };
}

interface IPreparedClearanceClock {
  /** Endpoint-inclusive base samples shared by every camera take. */
  fixed: readonly number[];

  /** Merge the shared clock with this camera's authored boundaries. */
  forTake(
    cameraMotion: IAutoMovieShot["cameraMotion"],
    path: string,
  ): IAutoMovieResult<number[], IAutoMovieConstraintError, null>;
}

function failure(error: IAutoMovieConstraintError): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
  return { success: false, value: null, errors: [error] };
}
