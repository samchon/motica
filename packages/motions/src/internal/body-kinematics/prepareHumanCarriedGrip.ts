import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCarried,
  IAutoMovieMotionHumanCarriedCouplingPose,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareProjectHumanLimb } from "../arm-pose-planning/prepareProjectHumanLimb";
import { humanCarriedWristCircle } from "../assisted-transitions/humanCarriedWristCircle";
import { prepareHumanHandGoal } from "../hand-kinematics/prepareHumanHandGoal";
import {
  prepareHumanHandMovingTarget,
} from "../hand-kinematics/prepareHumanHandMovingTarget";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import type { IHumanPoseBones } from "./IHumanPoseBones";
import type { ITried } from "./prepare-human-carried-grip/ITried";
import { preparePoseBones } from "./preparePoseBones";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";

/**
 * Choose a supporting hand's tangent at its held point in the bearer's anchor.
 * The nominal tangent is kept when the displayed fingers clear the borne body.
 */
export function prepareHumanCarriedGrip(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  anchor: AutoMovieHumanoidBone,
  hold: IAutoMovieMotionHumanCarried.IHold,
  freeOther: boolean,
): (
  stance: IAutoMovieMotionHumanPosture,
  grip: IAutoMovieMotionHumanCarriedCouplingPose.IGrip,
) => IAutoMovieVector3 | undefined {
  const left: boolean = side === "left";
  const limb: "leftArm" | "rightArm" = left ? "leftArm" : "rightArm";
  const shoulder: AutoMovieHumanoidBone = left
    ? "leftUpperArm"
    : "rightUpperArm";
  const hand: AutoMovieHumanoidBone = left ? "leftHand" : "rightHand";
  const anchorPlace: number = AutoMovieEngineBoneIndex[anchor];
  const shoulderPlace: number = AutoMovieEngineBoneIndex[shoulder];
  const handPlace: number = AutoMovieEngineBoneIndex[hand];
  const joints: IAutoMovieMotionHumanPosture["joints"] = HumanHandShape(
    side,
    hold.shape ?? "relaxed",
  );
  // Playback treats an unassigned opposite arm as already placed.
  const placed: readonly AutoMovieHumanSide[] = freeOther
    ? [left ? "right" : "left"]
    : [];
  const read: IHumanPoseBones = preparePoseBones(body, [
    ...(Object.keys(joints) as AutoMovieHumanoidBone[]),
    hand,
  ]);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const anchoring: IHumanPoseBones = preparePoseBones(body, [anchor, shoulder]);
  const fit: ReturnType<typeof prepareProjectHumanLimb> = prepareProjectHumanLimb(
    body,
    limb,
  );
  const surface: IAutoMovieMotionHumanBody["surfaces"]["regions"]["palmLeft"] =
    left ? body.surfaces.regions.palmLeft : body.surfaces.regions.palmRight;
  const surfacePoint: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint
  > =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      surface,
    );
  const hanging: ReturnType<typeof prepareHumanHandGoal> = prepareHumanHandGoal(
    body,
    side,
    { bend: "hang", shape: hold.shape },
  );
  const fronting: ReturnType<typeof prepareHumanHandGoal> = prepareHumanHandGoal(
    body,
    side,
    { bend: "front", shape: hold.shape },
  );
  const moving: ReturnType<typeof prepareHumanHandMovingTarget> =
    prepareHumanHandMovingTarget(body, side, { shape: hold.shape });
  const armReach: number = body.measure.upperArm + body.measure.forearm;
  return (
    stance: IAutoMovieMotionHumanPosture,
    grip: IAutoMovieMotionHumanCarriedCouplingPose.IGrip,
  ): IAutoMovieVector3 | undefined => {
    const source: IAutoMoviePose = resolve(
      hold.shape === undefined
        ? stance
        : { ...stance, joints: { ...stance.joints, ...joints } },
    ).pose;
    const anchors: IAutoMovieResolvedBones = anchoring(source);
    const frame: IAutoMovieResolvedBone = anchors[anchorPlace]!;
    const back: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      frame.worldRotation,
    );
    const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      frame.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(frame.worldRotation, grip.point),
    );
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      frame.worldRotation,
      grip.normal,
    );
    const place: IAutoMovieMotionHumanCarriedCouplingPose.IHold = {
      point,
      normal,
    };
    const about: (angle: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(normal);
    const palm: ReturnType<typeof prepareHumanHandGoal> =
    grip.forward === undefined ? hanging : fronting;
    function transform(
    part: IAutoMovieMotionHumanColliders.IPlaced,
  ): IAutoMovieMotionHumanColliders.IPlaced {
      return {
        ...part,
        pose: {
          position: AutoMovieEngineVector3.add(
            frame.worldPosition,
            AutoMovieEngineQuaternion.rotateVector(
              frame.worldRotation,
              part.pose.position,
            ),
          ),
          rotation: AutoMovieEngineQuaternion.normalize(
            AutoMovieEngineQuaternion.multiply(
              frame.worldRotation,
              part.pose.rotation,
            ),
          ),
        },
      };
    }
    const clear: IAutoMovieMotionHumanColliders.IPlaced[] =
    grip.clearance.clear.map(transform);
    const rests: IAutoMovieMotionHumanColliders.IPlaced[] =
    grip.clearance.rests.map(transform);
    const distances: AutoMovieEnginePhysics.SegmentDistance[] = [
    ...clear,
    ...rests,
  ].flatMap(
    (
      part: IAutoMovieMotionHumanColliders.IPlaced,
    ): AutoMovieEnginePhysics.SegmentDistance[] =>
      part.shapes.map(
        (
          shape: IAutoMoviePhysicalShape,
        ): AutoMovieEnginePhysics.SegmentDistance =>
          AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(part.pose),
      ),
  );
    const preferred: IAutoMovieVector3 | undefined =
    grip.forward === undefined
      ? undefined
      : AutoMovieEngineQuaternion.rotateVector(
          frame.worldRotation,
          grip.forward,
        );
  // A tangent's violation, with the hand's radius over this and the tangents
  // tried before it.
    function error(
    forward: IAutoMovieVector3 | undefined,
    reached: number,
  ): ITried {
      let radius: number = reached;
      const goal: IAutoMovieHumanLimbGoal = {
        ...palm(stance, place, forward),
        clear,
        rests,
      };
      const bones: IAutoMovieResolvedBones = read(
        fit(source, goal, placed).pose,
      );
      const wrist: IAutoMovieResolvedBone = bones[handPlace]!;
      const met: IAutoMovieVector3 = surfacePoint(wrist);
      const miss: number = AutoMovieEngineVector3.distance(met, point);
      let violation: number = miss > AutoMovieEngineFilmTolerance.SELF
        ? miss
        : 0;
      for (let place: number = 0; place < bones.length; ++place) {
        const bone: IAutoMovieResolvedBone | undefined = bones[place];
        if (bone === undefined || place === handPlace) continue;
        radius = Math.max(
        radius,
        AutoMovieEngineVector3.distance(met, bone.worldPosition),
      );
        for (const distance of distances)
        violation = Math.max(
          violation,
          -distance(bone.worldPosition, bone.worldPosition),
        );
      }
    // A tilted palm can touch at its centre while its edge cuts the skin.
    // The normal chord bounds the displacement of a point at the hand radius.
      const actual: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        wrist.worldRotation,
        surface.normal,
      );
      return {
      radius,
      tangent: AutoMovieEngineQuaternion.rotateVector(
        goal.rotation!,
        surface.forward!,
      ),
      violation: Math.max(
        violation,
        radius *
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.add(actual, normal),
          ),
      ),
    };
    }
    const first: ITried = error(preferred, 0);
    const tangent: IAutoMovieVector3 = first.tangent;
    let best: number = first.violation;
    let radius: number = first.radius;
    if (best <= AutoMovieEngineFilmTolerance.SELF || radius === 0)
    return grip.forward;
    let chosen: IAutoMovieVector3 | undefined = grip.forward;
    if (preferred === undefined) {
      const wrist: ReturnType<
      ReturnType<typeof prepareHumanHandMovingTarget>["wrist"]
    > = moving.wrist(stance, place);
      const shoulderPoint: IAutoMovieVector3 =
      anchors[shoulderPlace]!.worldPosition;
      if (
      AutoMovieEngineVector3.distance(wrist.point, shoulderPoint) > armReach
    ) {
        const circle: ReturnType<typeof humanCarriedWristCircle> =
        humanCarriedWristCircle(point, normal, wrist.point, shoulderPoint);
        const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          about(circle.degrees),
          tangent,
        );
        const tried: ITried = error(forward, radius);
        radius = tried.radius;
        if (tried.violation < best) {
          chosen = AutoMovieEngineQuaternion.rotateVector(back, forward);
          best = tried.violation;
          if (best <= AutoMovieEngineFilmTolerance.SELF) return chosen;
        }
      }
    }
  // Adjacent sampled rotations displace even the farthest digit by at most one contact skin.
    const intervals: number = Math.ceil(
    Math.PI /
      Math.asin(Math.min(1, AutoMovieEngineFilmTolerance.SELF / (2 * radius))),
  );
    for (let step: number = 1; step <= Math.ceil(intervals / 2); ++step)
    for (const sign of [-1, 1]) {
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        about((sign * step * 360) / intervals),
        tangent,
      );
      const tried: ITried = error(forward, radius);
      radius = tried.radius;
      if (tried.violation >= best) continue;
      best = tried.violation;
      chosen = AutoMovieEngineQuaternion.rotateVector(back, forward);
      if (best <= AutoMovieEngineFilmTolerance.SELF) return chosen;
    }
    return chosen;
  };
}
