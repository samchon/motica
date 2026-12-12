import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanLimits,
  IAutoMovieRigidTransform,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { UP } from "../reference-frames/UP";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IStretchSelfContactPose } from "./IStretchSelfContactPose";

type SelfContact = Omit<IAutoMovieMotionHumanBase.ISelfSupportContact, "start" | "end">;

/** The preferred pose and the simultaneous material constraints that define it. */
export function prepareStretchSelfContactPose(
  context: IAutoMovieMotionHumanActionContext,
  props: {
    kind: "crossBody" | "quadriceps" | "tree";
    side: AutoMovieHumanSide;
    other: AutoMovieHumanSide;
    share: number;
    shifted: IAutoMovieMotionHumanExerciseKey.IKey;
  },
): IAutoMovieResult<IStretchSelfContactPose, IAutoMovieMotionError, null> {
  const { side, other, kind, share, shifted } = props;
  const limits: IAutoMovieMotionHumanLimits = AutoMovieMotionHumanLimits.of(context);
  const regions = context.body.surfaces.regions;
  const { measure } = context.body;
  const hand = { type: "hand", side, surface: "palm" } as const;
  const joint = (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanLimits.IJoint | undefined => limits.joints[bone];
  if (kind === "crossBody") {
    const upper: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> = AutoMovieMotionHumanFrame.prepareRelative(context, {
      target: { type: "link", link: `${other}UpperArm` },
      in: { type: "link", link: "chest" },
    })(0);
    if (!upper.success) return upper;
    const shoulder: IAutoMovieRigidTransform["position"] = upper.value.position;
    const outward: number = other === "left" ? 1 : -1;
    const elbow: IAutoMovieHumanoidSurfaces.IFrame = regions[side === "left" ? "elbowLeft" : "elbowRight"];
    const minimum: number = joint(`${side}UpperArm`)?.abduction.minimum ?? 0;
    const adduction: number = Number.isFinite(minimum) ? share * minimum : 0;
    return { ...upper, value: {
      key: {
        ...shifted,
        joints: {
          ...shifted.joints,
          [`${side}UpperArm`]: [90, adduction, 0],
          [`${side}LowerArm`]: [0, 0, 0],
          [`${other}UpperArm`]: [45, 0, 0],
          [`${other}LowerArm`]: [90, 0, 0],
        },
      },
      contacts: [
        {
          effector: { type: "hand", side, point: "wrist" },
          on: {
            bone: "chest",
            point: {
              x: shoulder.x + outward * share * measure.handBreadth,
              y: shoulder.y,
              z: shoulder.z + measure.chestDepth / 2 + measure.forearmRadius,
            },
          },
          role: "pose",
        },
        { effector: { ...hand, side: other }, on: elbow },
      ],
    } };
  }
  if (kind === "quadriceps") {
    const knee: number = joint(`${side}LowerLeg`)?.flexion.maximum ?? Infinity;
    if (knee < MINIMUM_QUADRICEPS_FLEXION)
      return refuseHumanMotion({
        kind: "reach",
        axis: "kneeFlexion",
        value: MINIMUM_QUADRICEPS_FLEXION,
        feasible: { kind: "range", minimum: 0, maximum: knee, unit: "deg" },
        reason: "this knee cannot bend far enough for the standing quadriceps pose",
        fix: "choose the other side or a standing stretch within the knee's range",
      });
    const extension: number = joint(`${side}UpperLeg`)?.flexion.minimum ?? 0;
    const ankle: ReturnType<typeof shank> = shank(context, side, 1, side);
    if (!ankle.success) return ankle;
    return { ...ankle, value: {
      key: {
        ...shifted,
        joints: {
          ...shifted.joints,
          [`${side}UpperLeg`]: [Number.isFinite(extension) ? share * extension : 0, 0, 0],
          [`${side}LowerLeg`]: [
            Number.isFinite(knee) ? MINIMUM_QUADRICEPS_FLEXION + share * (knee - MINIMUM_QUADRICEPS_FLEXION) : MINIMUM_QUADRICEPS_FLEXION,
            0, 0,
          ],
          [`${side}UpperArm`]: [-45, 0, 0],
          [`${side}LowerArm`]: [45, 0, 0],
        },
      },
      angles: [{
        points: [[{ bone: `${side}UpperLeg` }], [{ bone: `${side}LowerLeg` }], [{ bone: `${side}Foot` }]],
        degrees: { type: "range", minimum: Math.max(Number.EPSILON, 180 - knee), maximum: 180 - MINIMUM_QUADRICEPS_FLEXION },
      }],
      contacts: [{ effector: hand, on: ankle.value }],
    } };
  }
  const sternum: IAutoMovieHumanoidSurfaces.IFrame = regions.sternum;
  const leg: ReturnType<typeof shank> = shank(context, other, 0.5, side);
  if (!leg.success) return leg;
  return { ...leg, value: {
    key: {
      ...shifted,
      joints: {
        ...shifted.joints,
        [`${side}UpperLeg`]: [45, 45 * share, -45],
        [`${side}LowerLeg`]: [90, 0, 0],
        [`${side}Foot`]: [0, 0, 0],
        leftUpperArm: [20, 0, 0],
        rightUpperArm: [20, 0, 0],
        leftLowerArm: [110, 0, 0],
        rightLowerArm: [110, 0, 0],
      },
    },
    contacts: [
      { effector: { type: "foot", side, point: "sole" }, on: leg.value },
      { effector: hand, on: regions[other === "left" ? "palmLeft" : "palmRight"] },
      {
        effector: { ...hand, side: other },
        on: {
          bone: sternum.bone,
          point: AutoMovieEngineVector3.add(sternum.point, AutoMovieEngineVector3.scale(sternum.normal, measure.handBreadth)),
        },
        role: "pose",
      },
    ],
  } };
}

/** The measured exterior of the shank at the selected station in its rest frame. */
function shank(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  share: number,
  face: AutoMovieHumanSide,
): IAutoMovieResult<SelfContact["on"], IAutoMovieMotionError, null> {
  const bone: AutoMovieHumanoidBone = `${side}LowerLeg`;
  const siteFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> = AutoMovieMotionHumanFrame.prepareRelative(context, {
    target: { type: "segment", link: bone, share, face },
    in: { type: "link", link: bone },
  })(0);
  if (!siteFrame.success) return siteFrame;
  const site: IAutoMovieRigidTransform = siteFrame.value;
  return { ...siteFrame, value: { bone, point: site.position, normal: AutoMovieEngineQuaternion.rotateVector(site.rotation, UP) } };
}

/** The standing film pose's minimum bend, degrees (#4892). */
const MINIMUM_QUADRICEPS_FLEXION: number = 130;
