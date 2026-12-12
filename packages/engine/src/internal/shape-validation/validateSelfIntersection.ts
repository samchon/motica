import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieCapsuleProxyPair,
  IAutoMovieSkeletonTopology,
  IAutoMovieValidateSelfIntersection,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { prepareWindowSampleTimes } from "../keyframes/motion-sampling/prepareWindowSampleTimes";
import { indexSkeletonTopology } from "../kinematics/forward-kinematics/indexSkeletonTopology";
import { DEFAULT_FRAME_RATE } from "../production-clock/DEFAULT_FRAME_RATE";
import { roundToThousandths } from "../scalar-arithmetic/scalarArithmetic/roundToThousandths";
import { closestSegmentDistanceSquared } from "../segment-geometry/closestSegmentDistanceSquared/closestSegmentDistanceSquared";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { admitMotionSampleRate } from "../validation-shared/admitMotionSampleRate";
import { prepareValidationPose } from "../validation-shared/prepareValidationPose";
import { validateCapsule } from "./validateCapsule";

/**
 * Sample valid capsule pairs through FK and warn when segment distance is
 * less than summed radii. A nonpositive rate yields a range finding before
 * the pose sweep.
 */
export function validateSelfIntersection(
  props: IAutoMovieValidateSelfIntersection.IProps,
): IAutoMovieConstraintValidation {
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const suppressed: boolean = props.physicsIntent !== undefined;
  const sampleRate: number =
    props.sampleRate === undefined ? DEFAULT_FRAME_RATE : props.sampleRate;
  const path: string = props.path ?? "$input";
  const skeletonBones: Set<AutoMovieHumanoidBone> = new Set(
    props.skeleton.bones.map(
      (bone: IAutoMovieBone): AutoMovieHumanoidBone => bone.bone,
    ),
  );

  if (!admitMotionSampleRate(collector, path, sampleRate))
    return collector.toValidation();

  const topology: IAutoMovieSkeletonTopology =
    indexSkeletonTopology(props.skeleton);
  const reachableBones = topology.reachableBones;

  // Stage 1: admit each pair's capsules.
  const measured: number[] = [];
  props.pairs.forEach(
    (pair: IAutoMovieCapsuleProxyPair, pairIndex: number): void => {
      const pp: string = `${path}.pairs[${pairIndex}]`;
      const firstValid: boolean = validateCapsule(
        pair.first,
        `${pp}.first`,
        skeletonBones,
        reachableBones,
        collector,
      );
      const secondValid: boolean = validateCapsule(
        pair.second,
        `${pp}.second`,
        skeletonBones,
        reachableBones,
        collector,
      );
      if (firstValid && secondValid) measured.push(pairIndex);
    },
  );
  if (measured.length === 0) return collector.toValidation();

  // Stage 2: pose every sample once for all admitted pairs.
  const readPose = prepareValidationPose(props, topology);
  const sampleTimes: number[] = prepareWindowSampleTimes(
    0,
    props.motion.duration,
    sampleRate,
  );
  const positions: IAutoMovieVector3[][] = sampleTimes.map(
    (time: number): IAutoMovieVector3[] =>
      readPose(time).map((bone) => bone.worldPosition),
  );

  // A deliberate near-contact is still posed, so a malformed motion refuses.
  if (suppressed) return collector.toValidation();

  // Stage 3: measure each admitted pair at every sample.
  for (const pairIndex of measured) {
    const pair: IAutoMovieCapsuleProxyPair = props.pairs[pairIndex]!;
    const pp: string = `${path}.pairs[${pairIndex}]`;
    const firstFrom = reachableBones.lastIndexOf(pair.first.from);
    const firstTo = reachableBones.lastIndexOf(pair.first.to);
    const secondFrom = reachableBones.lastIndexOf(pair.second.from);
    const secondTo = reachableBones.lastIndexOf(pair.second.to);
    const minimum: number = pair.first.radius + pair.second.radius;
    const threshold = minimum * minimum;
    sampleTimes.forEach((time: number, sampleIndex: number): void => {
      const resolved: IAutoMovieVector3[] = positions[sampleIndex]!;
      const squared: number = closestSegmentDistanceSquared(
        resolved[firstFrom]!,
        resolved[firstTo]!,
        resolved[secondFrom]!,
        resolved[secondTo]!,
      );
      if (squared < threshold) {
        const distance: number = Math.sqrt(squared);
        collector.warn(
          "physics",
          `${pp}.samples[${sampleIndex}].distance`,
          `capsule centerline distance must stay >= ${roundToThousandths(minimum)}m at t=${roundToThousandths(time)}s (body parts may legitimately near-contact in close choreography; mark physicsIntent if it is deliberate)`,
          distance,
          minimum - distance,
        );
      }
    });
  }

  return collector.toValidation();
}
