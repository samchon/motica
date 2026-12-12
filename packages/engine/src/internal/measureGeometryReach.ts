import {
  IAutoMovieGeometryResult,
  type IAutoMovieGeometryError,
  type IAutoMovieResult,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
  IAutoMovieVector3,
  type IAutoMovieGeometryActorReader,
  type IAutoMovieGeometryMeasurementInput,
  type IAutoMovieGeometryQueryReach,
  type IAutoMoviePose,
  type IAutoMovieResolvedBone,
} from "@automovie/interface";

import { refuseGeometry } from "./geometry-result/refuseGeometry";
import { AutoMovieEngineHumanoidJointAxes } from "../kinematics/AutoMovieEngineHumanoidJointAxes";
import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineTransform } from "../math/AutoMovieEngineTransform";
import { AutoMovieEngineVector3 } from "../math/AutoMovieEngineVector3";
import { createGeometryActorReader } from "./createGeometryActorReader";
import { prepareValidatePose } from "./pose-admission/prepareValidatePose";
import { prepareResolvePose } from "./pose-resolution/prepareResolvePose";
import { prepareReachPose } from "./two-bone-reach/prepareReachPose";

/**
 * Measure each available arm's rest-chain reach gap in model metres at
 * shot-local seconds; report solved-pose ROM separately and refuse degenerate
 * node scale or absent arm chains.
 */
export function measureGeometryReach(
  props: IAutoMovieGeometryMeasurementInput,
  request: IAutoMovieGeometryQueryReach,
): IAutoMovieResult<IAutoMovieGeometryResult, IAutoMovieGeometryError, null> {
  const reader: IAutoMovieGeometryActorReader = createGeometryActorReader(
    props.compiled,
  );

  const sampledTime: number = request.time ?? 0;

  const found = reader.find(
    request.actor,
    request.shot,
  );
  if (!found.success) return found;
  const actor = found.value;

  const target = reader.prepareSelector(
    request.target,
    props.design.world,
    actor.compiled.shot.id,
  )(sampledTime);
  if (!target.success) return target;

  const sampled = reader.prepareSpatial(actor)(sampledTime);
  if (!sampled.success) return sampled;
  const spatial = sampled.value;

  const nodeLocal: IAutoMovieVector3 | null = toModelPoint(
    target.value,
    spatial.nodeTransform,
  );
  const localTarget: IAutoMovieVector3 | null =
    nodeLocal === null || spatial.poseRoot === null
      ? nodeLocal
      : toModelPoint(
          nodeLocal,
          AutoMovieEngineTransform.of(
            spatial.poseRoot.translation,
            spatial.poseRoot.rotation,
          ),
        );

  if (localTarget === null)
    return refuseGeometry("measurement",
      `Actor "${request.actor}" has a degenerate current scale. Correct its compiled scene transform before reach measurement.`,
      {
        path: "$input.request.actor",
        value: request.actor,
        location: { subject: request.actor, point: spatial.position },
      },
    );

  if (actor.model.skeleton === null)
    return refuseGeometry("measurement",
      `Actor "${request.actor}" has no skeleton. Bind a rigged model before reach measurement.`,
      {
        path: "$input.request.actor",
        value: request.actor,
        location: { subject: request.actor, point: spatial.position },
      },
    );

  const skeleton: IAutoMovieSkeleton = actor.model.skeleton;
  const rest: IAutoMovieResolvedBone[] = prepareResolvePose(
    skeleton,
    AutoMovieEngineHumanoidJointAxes,
  )({ skeleton: skeleton.id, root: null, joints: [] });
  let validate: ReturnType<typeof prepareValidatePose> | undefined;
  const withinRom = (pose: IAutoMoviePose): boolean => {
    validate ??= prepareValidatePose(skeleton);
    return validate({ pose }).items.length === 0;
  };
  const left: IArmReachMeasurement | null = prepareArmReach(
    skeleton,
    rest,
    "left",
    withinRom,
  )(localTarget);

  const right: IArmReachMeasurement | null = prepareArmReach(
    skeleton,
    rest,
    "right",
    withinRom,
  )(localTarget);

  if (left === null && right === null)
    return refuseGeometry("measurement",
      `Actor "${request.actor}" has no measurable upper-arm, lower-arm and hand chain. Correct the rig before reach measurement.`,
      {
        path: "$input.request.actor",
        value: request.actor,
        location: { subject: request.actor, point: spatial.position },
      },
    );

  return {
    success: true,
    value: {
      kind: "measurement",
      values: {
        sampledTime,
        reachable: Boolean(left?.reachable || right?.reachable),
        leftMeasurable: left !== null,
        leftGap: left?.gap ?? 0,
        leftPoseWithinRom: left?.poseWithinRom ?? false,
        rightMeasurable: right !== null,
        rightGap: right?.gap ?? 0,
        rightPoseWithinRom: right?.poseWithinRom ?? false,
      },
    },
  };
}
interface IArmReachMeasurement {
  /**
   * Positive rest-chain deficit in model metres, or zero within radial reach.
   *
   * @minimum 0
   */
  gap: number;

