import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanStretch,
} from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { standingWorkoutArms } from "../workout-planning/standing-workout/standingWorkoutArms";
import { standingWorkoutUpright } from "../workout-planning/standing-workout/standingWorkoutUpright";
import { stretchStance } from "./stretchStance";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A standing yoga pose on a split stance, `side` naming the front leg: the
 * other foot steps straight back and lands turned out, the body sinks or bends
 * into the pose, holds it and returns (B. K. S. Iyengar, Light on Yoga, 1966:
 * Virabhadrasana I and II, Utthita Trikonasana).
 *
 * Each joint goes the depth's share of its own range and no further, so the
 * pose is as deep as the first range it meets allows:
 *
 * - The rear ankle carries the rear leg's lean over a flat foot on both of its
 *   axes: the foot turns out from the stance line by `atan(E / D)`, where `D`
 *   is its dorsiflexion range and `E` its frontal range, as far as the rear
 *   hip's rotation allows, so the leg leans `share · min(D / cos λ, E / sin λ)`.
 * - `warriorOne`: the pelvis square to the front leg, the front shank upright
 *   and its thigh at most level; the pelvis tilts forward by whatever the rear
 *   lean asks beyond the rear hip's extension, the lumbar and thoracic spine
 *   extending by as much so the chest stays upright, and the arms overhead.
 * - `warriorTwo`: the same stance with the pelvis opened toward the rear leg by
 *   the front hip's external rotation, the chest turned on until it faces
 *   across the stance line as far as the spine's rotation allows, the arms
 *   level along the line and the head turned toward the front hand.
 * - `triangle`: both legs straight, leaning as far as the rear ankle and hip
 *   allow, the opened pelvis tilting over the front leg by what the front
 *   hip's range leaves, the spine bending over it by its lateral range, the
 *   arms in one line across the chest and the head turned up toward the upper
 *   hand.
 *
 * The geometry is the closed form of two legs from one hip over flat feet:
 * with the front shank upright, the hips stand `L cos θ` over the rear ankle
 * for a straight rear leg of length `L` leaning by `θ`, so the front thigh
 * leans by `acos((L cos θ − shank) / thigh)` and the stride is
 * `L sin θ + thigh sin α`; two straight legs leaning by `σ` stand
 * `2 L sin σ` apart. Landed, both legs are straight and lean by
 * `asin(stride / 2L)`.
 *
 * @param context The standing entry and the pose.
 * @param props The pose, the entry seconds, the hold, the depth's share of the
 *   range, the reader of the overhead arms' defaults and the defaults read.
 * @returns The prepared pose.
 */
