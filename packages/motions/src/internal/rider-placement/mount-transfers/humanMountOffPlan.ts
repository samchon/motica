import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanRise,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionPropDrive,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { trajectoryArmGoal } from "../../arm-placement/trajectoryArmGoal";
import { humanArmPlannedTogether } from "../../arm-pose-planning/humanArmPlannedTogether";
import { HUMAN_ARM_SWING_PHASES } from "../../arm-trajectory/swing/HUMAN_ARM_SWING_PHASES";
import { prepareCarryHumanArmSwing } from "../../arm-trajectory/swing/prepareCarryHumanArmSwing";
import { prepareHumanArmCarriage } from "../../arm-trajectory/swing/prepareHumanArmCarriage";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { humanPostureHeadingAngles } from "../../body-kinematics/humanPostureHeadingAngles";
import { prepareHumanHangingGoals } from "../../body-kinematics/prepareHumanHangingGoals";
import { prepareArms as seatedHandsPrepareArms } from "../../body-kinematics/seated-hands/prepareArms";
import { contact as humanSupportFrameContact } from "../../carrier-support/human-support-frame/contact";
import { floor as humanSupportFrameFloor } from "../../carrier-support/human-support-frame/floor";
import { readSupportObservation } from "../../carrier-support/readSupportObservation";
import { STAND_TOE_OUT } from "../../foot-support/STAND_TOE_OUT";
import { humanFootHeading } from "../../foot-support/humanFootHeading";
import { prepareStandingLegs } from "../../foot-support/prepareStandingLegs";
import { prepareBlendHumanJointBetween } from "../../joint-interpolation/prepareBlendHumanJointBetween";
import { prepareOmitHumanLimbs } from "../../limb-chain-placement/prepareOmitHumanLimbs";
import { trajectoryHumanLegs } from "../../limb-swivel/trajectoryHumanLegs";
import { WALK_LIFT } from "../../locomotion/WALK_LIFT";
import { prepareStandRoot } from "../../locomotion/prepareStandRoot";
import { readMotionManner } from "../../phase-clock/readMotionManner";
import { prepareHumanFrameLocal } from "../../reference-frames/prepareHumanFrameLocal";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { prepareRoot as seatedPrepareRoot } from "../../seated-placement/seated/prepareRoot";
import { prepareSocket as seatedPrepareSocket } from "../../seated-placement/seated/prepareSocket";
import type { ISupportKeyBlendPair } from "../../locomotion/ISupportKeyBlendPair";
import { prepareHumanTrunkPoseIncline } from "../../trunk-pose/prepareHumanTrunkPoseIncline";
import { prepareHipJoints } from "../equestrian/prepareHipJoints";
import { HUMAN_MOUNT_AHEAD } from "./HUMAN_MOUNT_AHEAD";
import { HUMAN_MOUNT_BESIDE } from "./HUMAN_MOUNT_BESIDE";
import { HUMAN_MOUNT_HOP } from "./HUMAN_MOUNT_HOP";
import { HUMAN_MOUNT_LEAN } from "./HUMAN_MOUNT_LEAN";
import { HUMAN_MOUNT_OVER } from "./HUMAN_MOUNT_OVER";
import type { IHumanMountFoot } from "./IHumanMountFoot";
import type { IHumanMountOffFootMotion } from "./IHumanMountOffFootMotion";
import type { IHumanMountOffSupportsFrame } from "./IHumanMountOffSupportsFrame";
import type { HumanMountOffSupportsOffset } from "./HumanMountOffSupportsOffset";
import type { IHumanSwungLegSwing } from "./IHumanSwungLegSwing";
import type { IPrepareMountOffFloorPlaced } from "./IPrepareMountOffFloorPlaced";
import type { PrepareMountOffFloorRead } from "./PrepareMountOffFloorRead";
import type { TrajectoryHumanLegsSeeded } from "./TrajectoryHumanLegsSeeded";
import { humanMountHeld } from "./humanMountHeld";
import type { Frame } from "./humanMountOffPlan-operations/Frame";
import type { IPlanFrameAtTilt } from "./humanMountOffPlan-operations/IPlanFrameAtTilt";
import type { PlanPart } from "./humanMountOffPlan-operations/PlanPart";
import { REACH_RATE } from "./humanMountOffPlan-operations/REACH_RATE";
import { TRUNK } from "./humanMountOffPlan-operations/TRUNK";
import { humanMountSpan } from "./humanMountSpan";
import { humanSwungLegPlan } from "./humanSwungLegPlan";
import { prepareHumanMountBetweenToBend } from "./prepareHumanMountBetweenToBend";
import { prepareHumanMountLeg } from "./prepareHumanMountLeg";
import { prepareHumanMountOffSupportsDeparture } from "./prepareHumanMountOffSupportsDeparture";
import { prepareHumanMountOffSupportsFeet } from "./prepareHumanMountOffSupportsFeet";
import { prepareHumanMountOffSupportsMaterial } from "./prepareHumanMountOffSupportsMaterial";
import { prepareHumanMountPushTip } from "./prepareHumanMountPushTip";
import { prepareMountHangSwing } from "./prepareMountHangSwing";
import { prepareMountOffFloor } from "./prepareMountOffFloor";
import { preparePrepareMountHangDrive } from "./preparePrepareMountHangDrive";
import { prepareSeatedPalms } from "./prepareSeatedPalms";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * Getting off a high seat onto the floor: what `rise` plans where a foot is off
 * the floor, on a rest or hanging.
 *
 * The goal is the standing posture of the stand law over two floor places:
 * ahead of the seat, the pelvis `HumanMount.AHEAD` thigh lengths ahead of where
 * it sat, or beside a seat sat astride, `HumanMount.BESIDE` thigh lengths
 * beyond where the near foot rode. The seat socket travels from the seat to
 * where it stands there, the root follows from it and the trunk's pitch, and
 * the legs and the hands are solved by inverse kinematics.
 *
 * The socket leaves the seat at 15 % of the time, the `seatOff`; sideways it
 * first rises `HumanMount.HOP` so the thigh clears the seat. Both feet leave
 * their rests before that, while the seat still bears the body: a leg cannot
 * hold a fixed rest under a pelvis that travels. The first foot off, at 5 %, is
 * the left one, or sideways the far one, whose ankle passes back over the seat
 * (`HumanMount.OVER`); the other follows at 10 %. Each lands at the first
 * instant, from 30 %, at which its leg reaches its floor place from the
 * descending hip, the second at least 20 % after it left. Where no leg reaches
 * the floor from the seat, the body slides off it until the first foot lands;
 * stepping down in a stirrup is not modelled. `standing` comes at 90 %.
 *
 * The time is `2 (1 + 0.6 (r - 1))` seconds for a socket resting at `r` of the
 * popliteal height, at most 4 (provisional, as getting on). First pass: the
 * pelvis does not turn while a leg swings over, and the hands hold nothing.
 */