  /**
   * Whether the radial deficit is at most 1e-6 model metres.
   */
  reachable: boolean;

  /**
   * Whether the independently solved pose passes the current rig's ROM gate.
   */
  poseWithinRom: boolean;
}

function prepareArmReach(
  skeleton: IAutoMovieSkeleton,
  rest: readonly IAutoMovieResolvedBone[],
  side: "left" | "right",
  withinRom: (pose: IAutoMoviePose) => boolean,
): (target: IAutoMovieVector3) => IArmReachMeasurement | null {
  const upperName: "leftUpperArm" | "rightUpperArm" =
    side === "left" ? "leftUpperArm" : "rightUpperArm";
  const lowerName: "leftLowerArm" | "rightLowerArm" =
    side === "left" ? "leftLowerArm" : "rightLowerArm";
  const handName: "leftHand" | "rightHand" =
    side === "left" ? "leftHand" : "rightHand";
  const upper: (typeof rest)[number] | undefined = rest.find(
    (bone: (typeof rest)[number]): boolean => bone.bone === upperName,
  );
  const lower: (typeof rest)[number] | undefined = rest.find(
    (bone: (typeof rest)[number]): boolean => bone.bone === lowerName,
  );
  const hand: (typeof rest)[number] | undefined = rest.find(
    (bone: (typeof rest)[number]): boolean => bone.bone === handName,
  );
  if (upper === undefined || lower === undefined || hand === undefined)
    return (): null => null;
  const upperLength: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(lower.worldPosition, upper.worldPosition),
  );
  const lowerLength: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(hand.worldPosition, lower.worldPosition),
  );
  if (upperLength < 1e-6 || lowerLength < 1e-6) return (): null => null;
  const reachPose: ReturnType<typeof prepareReachPose> =
    prepareReachPose(skeleton, side);
  return (target: IAutoMovieVector3): IArmReachMeasurement => {
    const targetDistance: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(target, upper.worldPosition),
    );
    const gap: number = Math.max(0, targetDistance - upperLength - lowerLength);
    const pose: IAutoMoviePose | null = reachPose(target);
    return {
      gap,
      reachable: gap <= 1e-6,
      poseWithinRom: pose !== null && withinRom(pose),
    };
  };
}

function toModelPoint(
  point: IAutoMovieVector3,
  transform: IAutoMovieTransform,
): IAutoMovieVector3 | null {
  if (
    Math.abs(transform.scale.x) < 1e-6 ||
    Math.abs(transform.scale.y) < 1e-6 ||
    Math.abs(transform.scale.z) < 1e-6
  )
    return null;
  const unrotated: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(transform.rotation),
    AutoMovieEngineVector3.subtract(point, transform.translation),
  );
  return {
    x: unrotated.x / transform.scale.x,
    y: unrotated.y / transform.scale.y,
    z: unrotated.z / transform.scale.z,
  };
}
