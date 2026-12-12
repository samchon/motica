import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanLieDown,
} from "@automovie/interface";

import { GET_UP_POSES } from "../floor-support/recovery/GET_UP_POSES";
import { LIE_DOWN_POSES } from "../floor-support/recovery/LIE_DOWN_POSES";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";

/** Both hands laid flat for bearing. */
const FLAT: IAutoMovieMotionHumanLieDown.IPose["joints"] = {
  ...HumanHandShape("left", "flat"),
  ...HumanHandShape("right", "flat"),
};

/** The straight-arm front support: the body in one line on palms and toes. */
const PLANK: IAutoMovieMotionHumanLieDown.IPose = {
  pitch: 68,
  roll: 0,
  joints: {
    ...FLAT,
    leftUpperArm: [68, 5, 0],
    rightUpperArm: [68, 5, 0],
    leftLowerArm: [5, 0, 0],
    rightLowerArm: [5, 0, 0],
    leftHand: [-90, 0, 0],
    rightHand: [-90, 0, 0],
    leftUpperLeg: [0, 0, 0],
    rightUpperLeg: [0, 0, 0],
    leftLowerLeg: [0, 0, 0],
    rightLowerLeg: [0, 0, 0],
    leftFoot: [0, 0, 0],
    rightFoot: [0, 0, 0],
    leftToes: [70, 0, 0],
    rightToes: [70, 0, 0],
  },
};

/** Lying on the back, knees bent and soles flat, arms by the sides. */
const HOOK: IAutoMovieMotionHumanLieDown.IPose = {
  pitch: -90,
  roll: 0,
  joints: {
    leftUpperLeg: [45, 5, 0],
    rightUpperLeg: [45, 5, 0],
    leftLowerLeg: [90, 0, 0],
    rightLowerLeg: [90, 0, 0],
    // The shank leans 45° from the vertical, its foot end ahead of the knee,
    // so the ankle plantarflexes by that lean to lay the sole flat.
    leftFoot: [-45, 0, 0],
    rightFoot: [-45, 0, 0],
    leftUpperArm: [0, 10, 0],
    rightUpperArm: [0, 10, 0],
    leftLowerArm: [10, 0, 0],
    rightLowerArm: [10, 0, 0],
  },
};

/** Sitting on the floor leaning back, knees bent, hands clasped before the chest. */
const V_SIT: IAutoMovieMotionHumanLieDown.IPose = {
  pitch: -40,
  roll: 0,
  joints: {
    leftUpperLeg: [80, 5, 0],
    rightUpperLeg: [80, 5, 0],
    leftLowerLeg: [90, 0, 0],
    rightLowerLeg: [90, 0, 0],
    leftUpperArm: [50, 0, 0],
    rightUpperArm: [50, 0, 0],
    leftLowerArm: [70, 0, 0],
    rightLowerArm: [70, 0, 0],
  },
};

/** On hands and knees, the back level. */
const QUADRUPED: IAutoMovieMotionHumanLieDown.IPose = {
  ...LIE_DOWN_POSES.quadruped,
  joints: { ...LIE_DOWN_POSES.quadruped.joints, ...FLAT },
};

/** The bicycle crunch's key: the trunk curled and turned toward the knee drawn in. */
function bicycle(knee: AutoMovieHumanSide): IAutoMovieMotionHumanLieDown.IPose {
  const other: AutoMovieHumanSide = knee === "left" ? "right" : "left";
  const turn: number = knee === "left" ? -15 : 15;
  return {
    pitch: -90,
    roll: 0,
    joints: {
      spine: [25, 0, turn],
      chest: [20, 0, turn],
      neck: [25, 0, 0],
      [`${knee}UpperLeg`]: [100, 0, 0],
      [`${knee}LowerLeg`]: [100, 0, 0],
      [`${other}UpperLeg`]: [35, 0, 0],
      [`${other}LowerLeg`]: [10, 0, 0],
      leftUpperArm: [140, 60, 0],
      rightUpperArm: [140, 60, 0],
      leftLowerArm: [130, 0, 0],
      rightLowerArm: [130, 0, 0],
    },
  };
}

