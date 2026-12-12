import type {
  IAutoMovieKeyframe,
  IAutoMovieMotion,
  IAutoMovieSkeleton,
  IAutoMovieValidateMotion,
  IAutoMovieValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { prepareValidatePose } from "../pose-admission/prepareValidatePose";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { validateExpression } from "../validation-shared/validateExpression";
import { checkAngularSpeed } from "./checkAngularSpeed";
import { validateKeyframeBezier } from "./validateKeyframeBezier";

/**
 * Admit the motion's skeleton, positive duration, ordered in-range times,
 * bezier controls, frame pose/expression and adjacent-axis speed.
 */
export function validateMotion(
  props: IAutoMovieValidateMotion.IProps,
): IAutoMovieValidation {
  const path: string = "$input";
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const {
    motion,
    skeleton,
  }: { motion: IAutoMovieMotion; skeleton: IAutoMovieSkeleton } = props;

  if (motion.skeleton !== skeleton.id)
    collector.push(
      "type",
      `${path}.skeleton`,
      `motion skeleton "${motion.skeleton}" does not match target skeleton "${skeleton.id}"`,
      motion.skeleton,
    );
  if (motion.duration <= 0)
    collector.push(
      "temporal",
      `${path}.duration`,
      `motion duration must be > 0 seconds, but was ${motion.duration}`,
      motion.duration,
    );
  if (motion.keyframes.length < 2)
    collector.push(
      "temporal",
      `${path}.keyframes`,
      `motion must have at least two keyframes, but had ${motion.keyframes.length}`,
      motion.keyframes.length,
    );

  let validateKeyframePose: ReturnType<typeof prepareValidatePose> | undefined;
  let previousTime: number = -Infinity;
  motion.keyframes.forEach((kf: IAutoMovieKeyframe, i: number): void => {
    const kp: string = `${path}.keyframes[${i}]`;
    if (kf.time < 0 || kf.time > motion.duration)
      collector.push(
        "temporal",
        `${kp}.time`,
        `keyframe time must be within [0, ${motion.duration}]s, but was ${kf.time}`,
        kf.time,
      );
    if (kf.time <= previousTime)
      collector.push(
        "temporal",
        `${kp}.time`,
        `keyframe times must strictly increase; ${kf.time} is not greater than the previous ${previousTime}`,
        kf.time,
      );
    validateKeyframeBezier(kf, kp, collector);

    validateKeyframePose ??= prepareValidatePose(skeleton);
    validateKeyframePose({ pose: kf.pose, path: `${kp}.pose`, collector });
    // The sampler interpolates bones and root only, so a keyed helper would
    // be dropped between keys.
    if (kf.pose.helpers !== undefined && kf.pose.helpers.length !== 0)
      collector.push(
        "type",
        `${kp}.pose.helpers`,
        "a motion keyframe cannot articulate helpers: motion sampling carries humanoid bones only; move helpers by expression joints",
        kf.pose.helpers.length,
      );
    if (kf.expression !== null)
      validateExpression({
        expression: kf.expression,
        path: `${kp}.expression`,
        collector,
      });

    if (i > 0) checkAngularSpeed(motion, i, kp, collector);
    previousTime = kf.time;
  });

  return collector.toValidation();
}
