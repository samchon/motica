import {
  AutoMovieEngineAnkleDorsiflexion,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanDive,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFrozen as gymnasticsFlightPrepareFrozen } from "../../airborne-motion/gymnastics-flight/prepareFrozen";
import { prepareFloorEntryFeetCheck } from "../../floor-support/prepareFloorEntryFeetCheck";
import { diveContacts } from "../../floor/diveContacts";
import { diveCrouched } from "../../floor/diveCrouched";
import { diveCrouchedOn } from "../../floor/diveCrouchedOn";
import { diveFootRoll } from "../../floor/diveFootRoll";
import { diveLift } from "../../floor/diveLift";
import { prepareHumanShapeBlend } from "../../pose-shape-blend/prepareHumanShapeBlend";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { HUMAN_BONES_FEET } from "../HUMAN_BONES_FEET";
import { HUMAN_BONES_HIPS } from "../HUMAN_BONES_HIPS";
import type { IHumanPoseBones } from "../IHumanPoseBones";
import { diveAnkleMid } from "../diveAnkleMid";
import { preparePoseBones } from "../preparePoseBones";
import { prepareResolveHumanPosture } from "../prepareResolveHumanPosture";
import { APEX as DIVE_APEX } from "./APEX";
import type { Feet as DiveFeet } from "./Feet";
import type { FootRoll as DiveFootRoll } from "./FootRoll";
import type { Lift as DiveLift } from "./Lift";
import { PHASES as DIVE_PHASES } from "./PHASES";
import { REACH as DIVE_REACH } from "./REACH";
import { SHAPES as DIVE_SHAPES } from "./SHAPES";
import type { ShapeReader as DiveShapeReader } from "./ShapeReader";
import { TOE_OFF as DIVE_TOE_OFF } from "./TOE_OFF";
import { TURN as DIVE_TURN } from "./TURN";

/*
 * A fall onto the floor on purpose from a stance: a goalkeeper's dive to the
 * side, or a sliding tackle forward on the hip.
 *
 * Every second the body is a set of joint angles blended from the entry's
 * toward the kind's (`SHAPES`, provisional), turned about one axis of its own
 * (the dive about its forward axis, so it lands on its side; the slide about
 * its lateral axis, leaning back), and placed with its root on a path:
 *
 * - `dive`: a crouch with the feet planted and the knees bending under the
 *   lowered root (`humanTrunkPosePlanted`), then a flight
 *   whose hips move `REACH` statures to the side on a parabola `APEX` statures
 *   above the line from take-off to landing, the body turning a quarter about
 *   its forward axis on the way while its joints extend from the crouch's
 *   solved angles into the shape, then lying on its side where it landed. The
 *   flight is the one airborne part, on that one axis.
 * - `slide`: the body leans back and sinks onto its hip while its hips slide
 *   `REACH` statures forward and slowing to rest, the lead leg reaching ahead
 *   and the trailing one bent under, never off the floor.
 *
 * Landed, the root is placed so the lowest joint centre lies at the ankle's
 * standing height above the floor, as on the feet.
 *
 * Toe-off, in a dive: over the crouch's last `TOE_OFF` seconds each planted
 * foot rolls about its ball, the heel rising, by the angle (solved on the
 * planted take-off, `SECANT`) that brings the take-off's ankle to what a
 * weightless ankle reaches (`AutoMovieEngineAnkleDorsiflexion.unloaded`), so the feet leave
 * the floor plantarflexed, as the push-off's plantarflexion leaves them, and
 * stay so in the air.
 *
 * Contact windows: the feet plant through the crouch; in a slide they then bear
 * on the floor, sliding with the body, to the end; landed, the seat lies on the
 * floor (the hip) and, in a dive, the lower hand plants beside it.
 *
 * First pass: the take-off is not driven by the legs' push, the landing does
 * not absorb the fall through the arm, and a slide from a run starts from the
 * run's posture at rest, not its speed.
 */

/**
 * Plan a dive or a slide.
 * Parameter context: The action's context.
 * Returns: The plan.
 * When the entry is not on both feet.
 */