/** The bird dog's key: one arm reached ahead and the other side's leg back. */
function birdDog(arm: AutoMovieHumanSide): IAutoMovieMotionHumanLieDown.IPose {
  const leg: AutoMovieHumanSide = arm === "left" ? "right" : "left";
  return {
    ...QUADRUPED,
    joints: {
      ...QUADRUPED.joints,
      [`${arm}UpperArm`]: [170, 5, 0],
      [`${arm}LowerArm`]: [0, 0, 0],
      [`${leg}UpperLeg`]: [0, 0, 0],
      [`${leg}LowerLeg`]: [0, 0, 0],
    },
  };
}

/**
 * The deep squat with the trunk pitched forward and the straight arms reaching
 * down 20° ahead of plumb (the flexion less the pitch), the palms flat on the
 * floor ahead.
 */
const CROUCH: IAutoMovieMotionHumanLieDown.IPose = {
  ...GET_UP_POSES.squat,
  pitch: 55,
  joints: {
    ...GET_UP_POSES.squat.joints,
    ...FLAT,
    leftUpperArm: [75, 10, 0],
    rightUpperArm: [75, 10, 0],
    leftLowerArm: [5, 0, 0],
    rightLowerArm: [5, 0, 0],
  },
};

/**
 * Halfway between the crouch and the plank: the plank's trunk, arms and the
 * leg already back, so that foot lands where the plank holds it, and the
 * other leg still tucked in the crouch, its thigh kept at the crouch's angle
 * to the floor (the hip's flexion raised by the plank's extra pitch).
 */
function halfPlank(back: AutoMovieHumanSide): IAutoMovieMotionHumanLieDown.IPose {
  const tucked: AutoMovieHumanSide = back === "left" ? "right" : "left";
  return {
    ...PLANK,
    joints: {
      ...PLANK.joints,
      [`${tucked}UpperLeg`]: [133, 8, 0],
      [`${tucked}LowerLeg`]: [100, 0, 0],
      [`${tucked}Foot`]: [20, 0, 0],
      [`${tucked}Toes`]: [0, 0, 0],
    },
  };
}

/** The mountain climber's key: one knee driven toward the chest in the plank. */
function climber(knee: AutoMovieHumanSide): IAutoMovieMotionHumanLieDown.IPose {
  return {
    ...PLANK,
    joints: {
      ...PLANK.joints,
      [`${knee}UpperLeg`]: [100, 0, 0],
      [`${knee}LowerLeg`]: [110, 0, 0],
    },
  };
}

/**
 * The push-up's lowered key: the plank's body line pitched by `pitch`, the
 * upper arms abducted by `abduction` with the elbows near a right angle.
 */
function lowered(
  pitch: number,
  abduction: number,
): IAutoMovieMotionHumanLieDown.IPose {
  return {
    pitch,
    roll: 0,
    joints: {
      ...PLANK.joints,
      leftUpperArm: [25, abduction, 0],
      rightUpperArm: [25, abduction, 0],
      leftLowerArm: [85, 0, 0],
      rightLowerArm: [85, 0, 0],
    },
  };
}

/**
 * The front support with its body line pitched by `pitch` and the upper arms
 * abducted by `abduction`, each arm flexed by the pitch so it stays plumb
 * under its shoulder.
 */
function pitchedPlank(
  pitch: number,
  abduction: number,
): IAutoMovieMotionHumanLieDown.IPose {
  return {
    pitch,
    roll: 0,
    joints: {
      ...PLANK.joints,
      leftUpperArm: [pitch, abduction, 0],
      rightUpperArm: [pitch, abduction, 0],
    },
  };
}

/**
 * The pike push-up's top: the hips flexed to a right angle, so the trunk
 * points head down at 45° below the horizontal and the straight legs rise
 * to the hips at 45°, the arms nearly in line with the trunk.
 */
const PIKE: IAutoMovieMotionHumanLieDown.IPose = {
  pitch: 135,
  roll: 0,
  joints: {
    ...PLANK.joints,
    leftUpperArm: [160, 5, 0],
    rightUpperArm: [160, 5, 0],
    leftUpperLeg: [90, 0, 0],
    rightUpperLeg: [90, 0, 0],
    leftToes: [40, 0, 0],
    rightToes: [40, 0, 0],
  },
};

