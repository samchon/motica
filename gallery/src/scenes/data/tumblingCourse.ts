import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanGymnastics,
  IAutoMovieQuaternion,
} from "@automovie/interface";

type FloorTumble = Exclude<IAutoMovieMotionHumanGymnastics.Tumble["kind"], "handspringVault">;

/** A travelling floor skill with distinct material palm and sole stations. */
export function floorTumble(
  kind: FloorTumble,
  lead: AutoMovieHumanSide,
  x: number,
  z: number,
  heading: number,
): IAutoMovieMotionHumanGymnastics.Tumble {
  const side: number = lead === "left" ? 1 : -1;
  const angle: number = heading * Math.PI / 180;
  const sin: number = Math.sin(angle);
  const cos: number = Math.cos(angle);
  const cartwheel: boolean = kind === "cartwheel";
  const turn: number = kind === "roundOff" ? 180 : 0;
  const straight: IAutoMovieMotionHumanExerciseKey.IKey = posture(0, 0, turn);
  const hands: IAutoMovieMotionHumanGymnastics.IContactCourse["hands"] = cartwheel
    ? {
        left: mark(side * (lead === "left" ? 0.68 : 1.02), 0, heading),
        right: mark(side * (lead === "right" ? 0.68 : 1.02), 0, heading),
      }
    : { left: mark(0.18, 0.95, heading), right: mark(-0.18, 0.95, heading) };
  const feet: IAutoMovieMotionHumanGymnastics.IContactCourse["feet"] = cartwheel
    ? { left: mark(side * 1.61 + 0.13, 0, heading), right: mark(side * 1.61 - 0.13, 0, heading) }
    : { left: mark(0.13, 2.2, heading + turn), right: mark(-0.13, 2.2, heading + turn) };
  const common: IAutoMovieMotionHumanGymnastics.IContactCourse = {
    hands,
    feet,
    kick: { seconds: 0.3, posture: posture(35, cartwheel ? -side * 35 : 0, 0, 80) },
    handsDown: {
      seconds: 0.32,
      posture: posture(cartwheel ? 18 : 125, cartwheel ? -side * 105 : 0, 0, 135),
    },
    inverted: {
      seconds: 0.3,
      posture: posture(cartwheel ? 0 : 180, cartwheel ? -side * 180 : 0, turn / 2, 180),
    },
    feetDown: { seconds: cartwheel ? 0.18 : 0.52, posture: straight },
    relax: { seconds: 0.36, posture: straight },
  };
  if (kind === "cartwheel")
    return {
      ...common,
      kind,
      lead,
      firstHandUp: { seconds: 0.18, posture: posture(0, -side * 238, 0, 142) },
      firstFootDown: { seconds: 0.24, posture: posture(10, side * 42, 0, 70) },
    };
  return {
    ...common,
    kind,
    lead,
    release: { seconds: 0.16, posture: posture(225, 0, turn, 155) },
  };

  function mark(left: number, forward: number, yaw: number): IAutoMovieMotionFrameTarget {
    return {
      type: "world",
      transform: {
        position: {
          x: x + cos * left + sin * forward,
          y: 0,
          z: z - sin * left + cos * forward,
        },
        rotation: headingRotation(yaw),
      },
    };
  }
}

/** A two-flight vault with actual contacts on the box and the mat. */
export function handspringVault(
  box: string,
  mat: string,
): IAutoMovieMotionHumanGymnastics.IHandspringVault {
  return {
    kind: "handspringVault",
    hands: { left: surface(box, 0.17), right: surface(box, -0.17) },
    feet: { left: surface(mat, 0.13), right: surface(mat, -0.13) },
    kick: { seconds: 0.32, posture: posture(28, 0, 0, 130) },
    handsDown: { seconds: 0.36, posture: posture(140, 0, 0, 160) },
    inverted: { seconds: 0.2, posture: posture(180, 0, 0, 180) },
    release: { seconds: 0.16, posture: posture(220, 0, 0, 155) },
    feetDown: { seconds: 0.52, posture: posture(20, 0, 0) },
    relax: { seconds: 0.45, posture: posture(0, 0, 0) },
  };
}

function surface(entity: string, x: number): IAutoMovieMotionFrameTarget {
  return {
    type: "offset",
    of: { type: "site", entity, site: "surface" },
    transform: { position: { x, y: 0, z: 0 }, rotation: headingRotation(0) },
  };
}

function headingRotation(yaw: number): IAutoMovieQuaternion {
  const half: number = yaw * Math.PI / 360;
  return { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) };
}

function posture(
  pitch: number,
  roll: number,
  yaw: number,
  arm: number = 0,
): IAutoMovieMotionHumanExerciseKey.IKey {
  return {
    pitch, roll, yaw, lift: 0,
    joints: arm === 0 ? {} : { leftUpperArm: [arm, 0, 0], rightUpperArm: [arm, 0, 0] },
  };
}