export function plan(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDive.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const kind: IAutoMovieMotionHumanDive.Kind = context.params.kind ?? "dive";
  const toLeft: number = (context.params.side ?? "left") === "left" ? 1 : -1;
  const feet: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDive.IParams>["entry"]["feet"] =
    context.entry.feet;
  const placed: ReturnType<ReturnType<typeof prepareFloorEntryFeetCheck>> = prepareFloorEntryFeetCheck(
    `a ${kind} starts from both feet on the floor`,
    "stand before it",
  )(feet.left.planted, feet.right.planted, context.offset, context.entry.posture.root);
  if (!placed.success) return placed;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const stature: number = body.measure.stature;
  const [crouch, travel, rest]: readonly [number, number, number] =
    DIVE_PHASES[kind];
  const ankles: IAutoMovieVector3 = {
    x: (feet.left.ankle.x + feet.right.ankle.x) / 2,
    y: (feet.left.ankle.y + feet.right.ankle.y) / 2,
    z: (feet.left.ankle.z + feet.right.ankle.z) / 2,
  };
  const frame: IAutoMovieMotionHumanFrame = {
    origin: { x: 0, y: 0, z: 0 },
    yaw: entry.yaw,
  };
  const away: IAutoMovieVector3 = prepareHumanFramePoint(frame)(
    kind === "dive" ? { x: toLeft, y: 0, z: 0 } : { x: 0, y: 0, z: 1 },
  );

  // The joints a ratio of the way from `from` to the kind's shape,
  // mirrored for a dive to the right, turned about the kind's axis.
  const targets: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const [bone, angles] of Object.entries(DIVE_SHAPES[kind]) as [
    AutoMovieHumanoidBone,
    readonly [number, number, number],
  ][])
    targets[
      kind === "dive" && toLeft < 0
        ? ((bone.startsWith("left")
            ? bone.replace(/^left/, "right")
            : bone.replace(/^right/, "left")) as AutoMovieHumanoidBone)
        : bone
    ] = angles;
  function prepareShape(
    from: IAutoMovieMotionHumanPosture["joints"],
  ): DiveShapeReader {
    // The joints the shape leaves alone stay as `from` holds them.
    const blend: (
      ratio: number,
    ) => IAutoMovieMotionHumanPosture["joints"] = prepareHumanShapeBlend(from, {
      ...from,
      ...targets,
    });
    return (ratio: number, turn: number): IAutoMovieMotionHumanPosture => {
      return {
        ...entry,
        root: { x: 0, y: 0, z: 0 },
        joints: blend(ratio),
        limbs: {},
        ...(kind === "dive"
          ? { roll: entry.roll - toLeft * turn }
          : { pitch: entry.pitch + turn }),
      };
    };
  }
  // The shape starts from the entry as it is shown: its displayed joints,
  // the stance's bent knees among them, so the crouch's first second places
  // the root where the entry stands it and the legs as the entry bends
  // them, rather than straight legs under a root raised off the stance's.
  const shown: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const joint of context.entry.pose.joints)
    shown[joint.bone] = [
      joint.flexion ?? 0,
      joint.abduction ?? 0,
      joint.twist ?? 0,
    ];
  const shape: DiveShapeReader = prepareShape({ ...entry.joints, ...shown });
  const readAnkles: IHumanPoseBones = preparePoseBones(body, HUMAN_BONES_FEET);
  const ankleMid = diveAnkleMid({ readAnkles, body });

  // Take-off: crouched on the feet, a third of the way into the shape. The
  // root goes down with the legs planted on the entry's feet, so the knees
  // bend under it instead of the straight legs sinking into the floor.
  const plant: Record<
    AutoMovieHumanSide,
    IAutoMovieMotionHumanFoot.IPlacement
  > = {
    left: { ankle: feet.left.ankle, rotation: feet.left.rotation },
    right: { ankle: feet.right.ankle, rotation: feet.right.rotation },
  };
  const crouchedOn = diveCrouchedOn({
    shape,
    ankleMid,
    ankles,
    stature,
    plant,
    body,
  });

  // Toe-off (a dive's; a slide's feet stay on the floor): each foot rolls
  // about its ball, toes down, by the angle that brings the take-off's
  // ankle to the unloaded limit. The heel's rise moves the ankle under the
  // fixed hips, so the knee and the shank's lean change with the roll too:
  // the angle is solved on the planted take-off itself, by secant steps
  // from the flat take-off's excess.
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  const roll: (side: AutoMovieHumanSide) => DiveFootRoll = diveFootRoll({
    feet,
    body,
    up,
  });
  const rolls: Readonly<Record<AutoMovieHumanSide, DiveFootRoll>> = {
    left: roll("left"),
    right: roll("right"),
  };
  function rolled(lift: DiveLift): DiveFeet {
    return {
      left: rolls.left(lift.left),
      right: rolls.right(lift.right),
    };
  }
  // How far each take-off ankle stays dorsiflexed past the unloaded limit.
  const frozen = gymnasticsFlightPrepareFrozen(body);
  function excess(on?: DiveFeet): DiveLift {
    const joints: IAutoMovieMotionHumanPosture["joints"] =
      frozen(crouchedOn(1, on)).joints;
    return {
      left:
        (joints.leftFoot?.[0] ?? 0) -
        AutoMovieEngineAnkleDorsiflexion.unloaded,
      right:
        (joints.rightFoot?.[0] ?? 0) -
        AutoMovieEngineAnkleDorsiflexion.unloaded,
    };
  }
  const lift: DiveLift = diveLift({ kind, excess, rolled });
  const toeOff: number = Math.min(DIVE_TOE_OFF, crouch);
  const crouched = diveCrouched({
    crouch,
    toeOff,
    lift,
    crouchedOn,
    rolled,
  });
  const takeoff: IAutoMovieMotionHumanPosture = crouched(crouch);
  const off: IAutoMovieVector3 = takeoff.root;

  // The flight leaves from the take-off's solved joints, its bent knees
  // included, and extends them into the kind's shape, so the legs push out
  // of the crouch rather than snapping straight as the feet leave.
  const launch: IAutoMovieMotionHumanPosture["joints"] =
    frozen(takeoff).joints;
  const launchShape: DiveShapeReader = prepareShape(launch);

  // Landed: the full shape, its lowest joint at the ankles' height, the
  // hips joint `REACH` statures from where it took off (the turn moves the
  // hips about the root, so the root is placed for the hips).
  const landedShape: IAutoMovieMotionHumanPosture = launchShape(
    1,
    DIVE_TURN[kind],
  );
  const landedBones: IAutoMovieResolvedBones = preparePoseBones(body)(
    prepareResolveHumanPosture(body)(landedShape).pose,
  );
  let lowest: number = Infinity;
  for (const bone of landedBones)
    if (bone !== undefined) lowest = Math.min(lowest, bone.worldPosition.y);
  const startHips: IAutoMovieVector3 = preparePoseBones(body, HUMAN_BONES_HIPS)(
    prepareResolveHumanPosture(body, HUMAN_BONES_HIPS)(takeoff).pose,
  )[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  const landedHips: IAutoMovieVector3 =
    landedBones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
  const landed: IAutoMovieVector3 = {
    x: startHips.x + away.x * DIVE_REACH[kind] * stature - landedHips.x,
    y: ankles.y - lowest,
    z: startHips.z + away.z * DIVE_REACH[kind] * stature - landedHips.z,
  };

  const duration: number = crouch + travel + rest;
  const landingTime: number = crouch + travel;
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function ratio(t: number): number {
    return t / duration;
  }
  const contacts: IAutoMovieMotionHumanContactWindow[] = diveContacts({
    ratio,
    crouch,
    kind,
    travel,
    toLeft,
  });
  const value: IAutoMovieMotionHumanActionPlan = {
    end: duration,
    events: [
      { name: "takeOff", time: crouch },
      { name: "landed", time: landingTime },
    ],
    contacts,
    physicalWindow: { start: crouch, end: landingTime },
    posture: (t: number): IAutoMovieMotionHumanPosture => {
      const clamped: number = Math.min(duration, Math.max(0, t));
      if (clamped < crouch) return crouched(clamped);
      if (clamped === crouch) return takeoff;
      if (clamped >= landingTime) return { ...landedShape, root: landed };
      const u: number = (clamped - crouch) / travel;
      const s: number =
        kind === "dive"
          ? u
          : share(u);
      const posture: IAutoMovieMotionHumanPosture = launchShape(
        s,
        DIVE_TURN[kind] * s,
      );
      const rise: number =
        kind === "dive" ? 4 * DIVE_APEX * stature * u * (1 - u) : 0;
      return {
        ...posture,
        root: {
          x: off.x + (landed.x - off.x) * s,
          y: off.y + (landed.y - off.y) * s + rise,
          z: off.z + (landed.z - off.z) * s,
        },
      };
    },
  };
  return { success: true, value };
}