/**
 * Standing bent forward with the straight arms reaching down and ahead, the
 * palms flat on a surface at about hip height: the lean onto an incline.
 */
const LEAN: IAutoMovieMotionHumanLieDown.IPose = {
  pitch: 30,
  roll: 0,
  joints: {
    ...FLAT,
    leftUpperArm: [70, 5, 0],
    rightUpperArm: [70, 5, 0],
    leftLowerArm: [5, 0, 0],
    rightLowerArm: [5, 0, 0],
    leftHand: [-60, 0, 0],
    rightHand: [-60, 0, 0],
  },
};

/**
 * The straight-arm side plank on the `side` hand: the plank's straight body
 * rolled onto that side until its line rises at the plank's 22° from the
 * floor, the bearing arm abducted plumb under its shoulder, the other arm
 * resting along the trunk and the legs stacked.
 */
function sidePlank(side: AutoMovieHumanSide): IAutoMovieMotionHumanLieDown.IPose {
  const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
  // A right-side plank tilts toward the right, a left one toward the left.
  const roll: number = side === "right" ? PLANK.pitch : -PLANK.pitch;
  return {
    pitch: 0,
    roll,
    joints: {
      ...FLAT,
      [`${side}UpperArm`]: [0, PLANK.pitch, 0],
      [`${side}LowerArm`]: [5, 0, 0],
      [`${side}Hand`]: [-90, 0, 0],
      [`${other}UpperArm`]: [0, 5, 0],
      [`${other}LowerArm`]: [10, 0, 0],
      leftUpperLeg: [0, 0, 0],
      rightUpperLeg: [0, 0, 0],
      leftLowerLeg: [0, 0, 0],
      rightLowerLeg: [0, 0, 0],
      leftFoot: [0, 0, 0],
      rightFoot: [0, 0, 0],
    },
  };
}

/**
 * The floor postures of the mat exercises (provisional angles, after the
 * exercise figures of ACSM's Guidelines for Exercise Testing and
 * Prescription, 11th ed.).
 *
 * - `plank`, the straight-arm front support; `bottom`, the push-up's lowered
 *   key with the elbows near a right angle; `widePlank`/`wideBottom`, the
 *   same with the hands set wide, the upper arms abducted 25° and lowered
 *   with the elbows flared to 55° (after the wide base of Cogley et al.
 *   2005, J Strength Cond Res 19(3):628); `pike`/`pikeBottom`, the hips
 *   flexed to a right angle and the head lowered toward the floor between
 *   the hands; `inclinePlank`/`inclineBottom`, pitched 45° and 55° for palms
 *   on a raised surface ahead; `declinePlank`/`declineBottom`, pitched 95°
 *   and 100° for toes on a raised surface behind; `lean`, standing bent
 *   onto the palms on a surface near hip height; `sidePlankLeft`/
 *   `sidePlankRight`, the straight-arm side plank by the bearing hand. The
 *   sun salutation's raised arms and dogs are the performer's own
 *   (`matSalutationPoses`).
 * - `crouch`, the get-up route's deep squat with the trunk pitched further
 *   forward and the straight arms reaching down 20° ahead of plumb, the
 *   palms flat on the floor ahead (the get-up squat's arms reach level
 *   ahead, off the floor); `halfPlankLeft`/`halfPlankRight`, the step between
 *   the crouch and the plank by the leg already back; `crouchBack`, the squat
 *   with the palms reaching the
 *   floor behind; `seated`, sitting on the floor propped on the hands.
 * - `hook`, lying on the back with the knees bent and the soles flat;
 *   `curled`, a crunch's top, the shoulders curled off the floor; `sitUp`,
 *   a sit-up's top, the trunk up toward the knees; `long`, lying on the back
 *   with the legs straight; `legsUp`, the legs raised square to the floor;
 *   `bridged`, the hips lifted off the floor in line with the thighs.
 * - `vSit` and `twistLeft`/`twistRight`, a Russian twist's seat and its
 *   turns; `bicycleLeft`/`bicycleRight`, a bicycle crunch's keys by the knee
 *   drawn in.
 * - `quadruped`, on hands and knees; `birdDogLeft`/`birdDogRight`, the bird
 *   dog by the arm reached ahead; `climbLeft`/`climbRight`, a mountain
 *   climber's keys by the knee driven in.
 * - `stood`, standing.
 */
