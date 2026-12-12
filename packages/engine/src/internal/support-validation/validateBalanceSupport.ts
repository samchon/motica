import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMovieSkeletonTopology,
  IAutoMovieValidateBalanceSupport,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { prepareConvexHull2D } from "../convex-hull/hullQueries/prepareConvexHull2D";
import { preparePointHullDistance } from "../convex-hull/hullQueries/preparePointHullDistance";
import { prepareWindowSampleTimes } from "../keyframes/motion-sampling/prepareWindowSampleTimes";
import { indexSkeletonTopology } from "../kinematics/forward-kinematics/indexSkeletonTopology";
import { DEFAULT_FRAME_RATE } from "../production-clock/DEFAULT_FRAME_RATE";
import { roundToThousandths } from "../scalar-arithmetic/scalarArithmetic/roundToThousandths";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { admitMotionSampleRate } from "../validation-shared/admitMotionSampleRate";
import { prepareValidationPose } from "../validation-shared/prepareValidationPose";
import { CENTER_BONE_EXPECTED } from "./CENTER_BONE_EXPECTED";
import { CENTER_BONE_REACHABLE } from "./CENTER_BONE_REACHABLE";
import { DEFAULT_MARGIN } from "./DEFAULT_MARGIN";
import { MARGIN_EXPECTED } from "./MARGIN_EXPECTED";
import { SUPPORT_BONES_EXPECTED } from "./SUPPORT_BONES_EXPECTED";
import { SUPPORT_BONE_EXPECTED } from "./SUPPORT_BONE_EXPECTED";
import { SUPPORT_BONE_REACHABLE } from "./SUPPORT_BONE_REACHABLE";
import { prepareWeightedCenterOfMass } from "./prepareWeightedCenterOfMass";

/**
 * Sample FK within valid support windows, project a single-bone or weighted
 * joint-position center onto XZ, and warn beyond the support hull plus a
 * finite nonnegative margin in metres. Invalid rates and margins give range
 * findings.
 */
export function validateBalanceSupport(
  props: IAutoMovieValidateBalanceSupport.IProps,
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
  const topology: IAutoMovieSkeletonTopology = indexSkeletonTopology(
    props.skeleton,
  );
  const reachableBones = topology.reachableBones;
  const readPose = prepareValidationPose(props, topology);

  const sampleRateValid: boolean = admitMotionSampleRate(
    collector,
    path,
    sampleRate,
  );

  const centerOfMass = prepareWeightedCenterOfMass(reachableBones);
  const hullOf = prepareConvexHull2D();
  const reachable = new Map(
    reachableBones.map((bone, place) => [bone, place] as const),
  );
  for (const [supportIndex, support] of props.supports.entries()) {
    const sp: string = `${path}.supports[${supportIndex}]`;
    const centerBone: AutoMovieHumanoidBone | undefined = support.centerBone;
    const margin: number = support.margin ?? DEFAULT_MARGIN;
    // A single-bone override is validated for membership/reachability; the
    // default whole-body COM reads every resolved bone and needs no such gate.
    const centerMissing: boolean =
      centerBone !== undefined && !skeletonBones.has(centerBone);
    // A declared-but-detached bone (its parent chain never reaches a root) is
    // never returned by FK, so reading its resolved position would crash rather
    // than report the malformed rig. Gate on FK-reachability, not just
    // declaration.
    const centerUnreachable: boolean =
      centerBone !== undefined &&
      skeletonBones.has(centerBone) &&
      !reachable.has(centerBone);
    const emptySupport: boolean = support.supportBones.length === 0;
    let missingSupport: boolean = false;
    let unreachableSupport: boolean = false;
    const temporalInvalid: boolean = support.end <= support.start;
    const marginInvalid: boolean = margin < 0;

    if (centerMissing)
      collector.push(
        "type",
        `${sp}.centerBone`,
        CENTER_BONE_EXPECTED,
        centerBone,
      );
    if (centerUnreachable)
      collector.push(
        "type",
        `${sp}.centerBone`,
        CENTER_BONE_REACHABLE,
        centerBone,
      );
    if (emptySupport)
      collector.push(
        "type",
        `${sp}.supportBones`,
        SUPPORT_BONES_EXPECTED,
        support.supportBones,
      );
    const supportAt: number[] = [];
    for (const bone of support.supportBones) {
      const place = reachable.get(bone);
      if (!skeletonBones.has(bone)) {
        missingSupport = true;
        collector.push(
          "type",
          `${sp}.supportBones`,
          SUPPORT_BONE_EXPECTED,
          bone,
        );
      } else if (place === undefined) {
        unreachableSupport = true;
        collector.push(
          "type",
          `${sp}.supportBones`,
          SUPPORT_BONE_REACHABLE,
          bone,
        );
      } else supportAt.push(place);
    }
    if (temporalInvalid)
      collector.push(
        "temporal",
        sp,
        `support window must have end > start, but was [${support.start}, ${support.end}]`,
        { start: support.start, end: support.end },
      );
    if (marginInvalid)
      collector.push("range", `${sp}.margin`, MARGIN_EXPECTED, margin);
    if (
      !sampleRateValid ||
      centerMissing ||
      centerUnreachable ||
      emptySupport ||
      missingSupport ||
      unreachableSupport ||
      temporalInvalid ||
      marginInvalid
    )
      continue;

    // The engine's shared sampling grid (endpoint-inclusive, end-clamped):
    // the same clock footskate/ground/self-intersection step, so the physics
    // validators can never drift onto different frame boundaries.
    const times: number[] = prepareWindowSampleTimes(
      support.start,
      support.end,
      sampleRate,
    );
    const centerAt =
      centerBone === undefined ? undefined : reachable.get(centerBone);
    for (
      let sampleIndex: number = 0;
      sampleIndex < times.length;
      sampleIndex++
    ) {
      const time: number = times[sampleIndex]!;
      const resolved = readPose(time);
      const centerPosition =
        centerAt === undefined
          ? centerOfMass(resolved)
          : resolved[centerAt]!.worldPosition;
      // A convex hull also handles a single contact or a collinear pair.
      const hull = hullOf(
        supportAt.map((bone) => resolved[bone]!.worldPosition),
      );
      const distance = preparePointHullDistance(hull)(centerPosition);
      if (distance > margin && !suppressed) {
        const roundedMargin: number = roundToThousandths(margin);
        const roundedTime: number = roundToThousandths(time);
        const overshoot: number = distance - margin;
        const expected: string = `center-of-mass projection must stay within support hull margin ${roundedMargin}m at t=${roundedTime}s (a pose may be deliberately off-balance; mark physicsIntent if it is intended)`;
        const violationPath: string = `${sp}.samples[${sampleIndex}].centerOfMass.supportDistance`;
        collector.warn("physics", violationPath, expected, distance, overshoot);
      }
    }
  }

  return collector.toValidation();
}