/**
 * Plan getting off a seat.
 * Parameter context: The rise's context.
 * Parameter entered: The seat socket where it rests at entry, world metres.
 * Parameter r: The socket's height as a share of the popliteal height.
 * Returns: The plan, with the rise's events `seatOff` and `standing`.
 */
export function humanMountOffPlan(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRise.IParams>,
  entered: IAutoMovieVector3,
  r: number,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const entry: IAutoMovieMotionHumanEntryState = context.entry;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const socketOf: ReturnType<typeof seatedPrepareSocket> =
    seatedPrepareSocket(body);
  const rootOf: ReturnType<typeof seatedPrepareRoot> =
    seatedPrepareRoot(body);
  const hipsOf: ReturnType<typeof prepareHipJoints> = prepareHipJoints(body);
  const incline: ReturnType<typeof prepareHumanTrunkPoseIncline> =
    prepareHumanTrunkPoseIncline();
  const pitch0: number = entry.posture.pitch;
  const sat: IAutoMovieMotionHumanSeated.ISeat | undefined =
    entry.base.kind === "seated" ? entry.base.seat : undefined;
  const side: AutoMovieHumanSide | undefined =
    sat?.mount === "left" || sat?.mount === "right" ? sat.mount : undefined;
  const to: NonNullable<IAutoMovieMotionHumanRise.IParams["to"]> =
    context.params.to ?? (sat?.astride === true ? (side ?? "left") : "front");

  // A seat got onto from one side only is got off on that side.
  if (sat?.astride === true && side !== undefined && to !== side)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "to",
      value: to,
      feasible: { kind: "alternatives", values: [side] },
      reason: `this seat is got off on its ${side}, the side it is mounted from, and the rise asks for ${to}`,
      fix: `leave \`to\` out, or give ${side}`,
    }, context.offset, entered);
  const sideways: boolean = to !== "front";
  const near: AutoMovieHumanSide = to === "right" ? "right" : "left";
  const leader: AutoMovieHumanSide = sideways
    ? near === "left"
      ? "right"
      : "left"
    : "left";
  const follower: AutoMovieHumanSide = leader === "left" ? "right" : "left";
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, context.params.manner);
  if (!manner.success) return manner;
  const duration: number =
    Math.min(4, 2 * (1 + 0.6 * Math.max(0, r - 1))) *
    manner.value.tempo;
  const seatOff: number = 0.15 * duration;
  function footOff(side: AutoMovieHumanSide): number {
    return side === leader ? seatOff / 3 : (2 / 3) * seatOff;
  }
  const seat: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    entry.supports.find(
      (bearing): boolean =>
        bearing.part === "seat" && bearing.kind === "seat",
    );
  const binding: ReturnType<typeof readHumanPropBinding> | undefined =
    sat?.astride === true && seat?.support.kind === "prop"
      ? readHumanPropBinding(context, seat.support.subject)
      : undefined;
  const reader: IAutoMovieMotionHumanPropReader | undefined = binding?.value ?? undefined;
  const seatSupport: ReturnType<typeof prepareHumanMountOffSupportsMaterial> | undefined =
    reader !== undefined && seat?.support.kind === "prop"
      ? prepareHumanMountOffSupportsMaterial(
          reader,
          seat.support.point,
          context.offset,
          seatOff,
          {
            position: entry.pose.root?.translation ?? entry.posture.root,
            rotation:
              entry.pose.root?.rotation ?? humanPostureHeading(entry.posture),
          },
        )
      : undefined;
  const footSupport: ReturnType<typeof prepareHumanMountOffSupportsFeet> | undefined =
    sat?.astride === true ? prepareHumanMountOffSupportsFeet(context, footOff) : undefined;
  const warnings: IAutoMovieMotionError[] = [
    ...(manner.warnings ?? []), ...(binding?.warnings ?? []),
    ...(seatSupport?.warnings ?? []), ...(footSupport?.warnings ?? []),
  ];
  if (binding?.success === false || seatSupport?.success === false || footSupport?.success === false)
    return {
      success: false, value: null, warnings,
      errors: [
        ...(binding?.success === false ? binding.errors : []),
        ...(seatSupport?.success === false ? seatSupport.errors : []),
        ...(footSupport?.success === false ? footSupport.errors : []),
      ],
    };
  const carriedSeat: IHumanMountOffSupportsFrame | undefined = seatSupport?.value;
  const exitHeading:
    | ReturnType<typeof humanPostureHeadingAngles>
    | undefined =
    carriedSeat === undefined
      ? undefined
      : humanPostureHeadingAngles(carriedSeat.end.rotation);
  const yaw: number = exitHeading?.yaw ?? entry.posture.yaw;
  const start: IAutoMovieVector3 =
    carriedSeat === undefined || exitHeading === undefined
      ? entered
      : socketOf({
          ...entry.posture,
          ...exitHeading,
          root: carriedSeat.end.position,
        });
  const legged: ReturnType<ReturnType<typeof prepareStandingLegs>> =
    prepareStandingLegs(body)(yaw);

  const carriedFeet: NonNullable<ReturnType<typeof prepareHumanMountOffSupportsFeet>["value"]> =
    footSupport?.value ?? {};

  // Where it stands afterwards: the pelvis clear of the seat, the feet at their rest places under it.
  const under: IAutoMovieMotionHumanFrame = {
    origin: { ...start, y: humanSupportFrameFloor(body, entry) },
    yaw,
  };
  const nearAnkle: IAutoMovieVector3 =
    carriedFeet[near]?.end.point ?? entry.feet[near].ankle;
  const stood: IAutoMovieMotionHumanFrame = {
    origin: prepareHumanFramePoint(under)(
      sideways
        ? {
            x:
              (near === "left" ? 1 : -1) *
              (Math.abs(prepareHumanFrameLocal(under)(nearAnkle).x) +
                HUMAN_MOUNT_BESIDE * m.thigh),
            y: 0,
            z: 0,
          }
        : { x: 0, y: 0, z: HUMAN_MOUNT_AHEAD * m.thigh },
    ),
    yaw,
  };
  const stoodAt: ReturnType<typeof prepareHumanFramePoint> =
    prepareHumanFramePoint(stood);
  function floorPlace(side: AutoMovieHumanSide): IAutoMovieVector3 {
    const rest: IAutoMovieVector3 =
      body.rest[
        side === "left"
          ? AutoMovieEngineBoneIndex.leftFoot
          : AutoMovieEngineBoneIndex.rightFoot
      ]!;
    return stoodAt({
      x: rest.x,
      y: m.ankleHeight,
      z: rest.z,
    });
  }
  const landing: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: floorPlace("left"),
    right: floorPlace("right"),
  };
  const goal: IAutoMovieVector3 = socketOf({
    root: prepareStandRoot(body)(landing, yaw),
    yaw,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  });

  const handRelease: number = 0.3 * duration;
  const standing: number = 0.9 * duration;
  const hop: number = sideways ? HUMAN_MOUNT_HOP * m.thigh : 0;
  const relaxed: IAutoMovieMotionHumanPosture["joints"] = {
    ...body.relaxed,
    ...body.upright.joints,
  };
  const crossing: readonly [number, number] = sideways
    ? [0.3 * duration, 0.8 * duration]
    : [seatOff, 0.8 * duration];
  const enteredJoints: IAutoMovieMotionHumanPosture["joints"] = {};
  if (carriedSeat !== undefined)
    for (const joint of entry.pose.joints)
      enteredJoints[joint.bone] = [
        joint.flexion ?? 0,
        joint.abduction ?? 0,
        joint.twist ?? 0,
      ];
  const leanAt: number = 0.4 * duration;
  const seatMotion: HumanMountOffSupportsOffset | undefined =
    carriedSeat === undefined
      ? undefined
      : prepareHumanMountOffSupportsDeparture(carriedSeat, leanAt - seatOff);
  const peak: IPlanFrameAtTilt = incline(relaxed, HUMAN_MOUNT_LEAN);
  const trunk: readonly ISupportKeyBlendPair[] =
    carriedSeat === undefined
      ? []
      : TRUNK.map((bone: AutoMovieHumanoidBone): ISupportKeyBlendPair => ({
          bone,
          read: prepareBlendHumanJointBetween(body, bone)(
            enteredJoints[bone] ?? [0, 0, 0],
            peak.joints[bone] ?? [0, 0, 0],
          ),
        }));
  const peakRotation: IAutoMovieQuaternion = humanPostureHeading({
    yaw,
    pitch: peak.pitch,
    roll: 0,
  });
  const rising: ((u: number) => IAutoMovieQuaternion) | undefined =
    carriedSeat === undefined
      ? undefined
      : AutoMovieEngineQuaternion.prepareSlerp(
          carriedSeat.end.rotation,
          peakRotation,
        );
  function frameAt(t: number): Frame {
    if (carriedSeat !== undefined && t < seatOff) {
      const frame: IAutoMovieRigidTransform | null =
        readSupportObservation(context, carriedSeat.at(t));
      if (frame === null) return { ...entry.posture, joints: enteredJoints };
      return {
        root: frame.position,
        ...humanPostureHeadingAngles(frame.rotation),
        joints: enteredJoints,
      };
    }
    const across: number = share(
      (t - crossing[0]) / (crossing[1] - crossing[0]),
    );
    const socket: IAutoMovieVector3 = {
      x: start.x + (goal.x - start.x) * across,
      y:
        start.y +
        hop * share((t - seatOff) / (0.2 * duration)) +
        (goal.y - start.y - hop) *
          share((t - 0.35 * duration) / (0.5 * duration)),
      z: start.z + (goal.z - start.z) * across,
    };
    if (carriedSeat !== undefined && t < leanAt) {
      const u: number = share((t - seatOff) / (leanAt - seatOff));
      const rotation: IAutoMovieQuaternion = rising!(u);
      const root: IAutoMovieVector3 = rootOf(
        socket,
        humanPostureHeadingAngles(rotation),
      );
      const moving: IAutoMovieRigidTransform | undefined = seatMotion?.(
        t - seatOff,
      );
      const heading: ReturnType<typeof humanPostureHeadingAngles> =
        humanPostureHeadingAngles(
          moving === undefined
            ? rotation
            : AutoMovieEngineQuaternion.multiply(moving.rotation, rotation),
        );
      const joints: IAutoMovieMotionHumanPosture["joints"] = { ...relaxed };
      for (const { bone, read } of trunk) joints[bone] = read(u);
      return {
        root:
          moving === undefined
            ? root
            : AutoMovieEngineVector3.add(root, moving.position),
        ...heading,
        joints,
      };
    }
    const lean: number =
      t < leanAt
        ? pitch0 + (HUMAN_MOUNT_LEAN - pitch0) * share(t / leanAt)
        : HUMAN_MOUNT_LEAN * (1 - share((t - leanAt) / (0.6 * duration)));
    const tilt: IPlanFrameAtTilt = incline(relaxed, lean);
    return {
      root: rootOf(socket, { yaw, pitch: tilt.pitch, roll: 0 }),
      yaw,
      pitch: tilt.pitch,
      roll: 0,
      joints: tilt.joints,
    };
  }
  const span: readonly [number, number] = humanMountSpan(body);
  function stretch(
    t: number,
    side: AutoMovieHumanSide,
    ankle: IAutoMovieVector3,
  ): number {
    const frame: Frame = frameAt(t);
    return AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        ankle,
        hipsOf(
          frame.root,
          humanPostureHeading(frame),
          frame.joints.hips,
        )[side],
      ),
    );
  }

  // A leg reaches a place within its reachable band, or as far as it stands stretched in the quiet stance the getting off ends in, which holds it nearer straight than the band's edge.
  const standingReach: Record<AutoMovieHumanSide, number> = {
    left: Math.max(span[1], stretch(duration, "left", landing.left)),
    right: Math.max(span[1], stretch(duration, "right", landing.right)),
  };
  function reaches(
    t: number,
    side: AutoMovieHumanSide,
    ankle: IAutoMovieVector3,
  ): boolean {
    const d: number = stretch(t, side, ankle);
    return d >= span[0] && d <= standingReach[side];
  }
  function first(
    after: number,
    before: number,
    found: (t: number) => boolean,
  ): number {
    if (after < before && found(after)) return after;
    // Each foot searches on the same clock after its own release so that
    // two feet that first reach the floor on one tick land together.
    for (
      let tick: number = Math.floor(after * REACH_RATE) + 1;
      tick / REACH_RATE < before;
      ++tick
    ) {
      const t: number = tick / REACH_RATE;
      if (found(t)) return t;
    }
    return before;
  }

  // Where each foot is held until it leaves: its rest, or where it hangs.
  function leaving(side: AutoMovieHumanSide): IHumanMountFoot {
    const held: IHumanMountOffFootMotion | undefined = carriedFeet[side];
    return held === undefined
      ? humanMountHeld(entry, side)
      : {
          ankle: held.end.point,
          bend: held.end.bend,
          yaw: humanFootHeading(held.end.rotation),
        };
  }
  const holds: Record<AutoMovieHumanSide, IHumanMountFoot> = {
    left: leaving("left"),
    right: leaving("right"),
  };

  // Both feet leave their rests while the seat still bears the body, the leader first: a leg cannot hold a fixed rest under a pelvis that travels. Each lands when its leg first reaches its floor place.
  const lands: number = first(0.3 * duration, duration, (t: number): boolean =>
    reaches(t, leader, landing[leader]),
  );
  const leaves: number = footOff(follower);
  const leading: readonly [number, number] = [footOff(leader), lands];
  const following: readonly [number, number] = [
    leaves,
    Math.min(
      duration,
      Math.max(
        leaves + 0.2 * duration,
        first(leaves, duration, (t: number): boolean =>
          reaches(t, follower, landing[follower]),
        ),
      ),
    ),
  ];
  const flight: Record<AutoMovieHumanSide, readonly [number, number]> =
    leader === "left"
      ? { left: leading, right: following }
      : { left: following, right: leading };
  const lastLanding: number = Math.max(flight.left[1], flight.right[1]);
  // The outgoing material's motion of a foot that was carried.
  function motionOf(
    side: AutoMovieHumanSide,
  ): HumanMountOffSupportsOffset | undefined {
    const held: IHumanMountOffFootMotion | undefined = carriedFeet[side];
    if (held === undefined) return undefined;
    const [off, on]: readonly [number, number] = flight[side];
    return prepareHumanMountOffSupportsDeparture(held, on - off);
  }
  const footMotion: Record<
    AutoMovieHumanSide,
    HumanMountOffSupportsOffset | undefined
  > = { left: motionOf("left"), right: motionOf("right") };
  const over: IAutoMovieVector3 = prepareHumanFramePoint({
    origin: start,
    yaw,
  })({
    x: 0,
    y: HUMAN_MOUNT_OVER.above * m.thigh,
    z: -HUMAN_MOUNT_OVER.behind * m.thigh,
  });

  const contacts: IAutoMovieMotionHumanContactWindow[] =
    seat === undefined ? [] : [{ ...seat, start: 0, end: seatOff / duration }];
  for (const side of ["left", "right"] as const) {
    const part: PlanPart = `${side}Foot`;
    if (entry.feet[side].planted) {
      const held: NonNullable<(typeof carriedFeet)[typeof side]>["contact"] | undefined = carriedFeet[side]?.contact;
      contacts.push({
        part,
        kind: "plant",
        start: 0,
        end: flight[side][0] / duration,
        // Keep the entry's material socket while that foot still bears.
        support: held?.support ?? humanSupportFrameContact(context, part),
        socket: held?.socket ?? "ball",
      });
    }
    contacts.push({
      part,
      kind: "plant",
      start: flight[side][1] / duration,
      end: 1,
      // It lands on the floor under the seat, at that floor's height.
      support: { kind: "ground", height: under.origin.y },
    });
  }
  // What each foot's goal on a placement and its toes turned down read of the body.
  const legOf: Record<
    AutoMovieHumanSide,
    ReturnType<typeof prepareHumanMountLeg>
  > = {
    left: prepareHumanMountLeg(body, "left"),
    right: prepareHumanMountLeg(body, "right"),
  };
  const tipOf: Record<
    AutoMovieHumanSide,
    ReturnType<typeof prepareHumanMountPushTip>
  > = {
    left: prepareHumanMountPushTip(body, "left"),
    right: prepareHumanMountPushTip(body, "right"),
  };
  function prepareFlight(
    side: AutoMovieHumanSide,
  ): ReturnType<typeof prepareHumanMountBetweenToBend> {
    return prepareHumanMountBetweenToBend(
      holds[side],
      {
        ankle: landing[side],
        yaw: yaw + (side === "left" ? STAND_TOE_OUT : -STAND_TOE_OUT),
      },
      WALK_LIFT * m.hipHeight,
      sideways && side === leader ? over : undefined,
    );
  }
  const flyFeet: Record<AutoMovieHumanSide, ReturnType<typeof prepareFlight>> = {
    left: prepareFlight("left"),
    right: prepareFlight("right"),
  };
  const heldGoals: Record<AutoMovieHumanSide, IAutoMovieHumanLimbGoal> = {
    left: legOf.left(holds.left, entry.feet.left.planted),
    right: legOf.right(holds.right, entry.feet.right.planted),
  };
  const flightLength: Record<AutoMovieHumanSide, number> = {
    left: flight.left[1] - flight.left[0],
    right: flight.right[1] - flight.right[0],
  };
  // The body getting off with its legs' goals at a second, before the hands.
  function lower(
    t: number,
    plants?: Readonly<Record<AutoMovieHumanSide, PrepareMountOffFloorRead>>,
  ): IAutoMovieMotionHumanPosture {
    const frame: Frame = frameAt(t);
    const needsGoal: boolean = plants === undefined || t < lastLanding;
    const standing: IAutoMovieMotionHumanPosture["limbs"] | undefined =
      needsGoal ? legged(frame.root, landing) : undefined;
    const limbs: IAutoMovieMotionHumanPosture["limbs"] = {};
    const joints: IAutoMovieMotionHumanPosture["joints"] = {
      ...frame.joints,
    };
    // Whether a side comes to the hip: a foot carried until it departs, and a
    // foot planted from its arrival, never do.
    function needsHip(side: AutoMovieHumanSide): boolean {
      const [departs, arrives]: readonly [number, number] = flight[side];
      return (
        !(carriedFeet[side] !== undefined && t < departs) &&
        (t < arrives || (t === arrives && plants === undefined))
      );
    }
    // Both hips are read once, when either side needs them.
    const hips: Record<AutoMovieHumanSide, IAutoMovieVector3> | undefined =
      needsHip("left") || needsHip("right")
        ? hipsOf(frame.root, humanPostureHeading(frame), frame.joints.hips)
        : undefined;
    for (const side of ["left", "right"] as const) {
      // One leg's goal is written to its own field.
      function lay(goal: IAutoMovieHumanLimbGoal): void {
        if (side === "left") limbs.leftLeg = goal;
        else limbs.rightLeg = goal;
      }
      const [departs, arrives]: readonly [number, number] = flight[side];
      const carried: IHumanMountOffFootMotion | undefined =
        carriedFeet[side];
      if (carried !== undefined && t < departs) {
        const observed: IAutoMovieHumanLimbGoal | null =
          readSupportObservation(context, carried.at(t));
        if (observed !== null) lay(observed);
        continue;
      }
      const plant: IPrepareMountOffFloorPlaced | undefined =
        t >= arrives ? plants?.[side](t) : undefined;
      if (plant !== undefined) {
        if (plant.goal !== undefined) lay(plant.goal);
        Object.assign(joints, plant.joints);
        continue;
      }
      const down: IAutoMovieHumanLimbGoal = (
        side === "left" ? standing!.leftLeg : standing!.rightLeg
      )!;
      // Once loaded, the foot takes the flat goal: the heel tip's zero
      // weight would return the same goal without changing any placement.
      if (t > arrives) {
        lay(down);
        continue;
      }
      const hip: IAutoMovieVector3 = hips![side];
      // A foot that bears nothing turns its toes down about its ball
      // within the unloaded ankle's range (`HumanMountPush.tip`). A held
      // foot eases into its flight pose while the seat bears the body. A
      // landed foot lowers its heel as it takes the body.
      if (t === arrives) lay(tipOf[side](hip, down, 1));
      else if (t < departs)
        lay(
          tipOf[side](
            hip,
            heldGoals[side],
            entry.feet[side].planted ? share(t / departs) : 1,
          ),
        );
      else {
        const u: number = share((t - departs) / flightLength[side]);
        const flightGoal: IAutoMovieHumanLimbGoal = legOf[side](
          flyFeet[side](u, down.bend),
          false,
        );
        const tipped: IAutoMovieHumanLimbGoal = tipOf[side](hip, flightGoal, 1);
        if (carried === undefined) {
          lay(tipped);
          continue;
        }
        const ankle: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
          flightGoal.point,
          AutoMovieEngineVector3.subtract(tipped.point, flightGoal.point),
          u,
        );
        const rotation: IAutoMovieQuaternion =
          AutoMovieEngineQuaternion.prepareSlerp(
            carried.end.rotation,
            tipped.rotation!,
          )(u);
        const moving: IAutoMovieRigidTransform | undefined = footMotion[
          side
        ]?.(t - departs);
        const point: IAutoMovieVector3 =
          moving === undefined
            ? ankle
            : AutoMovieEngineVector3.add(ankle, moving.position);
        lay({
          ...tipped,
          point,
          rotation:
            moving === undefined
              ? rotation
              : AutoMovieEngineQuaternion.multiply(moving.rotation, rotation),
          bend:
            moving === undefined
              ? tipped.bend
              : AutoMovieEngineVector3.add(
                  point,
                  AutoMovieEngineQuaternion.rotateVector(
                    moving.rotation,
                    AutoMovieEngineVector3.subtract(tipped.bend, ankle),
                  ),
                ),
        });
      }
    }
    return { ...frame, limbs, joints };
  }

  // Prepare the leg goals and their joint-space fallback before a palm
  // observes either thigh.
  const breaks: readonly number[] = [seatOff, ...flight.left, ...flight.right];
  const plants: Readonly<
    Record<AutoMovieHumanSide, PrepareMountOffFloorRead>
  > = {
    left: prepareMountOffFloor(body, "left", flight.left[1], duration, lower),
    right: prepareMountOffFloor(
      body,
      "right",
      flight.right[1],
      duration,
      lower,
    ),
  };
  // The goals without the legs that are dropped: none, the left, the right,
  // both.
  const omitting: readonly ReturnType<typeof prepareOmitHumanLimbs>[] = [
    prepareOmitHumanLimbs([]),
    prepareOmitHumanLimbs(["leftLeg"]),
    prepareOmitHumanLimbs(["rightLeg"]),
    prepareOmitHumanLimbs(["leftLeg", "rightLeg"]),
  ];
  function flying(t: number): IAutoMovieMotionHumanPosture {
    const at: IAutoMovieMotionHumanPosture = lower(t, plants);
    let which: number = 0;
    for (const side of ["left", "right"] as const) {
      const [off, on]: readonly [number, number] = flight[side];
      if (t >= on || (carriedFeet[side] !== undefined && t < off))
        which += side === "left" ? 1 : 2;
    }
    return { ...at, limbs: omitting[which]!(at.limbs) };
  }
  const preparedLegs: ReturnType<typeof trajectoryHumanLegs> = trajectoryHumanLegs({
    body,
    posture: flying,
    span: { start: 0, end: lastLanding },
    instants: breaks.filter((t: number): boolean => t > 0 && t < lastLanding),
    entry: context.entry.pose,
  });
  warnings.push(...(preparedLegs.warnings ?? []));
  if (!preparedLegs.success) return { ...preparedLegs, warnings };
  const legs: TrajectoryHumanLegsSeeded = preparedLegs.value;
  const swung: IAutoMovieMotionHumanActionPlan = humanSwungLegPlan(
    body,
    {
      end: duration,
      events: [
        { name: "seatOff", time: seatOff },
        { name: "standing", time: standing },
      ],
      contacts,
      base: { kind: "standing" },
      posture: (t: number): IAutoMovieMotionHumanPosture => {
        const clamped: number = Math.min(duration, Math.max(0, t));
        const at: IAutoMovieMotionHumanPosture = lower(clamped, plants);
        if (clamped >= lastLanding) return at;
        const traced: IAutoMovieMotionHumanPosture = legs(at, clamped);
        for (const side of ["left", "right"] as const) {
          const [off, on]: readonly [number, number] = flight[side];
          if (
            clamped >= on ||
            (carriedFeet[side] !== undefined && clamped <= off)
          ) {
            const limb: "leftLeg" | "rightLeg" = side === "left" ? "leftLeg" : "rightLeg";
            if (at.limbs[limb] !== undefined) traced.limbs[limb] = at.limbs[limb];
            else if (clamped < off) delete traced.limbs[limb];
          }
        }
        return traced;
      },
    },
    (side: AutoMovieHumanSide): IHumanSwungLegSwing | null =>
      flight[side][1] > flight[side][0] ? flight[side] : null,
  );

  // The hands hang outside the displayed swing until the feet land. Find
  // their carriage once, over the flight and its support changes, and ease
  // it in before the first foot leaves and out as the body stands.
  const firstRelease: number = flight[leader][0];
  const settle: number =
    lastLanding < duration ? Math.max(standing, lastLanding) : standing;
  const phases: readonly number[] = [
    ...[
      ...AutoMovieEngineMotionSampling.prepareWindowSampleTimes(
        firstRelease,
        lastLanding,
        HUMAN_ARM_SWING_PHASES / (lastLanding - firstRelease),
      ),
      ...breaks,
      handRelease,
    ].filter(
      (value: number, at: number, list: readonly number[]): boolean =>
        list.indexOf(value) === at,
    ),
  ];
  const carriage: ReturnType<ReturnType<typeof prepareHumanArmCarriage>> =
    prepareHumanArmCarriage(body, ["left", "right"])(phases, swung.posture);
  warnings.push(...(carriage.warnings ?? []));
  if (!carriage.success) return { ...carriage, warnings };
  const carried: Record<AutoMovieHumanSide, number> = carriage.value;
  const palms: ReturnType<typeof prepareSeatedPalms> = prepareSeatedPalms(
    body,
    entry.posture,
  );
  const arms: ReturnType<typeof seatedHandsPrepareArms> =
    seatedHandsPrepareArms(body, palms);
  const hangingGoals: ReturnType<typeof prepareHumanHangingGoals> =
    prepareHumanHangingGoals(body);
  function hung(
    t: number,
    posture: IAutoMovieMotionHumanPosture,
  ): IAutoMovieMotionHumanPosture {
    const weight: number =
      share(t / firstRelease) *
      (1 - share((t - settle) / (duration - settle)));
    return weight === 0
      ? posture
      : prepareCarryHumanArmSwing({
          left: weight * carried.left,
          right: weight * carried.right,
        })(posture);
  }
  // The hands' goals over the release: eased from the palms on the thighs
  // to the hanging hands, met at its end (`humanHangingGoals`), hanging
  // after.
  function prepareReleased(read: IAutoMovieMotionHumanActionPlan.Read): IAutoMovieMotionHumanActionPlan.Read {
    return (
      t: number,
      projection?: IAutoMovieMotionHumanPosture.Projection,
      evaluation?: Parameters<IAutoMovieMotionHumanActionPlan.Read>[2],
    ): IAutoMovieMotionHumanPosture => {
      const clamped: number = Math.min(duration, Math.max(0, t));
      const hanging: IAutoMovieMotionHumanPosture = hung(
        clamped,
        read(clamped, projection, evaluation),
      );
      if (clamped > handRelease) return hanging;
      if (clamped === handRelease) return hangingGoals(hanging);
      return arms(hanging, 1 - share(clamped / handRelease));
    };
  }
  const released: IAutoMovieMotionHumanActionPlan = {
    ...swung,
    posture: prepareReleased(swung.posture),
    preparePosture: (channels: Parameters<NonNullable<IAutoMovieMotionHumanActionPlan["preparePosture"]>>[0]): IAutoMovieMotionHumanActionPlan.Read =>
      prepareReleased(swung.preparePosture?.(channels) ?? swung.posture),
  };
  // Both hands leave the arms the entry shows (the grips a ride ends on)
  // for the hanging carriage as one planned trajectory over the release
  // (`trajectoryArmGoal`), clear of the body, with branch and swivel continuity.
  // Fitted instant by instant on those goals, the world slerp of the hand's
  // turn from the thigh to hanging passed beyond the wrist and the forearm
  // at every swivel midway (a-bicycle-ride on m1, 0.5 s into a 0.94 s
  // release), and the fit at the action's start put the palms on the
  // thighs wherever the entry held them.
  const release: IAutoMovieMotionHumanArmPlanned.ISpan = {
    start: 0,
    ready: 0,
    relax: 0,
    end: handRelease,
  };
  const traced: IAutoMovieMotionHumanActionPlan = trajectoryArmGoal({
    context,
    plan: released,
    side: "left",
    span: release,
    beside: humanArmPlannedTogether(),
    with: [{ side: "right", span: release }],
  });

  // An iron its rider's leg had swung out (`prepareMountHang`) hangs back
  // against the barrel as its foot leaves it, over that foot's flight.
  const travels: Readonly<Record<string, number>> =
    reader?.state?.(context.offset) ?? {};
  const returns: IAutoMovieMotionPropDrive[] = [];
  for (const side of ["left", "right"] as const) {
    // The tread the foot bears on at entry.
    const footing:
      | IAutoMovieMotionHumanEntryState.ISupport["support"]
      | undefined = entry.supports.find(
      (bearing: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        bearing.part === `${side}Foot`,
    )?.support;
    const tread: string | undefined =
      footing?.kind === "prop" ? footing.point : undefined;
    const swing: IAutoMovieAffordance | undefined =
      reader === undefined || tread === undefined
        ? undefined
        : prepareMountHangSwing(reader.prop.affordances ?? [], tread);
    const hung: number = swing === undefined ? 0 : (travels[swing.id] ?? 0);
    if (swing === undefined || hung === 0) continue;
    returns.push(
      preparePrepareMountHangDrive(
        reader!.prop.subject,
        swing.id,
        flight[side],
        duration,
        [hung, 0],
      ),
    );
  }
  const value: IAutoMovieMotionHumanActionPlan = returns.length === 0
    ? traced
    : { ...traced, drives: [...(traced.drives ?? []), ...returns] };
  return { success: true, value, warnings };
}