export const MAT_POSES = {
  plank: PLANK,
  bottom: {
    pitch: 82,
    roll: 0,
    joints: {
      ...PLANK.joints,
      leftUpperArm: [25, 30, 0],
      rightUpperArm: [25, 30, 0],
      leftLowerArm: [85, 0, 0],
      rightLowerArm: [85, 0, 0],
    },
  },
  widePlank: pitchedPlank(PLANK.pitch, 25),
  wideBottom: lowered(82, 55),
  pike: PIKE,
  pikeBottom: {
    ...PIKE,
    pitch: 150,
    joints: {
      ...PIKE.joints,
      leftUpperArm: [115, 25, 0],
      rightUpperArm: [115, 25, 0],
      leftLowerArm: [90, 0, 0],
      rightLowerArm: [90, 0, 0],
      leftUpperLeg: [105, 0, 0],
      rightUpperLeg: [105, 0, 0],
    },
  },
  inclinePlank: pitchedPlank(45, 5),
  inclineBottom: lowered(55, 30),
  declinePlank: pitchedPlank(95, 5),
  declineBottom: lowered(100, 30),
  lean: LEAN,
  sidePlankLeft: sidePlank("left"),
  sidePlankRight: sidePlank("right"),
  crouch: CROUCH,
  halfPlankLeft: halfPlank("left"),
  halfPlankRight: halfPlank("right"),
  crouchBack: {
    ...GET_UP_POSES.squat,
    pitch: 10,
    joints: {
      ...GET_UP_POSES.squat.joints,
      ...FLAT,
      leftUpperArm: [-40, 10, 0],
      rightUpperArm: [-40, 10, 0],
      leftLowerArm: [5, 0, 0],
      rightLowerArm: [5, 0, 0],
    },
  },
  seated: {
    ...LIE_DOWN_POSES.sit,
    joints: { ...LIE_DOWN_POSES.sit.joints, ...FLAT },
  },
  hook: HOOK,
  curled: {
    ...HOOK,
    joints: {
      ...HOOK.joints,
      spine: [25, 0, 0],
      chest: [20, 0, 0],
      neck: [25, 0, 0],
      leftUpperArm: [45, 10, 0],
      rightUpperArm: [45, 10, 0],
      leftLowerArm: [5, 0, 0],
      rightLowerArm: [5, 0, 0],
    },
  },
  sitUp: {
    pitch: -20,
    roll: 0,
    joints: {
      ...HOOK.joints,
      leftUpperLeg: [115, 5, 0],
      rightUpperLeg: [115, 5, 0],
      leftUpperArm: [60, 10, 0],
      rightUpperArm: [60, 10, 0],
      leftLowerArm: [5, 0, 0],
      rightLowerArm: [5, 0, 0],
    },
  },
  long: LIE_DOWN_POSES.supine,
  legsUp: {
    ...LIE_DOWN_POSES.supine,
    joints: {
      ...LIE_DOWN_POSES.supine.joints,
      leftUpperLeg: [90, 5, 0],
      rightUpperLeg: [90, 5, 0],
      leftLowerLeg: [5, 0, 0],
      rightLowerLeg: [5, 0, 0],
    },
  },
  bridged: {
    ...HOOK,
    pitch: -70,
    joints: {
      ...HOOK.joints,
      leftUpperLeg: [0, 5, 0],
      rightUpperLeg: [0, 5, 0],
    },
  },
  vSit: V_SIT,
  twistLeft: {
    ...V_SIT,
    joints: { ...V_SIT.joints, spine: [0, 0, 25], chest: [0, 0, 20] },
  },
  twistRight: {
    ...V_SIT,
    joints: { ...V_SIT.joints, spine: [0, 0, -25], chest: [0, 0, -20] },
  },
  bicycleLeft: bicycle("left"),
  bicycleRight: bicycle("right"),
  quadruped: QUADRUPED,
  birdDogLeft: birdDog("left"),
  birdDogRight: birdDog("right"),
  climbLeft: climber("left"),
  climbRight: climber("right"),
  stood: GET_UP_POSES.stood,
} satisfies Readonly<Record<string, IAutoMovieMotionHumanLieDown.IPose>>;
