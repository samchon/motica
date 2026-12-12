import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieCapsuleProxy,
  IAutoMovieResolvedBone,
  IAutoMovieSkeletonTopology,
  IAutoMovieValidateGroundContact,
  IAutoMovieConstraintValidation,
  IAutoMovieVector3,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineSpace } from "../../space/AutoMovieEngineSpace";
import { AutoMovieEngineShapeValidation } from "../../validation/AutoMovieEngineShapeValidation";
import { prepareWindowSampleTimes } from "../keyframes/motion-sampling/prepareWindowSampleTimes";
import { indexSkeletonTopology } from "../kinematics/forward-kinematics/indexSkeletonTopology";
import { DEFAULT_FRAME_RATE } from "../production-clock/DEFAULT_FRAME_RATE";
import { roundToThousandths } from "../scalar-arithmetic/scalarArithmetic/roundToThousandths";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { admitMotionSampleRate } from "../validation-shared/admitMotionSampleRate";
import { prepareValidationPose } from "../validation-shared/prepareValidationPose";
import { DEFAULT_FOOT_BONES } from "./DEFAULT_FOOT_BONES";
import type { IGroundPenetration } from "./IGroundPenetration";

/**
 * Sample FK and compare configured foot points and valid capsule endpoints to
 * scalar/height-source ground minus tolerance. A nonpositive rate yields a
 * range finding before the pose sweep.
 */
export function validateGroundContact(
  props: IAutoMovieValidateGroundContact.IProps,
): IAutoMovieConstraintValidation {
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const suppressed: boolean = props.physicsIntent !== undefined;
  const footBones: readonly AutoMovieHumanoidBone[] =
    props.footBones ?? DEFAULT_FOOT_BONES;
  const tolerance: number = props.tolerance ?? 0;
  const sampleRate: number = props.sampleRate ?? DEFAULT_FRAME_RATE;
  const path: string = props.path ?? "$input";
  const groundAt: (x: number, z: number) => number =
    AutoMovieEngineSpace.groundFunction(props.groundY ?? 0);
  const topology: IAutoMovieSkeletonTopology = indexSkeletonTopology(
    props.skeleton,
  );

  // Capsule endpoints are gated up front, exactly like the self-intersection
  // and body-collision validators: a detached or missing endpoint is an error,
  // never a silent skip, so the sweep only ever reads FK-resolved positions.
  const capsules: readonly IAutoMovieCapsuleProxy[] = props.capsules ?? [];
  const skeletonBones: Set<AutoMovieHumanoidBone> = new Set(
    props.skeleton.bones.map(
      (bone: IAutoMovieBone): AutoMovieHumanoidBone => bone.bone,
    ),
  );
  const reachableBones = topology.reachableBones;
  const readPose = prepareValidationPose(props, topology);
  const capsuleValid: boolean[] = capsules.map(
    (capsule: IAutoMovieCapsuleProxy, capsuleIndex: number): boolean =>
      AutoMovieEngineShapeValidation.validateCapsule(
        capsule,
        `${path}.capsules[${capsuleIndex}]`,
        skeletonBones,
        reachableBones,
        collector,
      ),
  );

  const rateValid: boolean = admitMotionSampleRate(collector, path, sampleRate);
  if (!rateValid) return collector.toValidation();

  const feet = footBones.map((bone) => ({
    bone,
    place: reachableBones.lastIndexOf(bone),
  }));
  const endpoints = capsules.map((capsule) => [
    reachableBones.lastIndexOf(capsule.from),
    reachableBones.lastIndexOf(capsule.to),
  ]);
  prepareWindowSampleTimes(0, props.motion.duration, sampleRate).forEach(
    (time: number, index: number): void => {
      const resolved = readPose(time);
      for (const { bone, place } of feet) {
        const foot: IAutoMovieResolvedBone | undefined = resolved[place];
        if (foot === undefined) continue;
        const y: number = foot.worldPosition.y;
        const ground: number = groundAt(
          foot.worldPosition.x,
          foot.worldPosition.z,
        );
        const minY: number = ground - tolerance;
        if (y < minY && !suppressed)
          collector.warn(
            "physics",
            `${path}.samples[${index}].${bone}.worldPosition.y`,
            `${bone} world y must stay >= ${minY} at t=${roundToThousandths(time)}s (ground ${ground}, tolerance ${tolerance}; a foot usually should not pass through the ground; mark physicsIntent if it is deliberate)`,
            y,
            minY - y,
          );
      }

      capsules.forEach(
        (capsule: IAutoMovieCapsuleProxy, capsuleIndex: number): void => {
          if (!capsuleValid[capsuleIndex]) return;
          // Penetration is linear along a straight capsule over a flat plane or a
          // linear ramp, so its deepest point is at an endpoint: sampling both
          // ends against the (possibly sloped) ground finds the worst dip exactly
          // for a single surface and closely for a heightfield.
          const worst: IGroundPenetration = endpoints[capsuleIndex]!.reduce(
            (
              deepest: IGroundPenetration | null,
              endpoint: number,
            ): IGroundPenetration => {
              const position: IAutoMovieVector3 =
                resolved[endpoint]!.worldPosition;
              const surfaceY: number = position.y - capsule.radius;
              const minY: number = groundAt(position.x, position.z) - tolerance;
              const candidate: IGroundPenetration = {
                surfaceY,
                minY,
                depth: minY - surfaceY,
              };
              return deepest === null || candidate.depth > deepest.depth
                ? candidate
                : deepest;
            },
            null,
          )!;
          if (worst.depth > 0 && !suppressed)
            collector.warn(
              "physics",
              `${path}.samples[${index}].capsules[${capsuleIndex}].lowestY`,
              `capsule (${capsule.from} to ${capsule.to}) lowest surface y must stay >= ${roundToThousandths(worst.minY)} at t=${roundToThousandths(time)}s (radius ${capsule.radius}, tolerance ${tolerance}; a body part usually should not pass through the ground; mark physicsIntent if it is deliberate)`,
              worst.surfaceY,
              worst.depth,
            );
        },
      );
    },
  );

  return collector.toValidation();
}