export function stretchYoga(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStretch.IParams>,
  props: {
    kind: "warriorOne" | "warriorTwo" | "triangle";
    enter: number;
    hold: number;
    share: number;
    read: (key: IAutoMovieMotionHumanDefault.INumericValue["key"]) => number;
    uses: readonly IAutoMovieMotionHumanDefault.IUse[];
  },
): ReturnType<typeof stretchStance> {
  const { kind, share } = props;
  const front: AutoMovieHumanSide = context.params.side ?? "right";
  const rear: AutoMovieHumanSide = front === "right" ? "left" : "right";
  // Turning toward the rear leg's side opens the body: toward the left, a
  // positive yaw and twist, when the right leg is in front.
  const open: number = front === "right" ? 1 : -1;
  const { thigh, shank } = context.body.measure;
  const leg: number = thigh + shank;
  const limits: IAutoMovieMotionHumanLimits = AutoMovieMotionHumanLimits.of(context);
  function room(
    bone: AutoMovieHumanoidBone,
    axis: "flexion" | "abduction" | "twist",
    end: "maximum" | "minimum",
  ): number {
    const range: IAutoMovieMotionHumanLimits.IRange | undefined =
      limits.joints[bone]?.[axis];
    // A joint the body leaves free bounds nothing.
    if (range === undefined) return Infinity;
    const value: number = end === "maximum" ? range.maximum : -range.minimum;
    return Number.isFinite(value) ? Math.max(0, value) : Infinity;
  }
  const dorsiflexion: number = room(`${rear}Foot`, "flexion", "maximum");
  if (!Number.isFinite(dorsiflexion) || dorsiflexion <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "kind",
      value: kind,
      reason: `this body's ${rear} ankle has no measured dorsiflexion range to lean the rear leg over`,
      fix: "take the pose on a side whose rear ankle range the body measures",
    });
  const frontal: number = Math.min(
    room(`${rear}Foot`, "abduction", "maximum"),
    room(`${rear}Foot`, "abduction", "minimum"),
  );
  // The rear foot turns out until its two axes share the lean, as far as the
  // rear hip rotates.
  const turn: number = Math.min(
    degrees(Math.atan2(frontal, dorsiflexion)),
    share * room(`${rear}UpperLeg`, "twist", "maximum"),
  );
  const ankle: number =
    share *
    Math.min(
      dorsiflexion / Math.cos(radians(turn)),
      turn > 0 ? frontal / Math.sin(radians(turn)) : Infinity,
    );
  const extension: number = share * room(`${rear}UpperLeg`, "flexion", "minimum");
  const arch: number =
    share * (room("spine", "flexion", "minimum") + room("chest", "flexion", "minimum"));
  // The front hip's external rotation opens the pelvis.
  const opened: number =
    kind === "warriorOne"
      ? 0
      : Math.min(90, share * room(`${front}UpperLeg`, "twist", "maximum"));
  const cos: number = Math.cos(radians(opened));
  const sin: number = Math.sin(radians(opened));
  const abductionFront: number = share * room(`${front}UpperLeg`, "abduction", "maximum");
  const abductionRear: number = share * room(`${rear}UpperLeg`, "abduction", "maximum");
  const flexionFront: number = share * room(`${front}UpperLeg`, "flexion", "maximum");
  const twist: number = Math.min(
    90 - opened,
    share * (room("spine", "twist", "maximum") + room("chest", "twist", "maximum")),
  );
  const cervical: number =
    share * (room("neck", "twist", "maximum") + room("head", "twist", "maximum"));
  const hang: IAutoMovieMotionHumanJoints.Angles = standingWorkoutArms([0, 5, 0], 5);
  function trunk(
    flexion: number,
    lateral: number,
    turned: number,
  ): IAutoMovieMotionHumanJoints.Angles {
    const [spineFlexion, chestFlexion] = split(flexion, [
      room("spine", "flexion", flexion < 0 ? "minimum" : "maximum"),
      room("chest", "flexion", flexion < 0 ? "minimum" : "maximum"),
    ]);
    const [spineLateral, chestLateral] = split(lateral, [
      room("spine", "abduction", lateral < 0 ? "minimum" : "maximum"),
      room("chest", "abduction", lateral < 0 ? "minimum" : "maximum"),
    ]);
    const [spineTwist, chestTwist] = split(turned, [
      room("spine", "twist", turned < 0 ? "minimum" : "maximum"),
      room("chest", "twist", turned < 0 ? "minimum" : "maximum"),
    ]);
    return {
      spine: [spineFlexion!, spineLateral!, spineTwist!],
      chest: [chestFlexion!, chestLateral!, chestTwist!],
    };
  }
  function look(turned: number): IAutoMovieMotionHumanJoints.Angles {
    const [neck, head] = split(turned, [
      room("neck", "twist", turned < 0 ? "minimum" : "maximum"),
      room("head", "twist", turned < 0 ? "minimum" : "maximum"),
    ]);
    return { neck: [0, 0, neck!], head: [0, 0, head!] };
  }
  function posed(): IPose {
    if (kind === "triangle") {
      // Both legs straight, as far as the rear ankle, the rear hip and the
      // front ankle allow.
      const lean: number = Math.min(
        ankle,
        sin > 0 ? abductionRear / sin : Infinity,
        extension / cos,
        share * room(`${front}Foot`, "flexion", "minimum"),
      );
      // The pelvis tilts over the front leg by what the front hip has left.
      const tilt: number = Math.max(
        0,
        Math.min(sin > 0 ? abductionFront / sin : Infinity, flexionFront / cos) - lean,
      );
      const bend: number =
        share *
        (room("spine", "abduction", front === "right" ? "maximum" : "minimum") +
          room("chest", "abduction", front === "right" ? "maximum" : "minimum"));
      return {
        stride: 2 * leg * Math.sin(radians(lean)),
        stretched: key(opened * open, tilt * cos, tilt * sin * open, {
          ...standingWorkoutArms([0, 90, 0], 0),
          ...trunk(0, bend * open, twist * open),
          ...look(Math.min(90, cervical) * open),
          [`${front}UpperLeg`]: [(lean + tilt) * cos, (lean + tilt) * sin, opened],
          [`${front}LowerLeg`]: [0, 0, 0],
          [`${front}Foot`]: [-lean, 0, 0],
          [`${rear}UpperLeg`]: [-(lean - tilt) * cos, (lean - tilt) * sin, turn - opened],
          [`${rear}LowerLeg`]: [0, 0, 0],
          [`${rear}Foot`]: [lean * Math.cos(radians(turn)), 0, 0],
        }),
      };
    }
    // The rear leg leans as far as its ankle and hip allow, the pelvis tilting
    // forward for the extension beyond the hip's, as far as the spine arches
    // back to hold the chest upright.
    const bounded: number = Math.min(
      ankle,
      sin > 0 ? abductionRear / sin : Infinity,
      (extension + arch) / cos,
    );
    const tiltOf = (lean: number): number => Math.max(0, lean * cos - extension);
    // The front thigh at most level, within the front hip's flexion and
    // abduction once the pelvis tilts.
    const thighOf = (lean: number): number =>
      degrees(
        Math.acos(Math.min(1, Math.max(-1, (leg * Math.cos(radians(lean)) - shank) / thigh))),
      );
    const level: number = Math.min(
      90,
      sin > 0 ? abductionFront / sin : Infinity,
      (flexionFront - tiltOf(bounded)) / cos,
    );
    const lean: number =
      thighOf(bounded) <= level
        ? bounded
        : degrees(Math.acos((shank + thigh * Math.cos(radians(level))) / leg));
    const knee: number = Math.min(thighOf(lean), level);
    const tilt: number = tiltOf(lean);
    const stride: number = leg * Math.sin(radians(lean)) + thigh * Math.sin(radians(knee));
    const legs: IAutoMovieMotionHumanJoints.Angles = {
      [`${front}UpperLeg`]: [knee * cos + tilt, knee * sin, opened],
      [`${front}LowerLeg`]: [knee, 0, 0],
      [`${front}Foot`]: [0, 0, 0],
      [`${rear}UpperLeg`]: [-(lean * cos - tilt), lean * sin, turn - opened],
      [`${rear}LowerLeg`]: [0, 0, 0],
      [`${rear}Foot`]: [lean * Math.cos(radians(turn)), 0, 0],
    };
    return kind === "warriorOne"
      ? {
          stride,
          stretched: key(0, tilt, 0, {
            ...standingWorkoutArms(
              [props.read("stretch.overheadShoulder"), 0, 0],
              props.read("stretch.overheadElbow"),
            ),
            ...trunk(-tilt, 0, 0),
            ...legs,
          }),
        }
      : {
          stride,
          stretched: key(opened * open, tilt, 0, {
            ...standingWorkoutArms([0, 90, 0], 0),
            ...trunk(-tilt, 0, twist * open),
            // The arms stand square out from the chest, so the head turns a
            // right angle from it to look over the front hand, whatever the
            // pelvis and the spine leave of the chest's own turn.
            ...look(-Math.min(90, cervical) * open),
            ...legs,
          }),
        };
  }
  const pose: IPose = posed();
  // Landed, both legs straight astride the stride, the pelvis square and
  // tilting forward only for the rear extension beyond the hip's.
  const straddle: number = degrees(Math.asin(Math.min(1, pose.stride / (2 * leg))));
  const landed: number = Math.min(arch, Math.max(0, straddle - extension));
  const planted: IAutoMovieMotionHumanExerciseKey.IKey = key(0, landed, 0, {
    ...hang,
    ...trunk(-landed, 0, 0),
    [`${front}UpperLeg`]: [straddle + landed, 0, 0],
    [`${front}LowerLeg`]: [0, 0, 0],
    [`${front}Foot`]: [-straddle, 0, 0],
    [`${rear}UpperLeg`]: [-(straddle - landed), 0, turn],
    [`${rear}LowerLeg`]: [0, 0, 0],
    [`${rear}Foot`]: [straddle * Math.cos(radians(turn)), 0, 0],
  });
  return stretchStance(context, {
    moving: rear,
    stride: pose.stride,
    turn,
    planted,
    stretched: pose.stretched,
    standing: standingWorkoutUpright(hang),
    enter: props.enter,
    hold: props.hold,
    uses: props.uses,
  });
}

/** A pose's stride and its held key. */
interface IPose {
  stride: number;
  stretched: IAutoMovieMotionHumanExerciseKey.IKey;
}

/** State a key of the whole body's turn and tilts and its joint angles. */
function key(
  yaw: number,
  pitch: number,
  roll: number,
  joints: IAutoMovieMotionHumanJoints.Angles,
): IAutoMovieMotionHumanExerciseKey.IKey {
  return { yaw, pitch, roll, lift: 0, joints };
}

/** Share a total among joints by their rooms, evenly when one is free. */
function split(total: number, rooms: readonly number[]): number[] {
  const sum: number = rooms.reduce((a: number, b: number): number => a + b, 0);
  return rooms.map((r: number): number =>
    sum > 0 && Number.isFinite(sum) ? (total * r) / sum : total / rooms.length,
  );
}

/** Convert degrees to radians. */
function radians(value: number): number {
  return (value * Math.PI) / 180;
}

/** Convert radians to degrees. */
function degrees(value: number): number {
  return (value * 180) / Math.PI;
}
