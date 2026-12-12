import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointConstraint,
} from "@automovie/interface";

import { ANKLE_DORSIFLEXION } from "./ANKLE_DORSIFLEXION";
import { END_JOINT } from "./END_JOINT";
import { HIP_FLEXED_ABDUCTION } from "./HIP_FLEXED_ABDUCTION";
import { HIP_FLEXED_EXTERNAL_ROTATION } from "./HIP_FLEXED_EXTERNAL_ROTATION";
import { KNUCKLE } from "./KNUCKLE";
import { MIDDLE_JOINT } from "./MIDDLE_JOINT";
import { THUMB_BASE } from "./THUMB_BASE";
import { THUMB_END } from "./THUMB_END";
import { THUMB_MIDDLE } from "./THUMB_MIDDLE";
import { ballConstraint } from "./ballConstraint";
import { constraint } from "./constraint";
import { range } from "./range";

/** Baseline clinical joint limits of the canonical humanoid. */
export const DEFAULT_HUMANOID_ROM: Partial<
  Record<AutoMovieHumanoidBone, IAutoMovieJointConstraint>
> = {
  // ── spine / head ──
  spine: constraint(
    range(-30, 80),
    range(-35, 35),
    range(-45, 45),
  ),
  chest: constraint(
    range(-20, 40),
    range(-25, 25),
    range(-35, 35),
  ),
  upperChest: constraint(
    range(-15, 30),
    range(-20, 20),
    range(-30, 30),
  ),
  neck: constraint(
    range(-50, 45),
    range(-40, 40),
    range(-70, 70),
  ),
  head: constraint(
    range(-50, 45),
    range(-40, 40),
    range(-70, 70),
  ),
  // The jaw and eyes have no `AutoMovieEngineHumanoidJointAxes` entry, so they read the
  // default basis: flexion about X (jaw opening, gaze down), twist about Y (a
  // sideways jaw shift, a horizontal gaze) and abduction about Z, a roll
  // neither performs.
  jaw: constraint(
    range(0, 35),
    null,
    range(-10, 10),
  ),
  leftEye: constraint(
    range(-30, 30),
    null,
    range(-45, 45),
  ),
  rightEye: constraint(
    range(-30, 30),
    null,
    range(-45, 45),
  ),

  // ── arms ──
  leftShoulder: constraint(
    range(-15, 30),
    range(-30, 30),
    null,
  ),
  rightShoulder: constraint(
    range(-15, 30),
    range(-30, 30),
    null,
  ),
  leftUpperArm: ballConstraint(
    range(-60, 180),
    range(-30, 180),
    range(-90, 90),
    180,
    range(-110, 135),
  ),
  rightUpperArm: ballConstraint(
    range(-60, 180),
    range(-30, 180),
    range(-90, 90),
    180,
    range(-110, 135),
  ),
  leftLowerArm: constraint(
    range(0, 150),
    null,
    range(-90, 90),
  ),
  rightLowerArm: constraint(
    range(0, 150),
    null,
    range(-90, 90),
  ),
  leftHand: constraint(
    range(-80, 70),
    range(-30, 20),
    null,
  ),
  rightHand: constraint(
    range(-80, 70),
    range(-30, 20),
    null,
  ),

  // ── legs ──
  leftUpperLeg: {
    ...ballConstraint(
      range(-30, 120),
      range(-30, 45),
      range(-45, 45),
      120,
    ),
    abductionFlexed: HIP_FLEXED_ABDUCTION,
    twistFlexed: HIP_FLEXED_EXTERNAL_ROTATION,
  },
  rightUpperLeg: {
    ...ballConstraint(
      range(-30, 120),
      range(-30, 45),
      range(-45, 45),
      120,
    ),
    abductionFlexed: HIP_FLEXED_ABDUCTION,
    twistFlexed: HIP_FLEXED_EXTERNAL_ROTATION,
  },
  leftLowerLeg: constraint(
    range(0, 150),
    null,
    null,
  ),
  rightLowerLeg: constraint(
    range(0, 150),
    null,
    null,
  ),
  // A foot's dorsiflexion reaches its loaded limit: a bearing foot is taken
  // that far by the body's weight (`AutoMovieEngineAnkleDorsiflexion`).
  leftFoot: constraint(
    range(-50, ANKLE_DORSIFLEXION.loaded),
    range(-25, 25),
    null,
  ),
  rightFoot: constraint(
    range(-50, ANKLE_DORSIFLEXION.loaded),
    range(-25, 25),
    null,
  ),
  leftToes: constraint(
    range(-40, 80),
    null,
    null,
  ),
  rightToes: constraint(
    range(-40, 80),
    null,
    null,
  ),

  // ── fingers ──
  leftThumbMetacarpal: THUMB_BASE,
  leftThumbProximal: THUMB_MIDDLE,
  leftThumbDistal: THUMB_END,
  leftIndexProximal: KNUCKLE,
  leftIndexIntermediate: MIDDLE_JOINT,
  leftIndexDistal: END_JOINT,
  leftMiddleProximal: KNUCKLE,
  leftMiddleIntermediate: MIDDLE_JOINT,
  leftMiddleDistal: END_JOINT,
  leftRingProximal: KNUCKLE,
  leftRingIntermediate: MIDDLE_JOINT,
  leftRingDistal: END_JOINT,
  leftLittleProximal: KNUCKLE,
  leftLittleIntermediate: MIDDLE_JOINT,
  leftLittleDistal: END_JOINT,
  rightThumbMetacarpal: THUMB_BASE,
  rightThumbProximal: THUMB_MIDDLE,
  rightThumbDistal: THUMB_END,
  rightIndexProximal: KNUCKLE,
  rightIndexIntermediate: MIDDLE_JOINT,
  rightIndexDistal: END_JOINT,
  rightMiddleProximal: KNUCKLE,
  rightMiddleIntermediate: MIDDLE_JOINT,
  rightMiddleDistal: END_JOINT,
  rightRingProximal: KNUCKLE,
  rightRingIntermediate: MIDDLE_JOINT,
  rightRingDistal: END_JOINT,
  rightLittleProximal: KNUCKLE,
  rightLittleIntermediate: MIDDLE_JOINT,
  rightLittleDistal: END_JOINT,
};
