import {
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionPropDrive,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { Pose as SitCarriedPose } from "../../action-preparation/sit-carried/Pose";
import { prepare as sitCarriedPrepare } from "../../action-preparation/sit-carried/prepare";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { humanPostureHeadingAngles } from "../../body-kinematics/humanPostureHeadingAngles";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { STAND_TOE_OUT } from "../../foot-support/STAND_TOE_OUT";
import { prepareStandFeet } from "../../foot-support/prepareStandFeet";
import { prepareStandingLegs } from "../../foot-support/prepareStandingLegs";
import { createHumanRangeRefusal } from "../../human-refusal-diagnostics/createHumanRangeRefusal";
import { readSupportObservation } from "../../carrier-support/readSupportObservation";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { trajectoryHumanLegs } from "../../limb-swivel/trajectoryHumanLegs";
import { readMotionManner } from "../../phase-clock/readMotionManner";
import { FORWARD } from "../../reference-frames/FORWARD";
import { prepareHumanFrameLocal } from "../../reference-frames/prepareHumanFrameLocal";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { ratio as seatedRatio } from "../../seated-placement/seated-2/ratio";
import { point as seatedPoint } from "../../seated-placement/seated/point";
import { prepareSocket as seatedPrepareSocket } from "../../seated-placement/seated/prepareSocket";
import { prepareHumanTrunkPosePelvisPitch } from "../../trunk-posture/prepareHumanTrunkPosePelvisPitch";
import { prepareHipJoints } from "../equestrian/prepareHipJoints";
import { HUMAN_MOUNT_HOP } from "./HUMAN_MOUNT_HOP";
import { HUMAN_MOUNT_ON } from "./HUMAN_MOUNT_ON";
import { HUMAN_MOUNT_OVER } from "./HUMAN_MOUNT_OVER";
import { HUMAN_MOUNT_SETTLE } from "./HUMAN_MOUNT_SETTLE";
import { HUMAN_MOUNT_SWING_REACH } from "./HUMAN_MOUNT_SWING_REACH";
import { HUMAN_MOUNT_TOE_ROLL } from "./HUMAN_MOUNT_TOE_ROLL";
import type { IPlanContext } from "./HumanMountOnPlan-operations/IPlanContext";
import type { PlanPart } from "./HumanMountOnPlan-operations/PlanPart";
import { admitContactTime } from "./HumanMountOnPlan-operations/admitContactTime";
import { HumanMountOnTrajectories } from "./HumanMountOnTrajectories";
import { HumanMountPlace } from "./HumanMountPlace";
import type { IHumanMountFlightFlown } from "./IHumanMountFlightFlown";
import type { IHumanMountFoot } from "./IHumanMountFoot";
import type { IHumanMountOnFrameFinal } from "./IHumanMountOnFrameFinal";
import type { IHumanMountOnFrameFrame } from "./IHumanMountOnFrameFrame";
import type { IHumanMountPlacePlace } from "./IHumanMountPlacePlace";
import type { IHumanMountPushRoll } from "./IHumanMountPushRoll";
import type { IHumanSwungLegKeys } from "./IHumanSwungLegKeys";
import type { IHumanSwungLegSwing } from "./IHumanSwungLegSwing";
import type { IPrepareCoupledMountKey } from "./IPrepareCoupledMountKey";
import type { IPrepareMountHangHung } from "./IPrepareMountHangHung";
import type { IPrepareMountHangResult } from "./IPrepareMountHangResult";
import type { IPrepareMountMaterialSeatContext } from "./IPrepareMountMaterialSeatContext";
import type { TrajectoryHumanLegsSeeded } from "./TrajectoryHumanLegsSeeded";
import { humanMountGrounded } from "./humanMountGrounded";
import { humanMountHeld } from "./humanMountHeld";
import { humanMountOnFrameCrossing } from "./humanMountOnFrameCrossing";
import { humanSwungLegAnchored } from "./humanSwungLegAnchored";
import { prepareHumanMountFlight } from "./prepareHumanMountFlight";
import { prepareHumanMountLeg } from "./prepareHumanMountLeg";
import { prepareHumanMountOnFrame } from "./prepareHumanMountOnFrame";
import { prepareHumanMountPushRoll } from "./prepareHumanMountPushRoll";
import { prepareHumanMountPushSquared } from "./prepareHumanMountPushSquared";
import { prepareHumanMountPushTip } from "./prepareHumanMountPushTip";
import { prepareHumanMountPushTwist } from "./prepareHumanMountPushTwist";
import { prepareHumanMountTrack } from "./prepareHumanMountTrack";
import { prepareHumanSwungLegAt } from "./prepareHumanSwungLegAt";
import { prepareMountHang } from "./prepareMountHang";
import { prepareMountMaterialSeat } from "./prepareMountMaterialSeat";
import { prepareMountMaterialSeatContext } from "./prepareMountMaterialSeatContext";
import { prepareMountTransfer } from "./prepareMountTransfer";
import { preparePrepareMountHangDrive } from "./preparePrepareMountHangDrive";
import { preparePrepareMountTransferRestrict } from "./preparePrepareMountTransferRestrict";
import { prepareSeatedPalms } from "./prepareSeatedPalms";

/**
 * Plan getting onto a seat.
 * Parameter context: The sit's context.
 * Parameter seat: The seat.
 * Parameter final: The seated back: its pitch and trunk angles, degrees.
 * Parameter turn: The turn from the entry heading to the seat's, degrees.
 * Parameter under: The floor the body leaves, world metres.
 * Parameter clock: The seat's optional authored settling and hold.
 * Returns: The plan and its evaluated `commit`, `seatContact` and `seated`.
 * When the pelvis stands more than a leg's length from
 * its place on the seat, with that length.
 */
export function HumanMountOnPlan(
  context: IAutoMovieMotionHumanActionContext<IPlanContext>,
  seat: IAutoMovieMotionHumanSeated.ISeat,
  final: IHumanMountOnFrameFinal,
  turn: number,
  under: number,
  clock?: IAutoMovieMotionHumanBase.ISeatClock,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const astride: boolean = seat.astride === true;
  const yaw0: number = context.entry.posture.yaw;
  const yaw1: number = yaw0 + turn;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const pelvisPitch: ReturnType<typeof prepareHumanTrunkPosePelvisPitch> =
    prepareHumanTrunkPosePelvisPitch();
  const hipJointsOf: ReturnType<typeof prepareHipJoints> =
    prepareHipJoints(body);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const start: IAutoMovieVector3 = seatedPrepareSocket(body)(
    context.entry.posture,
  );
  function finalFrame(): IHumanMountOnFrameFrame {
    return {
      root: context.entry.posture.root,
      yaw: yaw1,
      pitch: pelvisPitch(final.pitch) + (seat.pitch ?? 0),
      roll: seat.roll ?? 0,
      joints:
        final.joints.hips === undefined ? {} : { hips: final.joints.hips },
    };
  }
  const bound: ReturnType<typeof prepareMountMaterialSeatContext> = prepareMountMaterialSeatContext(context, seat, finalFrame);
  if (!bound.success) return bound;
  const material: IPrepareMountMaterialSeatContext | undefined = bound.value;
  const seatGoal: ReturnType<typeof prepareMountMaterialSeat> = material === undefined
    ? withContactWarnings(prepareMountMaterialSeat(context, seat, finalFrame), bound)
    : { ...bound, value: material.goal };
  if (!seatGoal.success) return seatGoal;
  const goal: IAutoMovieVector3 = seatGoal.value ?? seatedPoint(body, seat);

  // The body gets on from within a leg's length of its place on the seat.
  const away: number = Math.hypot(goal.x - start.x, goal.z - start.z);
  const reach: number = m.thigh + m.shank;
  if (away > reach)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "seat",
      value: away,
      feasible: { kind: "range", minimum: 0, maximum: reach, unit: "m" },
      reason: `the pelvis stands ${away.toFixed(3)} m from its place on the seat, and a body gets onto a high seat from within a leg's length, ${reach.toFixed(3)} m`,
      fix: "walk up to the seat first",
    }, context.offset, start), seatGoal);

  const hold: number =
    clock === undefined ? (context.params.hold ?? 1) : clock.end - clock.seated;
  if (!(hold >= 0))
    return withContactWarnings(createHumanRangeRefusal(
      "hold", hold, { kind: "range", minimum: 0, maximum: null, unit: "s" },
      (props: Parameters<typeof refuseHumanMotion>[0]): ReturnType<typeof refuseHumanMotion> => refuseHumanMotion(props, context.offset),
    ), seatGoal);

  // A body already on the seat, as when getting off was broken off, only settles: no climb and no hop. It is on it when nearer its place than a hop rises, so a climb would overshoot its own seat.
  const settled: boolean =
    AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(goal, start),
    ) <
    HUMAN_MOUNT_HOP * m.thigh;
  const manner: ReturnType<typeof readMotionManner> | undefined =
    clock === undefined ? readMotionManner(context, context.params.manner) : undefined;
  if (manner?.success === false) return withContactWarnings(manner, seatGoal);
  const climb: number =
    manner !== undefined
      ? (settled
          ? HUMAN_MOUNT_SETTLE
          : Math.min(
              4,
              2 * (1 + 0.6 * Math.max(0, seatedRatio(body, seat, under) - 1)),
            )) * manner.value.tempo
      : clock!.seated;
  const duration: number = clock?.end ?? climb + hold;
  const legged: ReturnType<ReturnType<typeof prepareStandingLegs>> =
    prepareStandingLegs(body)(yaw0);
  const contact: number = 0.8 * climb;
  const hop: number = settled ? 0 : HUMAN_MOUNT_HOP * m.thigh;
  const crossing: readonly [number, number] = humanMountOnFrameCrossing(
    climb,
    astride,
  );
  function trajectory(
    target: IAutoMovieVector3,
  ): (t: number) => IHumanMountOnFrameFrame {
    return prepareHumanMountOnFrame({
      body,
      seat,
      start,
      goal: target,
      climb,
      hop,
      yaw: yaw0,
      turn,
      final,
    });
  }
  const nominal: ReturnType<typeof trajectory> = trajectory(goal);
  const end: IHumanMountOnFrameFrame = nominal(climb);
  // The rider's legs hang the irons that hang on leathers before the seat is
  // fitted in them (`prepareMountHang`).
  const seating: IPrepareMountHangResult | undefined =
    material === undefined
      ? undefined
      : prepareMountHang(
          body,
          material,
          { ...end, limbs: {} },
          (state: Readonly<Record<string, number>>) =>
            prepareMountMaterialSeatContext(context, seat, finalFrame, state),
        );
  // A seat without a material bearing sits on the nominal frame; only a
  // material seat that cannot hold the rider is refused.
  if (seating?.success === false)
    return {
      ...seating,
      warnings: [...(seatGoal.warnings ?? []), ...(manner?.warnings ?? []), ...(seating.warnings ?? [])],
      errors: seating.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => ({
        ...error,
        location: { filmTime: context.offset, ...error.location },
      })),
    };
  const hung: IPrepareMountHangHung | undefined = seating?.value;
  const seatedKey: IPrepareCoupledMountKey | undefined = hung?.key;
  const placedFrame: ReturnType<typeof trajectory> =
    seatedKey === undefined
      ? nominal
      : trajectory(
          AutoMovieEngineVector3.add(
            goal,
            AutoMovieEngineVector3.subtract(seatedKey.posture.root, end.root),
          ),
        );
  const pitchChange: number = (seatedKey?.posture.pitch ?? end.pitch) - end.pitch;
  function authoredFrame(t: number): IHumanMountOnFrameFrame {
    const at: IHumanMountOnFrameFrame = placedFrame(t);
    return pitchChange === 0
      ? at
      : {
          ...at,
          pitch:
            at.pitch +
            pitchChange * share(t / climb),
        };
  }
  function hipsOf(
    frame: IHumanMountOnFrameFrame,
  ): Record<AutoMovieHumanSide, IAutoMovieVector3> {
    return hipJointsOf(
      frame.root,
      humanPostureHeading(frame),
      frame.joints.hips,
    );
  }

  // Where each foot ends: on its rest when the seated leg reaches it, on the floor when the hanging leg would pass it, hanging otherwise.
  const floor: Record<AutoMovieHumanSide, IAutoMovieVector3> = prepareStandFeet(
    body,
  )(context.entry, yaw0).flat;
  // The seated frame, which the transfer's frame leaves as the authored one.
  const seatedFrame: IHumanMountOnFrameFrame = authoredFrame(climb);
  const seatedHips: Record<AutoMovieHumanSide, IAutoMovieVector3> =
    hipsOf(seatedFrame);
  // The seated pelvis's pitch, which the hip's flexion to a rest is read off.
  const seatedPitch: number = seatedFrame.pitch;
  function place(side: AutoMovieHumanSide): IAutoMovieResult<IHumanMountPlacePlace, IAutoMovieMotionError, null> {
    const held: IAutoMovieHumanLimbGoal | undefined = seatedKey?.feet[side];
    if (held !== undefined) {
      const rotation: NonNullable<IAutoMovieHumanLimbGoal["rotation"]> = held.rotation!;
      const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(rotation, FORWARD);
      const value: IHumanMountPlacePlace = {
        foot: {
          ankle: held.point,
          bend: held.bend,
          yaw:
            Math.atan2(forward.x, forward.z) /
            AutoMovieEngineQuaternion.DEG2RAD,
        },
        rests: true,
        tread: true,
        height:
          held.point.y +
          AutoMovieEngineQuaternion.rotateVector(rotation, held.contact!).y,
      };
      return { success: true, value };
    }
    return HumanMountPlace(
      body,
      side,
      seatedHips[side],
      yaw1,
      seatedPitch,
      astride,
      seat.footrests?.[side],
      under,
      context.offset + climb,
    );
  }
  const leftPlace: ReturnType<typeof place> = place("left");
  const rightPlace: ReturnType<typeof place> = place("right");
  const warnings: IAutoMovieMotionError[] = [
    ...(seatGoal.warnings ?? []), ...(manner?.warnings ?? []), ...(seating?.warnings ?? []),
    ...(leftPlace.warnings ?? []), ...(rightPlace.warnings ?? []),
  ];
  if (!leftPlace.success || !rightPlace.success)
    return {
      success: false,
      value: null,
      warnings,
      errors: [
        ...(leftPlace.success ? [] : leftPlace.errors),
        ...(rightPlace.success ? [] : rightPlace.errors),
      ],
    };
  const places: Record<AutoMovieHumanSide, IHumanMountPlacePlace> = {
    left: leftPlace.value,
    right: rightPlace.value,
  };

  // The leading foot, and when each foot leaves the floor and arrives.
  const lead: AutoMovieHumanSide =
    astride &&
    prepareHumanFrameLocal({ origin: goal, yaw: seat.yaw })(start).x < 0
      ? "right"
      : "left";
  const push: AutoMovieHumanSide = lead === "left" ? "right" : "left";

  // A seat that is mounted from one side only refuses the other.
  if (
    astride &&
    seat.mount !== undefined &&
    seat.mount !== "either" &&
    seat.mount !== lead
  )
    return withContactWarnings(refuseHumanMotion({
      kind: "base",
      axis: "seat",
      value: lead,
      feasible: { kind: "alternatives", values: [seat.mount] },
      reason: `the performer stands on the seat's ${lead}, and this seat is mounted from its ${seat.mount}`,
      fix: `stand on the seat's ${seat.mount} side before sitting on it`,
    }, context.offset, start), { warnings });
  function first(
    from: number,
    to: number,
    found: (t: number) => boolean,
  ): number {
    for (let t: number = from; t < to; t += 1 / 60) if (found(t)) return t;
    return to;
  }

  // A foot the entry already holds off the floor, on a rest, hanging or in flight, goes on from where it is, and one already on its rest stays there.
  const entry: IAutoMovieMotionHumanActionContext["entry"] = context.entry;
  const onFloor: Record<AutoMovieHumanSide, boolean> = {
    left: humanMountGrounded(body, entry.feet.left),
    right: humanMountGrounded(body, entry.feet.right),
  };
  const starts: Record<AutoMovieHumanSide, IHumanMountFoot> = {
    left: humanMountHeld(entry, "left"),
    right: humanMountHeld(entry, "right"),
  };
  function stay(side: AutoMovieHumanSide): boolean {
    return (
      !onFloor[side] &&
      entry.feet[side].planted &&
      places[side].rests &&
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          starts[side].ankle,
          places[side].foot.ankle,
        ),
      ) < HUMAN_MOUNT_ON
    );
  }
  const stays: Record<AutoMovieHumanSide, boolean> = {
    left: stay("left"),
    right: stay("right"),
  };
  const longest: number = m.thigh + m.shank;
  const leadLeaves: number = onFloor[lead] ? 0.1 * climb : 0;
  const leadReady: number = 0.45 * climb;
  const nearCapture: number = crossing[0];
  const nearGoal: IAutoMovieHumanLimbGoal | undefined = seatedKey?.feet[lead];
  const transfer: boolean =
    !settled &&
    astride &&
    onFloor[push] &&
    !stays[lead] &&
    nearGoal !== undefined;
  // The far foot stays on its actual MTP as the rider first loads the near
  // tread. Both hips must share a feasible reach at that pose.
  const pushGround: IAutoMovieHumanLimbGoal | undefined = transfer
    ? push === "left"
      ? legged(authoredFrame(0).root, floor).leftLeg
      : legged(authoredFrame(0).root, floor).rightLeg
    : undefined;
  // The frame with the pelvis carried over the far foot as the near tread takes the rider.
  function prepareTransferred(
    pushGround: IAutoMovieHumanLimbGoal,
    nearGoal: IAutoMovieHumanLimbGoal,
  ): IAutoMovieResult<(t: number) => IHumanMountOnFrameFrame, IAutoMovieMotionError, null> {
    const transferFrame: IHumanMountOnFrameFrame = authoredFrame(nearCapture);
    const hips: ReturnType<typeof hipJointsOf> = hipJointsOf(
      transferFrame.root,
      humanPostureHeading(transferFrame),
      transferFrame.joints.hips,
    );
    const root: IAutoMovieVector3 | undefined = prepareMountTransfer(HUMAN_MOUNT_SWING_REACH * longest)(
      transferFrame.root,
      AutoMovieEngineVector3.add(
        transferFrame.root,
        AutoMovieEngineVector3.subtract(nearGoal.point, hips[lead]),
      ),
      AutoMovieEngineVector3.add(
        transferFrame.root,
        AutoMovieEngineVector3.subtract(pushGround.point, hips[push]),
      ),
    );
    if (root === undefined)
      return refuseHumanMotion({
        kind: "reach",
        axis: "footrests",
        value: seat.point ?? "seat",
        reason: "the ground toe and near tread have no common reach",
        fix: "start closer to the tread or use a mounting step",
      }, context.offset + nearCapture, nearGoal.point);
    const captured: IHumanMountOnFrameFrame = { ...transferFrame, root };
    const initial: IHumanMountOnFrameFrame = authoredFrame(leadLeaves);
    function hipAt(
      frame: IHumanMountOnFrameFrame,
      side: AutoMovieHumanSide,
    ): IAutoMovieVector3 {
      return hipJointsOf(
        frame.root,
        humanPostureHeading(frame),
        frame.joints.hips,
      )[side];
    }
    const pushing: (ratio: number) => IAutoMovieVector3 =
      AutoMovieEngineVector3.prepareLerp(
        hipAt(initial, push),
        hipAt(captured, push),
      );
    const restrict: ReturnType<typeof preparePrepareMountTransferRestrict> =
      preparePrepareMountTransferRestrict(nearGoal.point, longest);
    const pushLength: number = nearCapture - leadLeaves;
    const settleLength: number = contact - leadReady;
    function read(t: number): IHumanMountOnFrameFrame {
      const nominal: IHumanMountOnFrameFrame = authoredFrame(t);
      if (t < leadLeaves || t >= climb) return nominal;
      if (t < nearCapture) {
        const hip: IAutoMovieVector3 = pushing(share((t - leadLeaves) / pushLength));
        return {
          ...nominal,
          root: AutoMovieEngineVector3.add(
            nominal.root,
            AutoMovieEngineVector3.subtract(hip, hipAt(nominal, push)),
          ),
        };
      }
      if (t < leadReady) return captured;
      const u: number = share((t - leadReady) / settleLength);
      const frame: IHumanMountOnFrameFrame = {
        ...nominal,
        root: AutoMovieEngineVector3.prepareLerp(
          captured.root,
          nominal.root,
        )(u),
        yaw:
          captured.yaw +
          AutoMovieEngineMath.wrapDegrees(nominal.yaw - captured.yaw) * u,
        pitch: captured.pitch + (nominal.pitch - captured.pitch) * u,
        roll: captured.roll + (nominal.roll - captured.roll) * u,
      };
      const hip: IAutoMovieVector3 = hipAt(frame, lead);
      const reachable: ReturnType<typeof restrict> = restrict(hip);
      return {
        ...frame,
        root: AutoMovieEngineVector3.add(
          frame.root,
          AutoMovieEngineVector3.subtract(reachable, hip),
        ),
      };
    }
    return { success: true, value: read };
  }
  const transferred: ReturnType<typeof prepareTransferred> | undefined = pushGround !== undefined && nearGoal !== undefined
    ? prepareTransferred(pushGround, nearGoal)
    : undefined;
  warnings.push(...(transferred?.warnings ?? []));
  if (transferred?.success === false) return { ...transferred, warnings };
  const frameAt: (t: number) => IHumanMountOnFrameFrame = transferred?.value ?? authoredFrame;
  const roll: ReturnType<typeof prepareHumanMountPushRoll> =
    prepareHumanMountPushRoll(body, push);
  // The pushing leg extends as it pushes: as the pelvis rises its knee straightens and its heel rolls up over the ball, by as much as the shank, in the knee's own plane, would bend the flat foot's ankle past what an unloaded ankle holds. The foot leaves when the extended leg's toes leave: when even the rolled foot's ankle is past the leg's reach, or the toes are extended as far as they go.
  function rolledAt(
    frame: IHumanMountOnFrameFrame,
    stance: IAutoMovieMotionHumanPosture["limbs"],
  ): IHumanMountPushRoll {
    const hip: IAutoMovieVector3 = hipsOf(frame)[push];
    return pushGround === undefined
      ? roll(
          (push === "left" ? stance.leftLeg : stance.rightLeg)!,
          hip,
          yaw0 + (push === "left" ? STAND_TOE_OUT : -STAND_TOE_OUT),
        )
      : {
          goal: pushGround,
          roll: 0,
          reach: AutoMovieEngineVector3.distance(pushGround.point, hip),
        };
  }
  function rolledKey(t: number): IHumanMountPushRoll {
    const frame: IHumanMountOnFrameFrame = frameAt(t);
    return rolledAt(
      frame,
      pushGround === undefined ? legged(frame.root, floor) : {},
    );
  }
  const off: number = onFloor[push]
    ? transfer
      ? leadReady
      : first(0, astride ? 0.35 * climb : contact, (t: number): boolean => {
          const rolled: IHumanMountPushRoll = rolledKey(t);
          return rolled.reach > longest || rolled.roll > HUMAN_MOUNT_TOE_ROLL;
        })
    : 0;
  // As the foot leaves the floor, read once.
  const leaving: IHumanMountPushRoll | undefined = onFloor[push]
    ? rolledKey(off)
    : undefined;
  function left(): IHumanMountPushRoll {
    return leaving!;
  }
  const leadFlight: readonly [number, number] = [
    leadLeaves,
    transfer ? nearCapture : leadReady,
  ];
  // The far leg crosses a saddle's croup as the pelvis crosses onto it: a foot that crossed ahead of the pelvis would have to rise above its hip.
  const pushFlight: readonly [number, number] = [
    off,
    astride ? crossing[1] : Math.min(climb, off + 0.3 * climb),
  ];
  const flight: Record<AutoMovieHumanSide, readonly [number, number]> =
    lead === "left"
      ? { left: leadFlight, right: pushFlight }
      : { left: pushFlight, right: leadFlight };

  // Astride, the leading foot bears on its rest from its arrival: the body rises standing in the near stirrup while the far leg swings over (Geutjens, Clayton and Kaiser 2008). Any other foot bears once the seat has taken the body and the foot has arrived: before that the pelvis is still on its way, and nothing else holds that rest under it.
  function bears(side: AutoMovieHumanSide): number {
    return stays[side]
      ? 0
      : astride && side === lead
        ? flight[side][1]
        : Math.max(contact, flight[side][1]);
  }
  const bearing: Record<AutoMovieHumanSide, number> = {
    left: bears("left"),
    right: bears("right"),
  };
  const over: IAutoMovieVector3 = prepareHumanFramePoint({
    origin: goal,
    yaw: seat.yaw,
  })({
    x: 0,
    y: HUMAN_MOUNT_OVER.above * m.thigh,
    z: -HUMAN_MOUNT_OVER.behind * m.thigh,
  });

  // The seat bears from the contact, or from the start under a body already on it. The sitting is committed when the first foot leaves the floor: until then it can be abandoned for standing.
  const touch: number = settled ? 0 : contact;
  const commit: number = Math.min(
    onFloor.left ? flight.left[0] : 0,
    onFloor.right ? flight.right[0] : 0,
  );
  if (clock !== undefined) {
    const admittedCommit: ReturnType<typeof admitContactTime> =
      admitContactTime("commit", clock.commit, commit, context.offset + commit);
    const admittedTouch: ReturnType<typeof admitContactTime> =
      admitContactTime("seatContact", clock.contact, touch, context.offset + touch);
    warnings.push(...(admittedCommit.warnings ?? []), ...(admittedTouch.warnings ?? []));
    if (!admittedCommit.success || !admittedTouch.success)
      return {
        success: false,
        value: null,
        warnings,
        errors: [
          ...(admittedCommit.success ? [] : admittedCommit.errors),
          ...(admittedTouch.success ? [] : admittedTouch.errors),
        ],
      };
  }
  // The seat and its rests bear on the seat's carrier when it has one, and so move with it; the floor the feet leave stays the floor.
  function carried(
    point?: string,
  ): IAutoMovieMotionHumanContactWindow.ISupport | undefined {
    return seat.carrier === undefined
      ? undefined
      : {
          kind: "prop",
          subject: seat.carrier,
          ...(point === undefined ? {} : { point }),
        };
  }
  const contacts: IAutoMovieMotionHumanContactWindow[] = [
    {
      part: "seat",
      kind: "seat",
      start: touch / duration,
      end: 1,
      support: carried(material?.seat.affordance.id ?? seat.point) ?? {
        kind: "ground",
      },
    },
  ];
  for (const side of ["left", "right"] as const) {
    const part: PlanPart = `${side}Foot`;
    if (onFloor[side] && flight[side][0] > 0) {
      const plant: IAutoMovieMotionHumanContactWindow = {
        part,
        kind: "plant",
        start: 0,
        end: flight[side][0] / duration,
        support: { kind: "ground", height: under },
      };
      if (side === push && pushGround !== undefined) plant.socket = "ball";
      contacts.push(plant);
    }
    if (places[side].rests)
      contacts.push({
        part,
        kind: "plant",
        start: bearing[side] / duration,
        end: 1,
        // A foot rest bears at its own height, a stirrup's above the floor, under the ball the foot is placed on it by, on the carrier it hangs from when there is one.
        support: (places[side].tread
          ? carried(
              material?.treads[side].affordance.id ??
                seat.footrestPoints?.[side],
            )
          : undefined) ?? { kind: "ground", height: places[side].height },
        socket: seatedKey?.feet[side].contact ?? "ball",
      });
  }
  // A swinging leg's goal at an instant, before its toes turn down.
  const flown: ReturnType<typeof prepareHumanMountFlight> = prepareHumanMountFlight({
    body,
    flight,
    frameAt,
    hips: hipsOf,
    floor,
    onFloor,
    starts,
    places,
    bearing,
    push,
    left,
    yaw: yaw0,
    astride,
    over,
  });
  // Each swinging foot's turn out of the knee's plane as it leaves and as it arrives, read once.
  const twist: ReturnType<typeof prepareHumanMountPushTwist> =
    prepareHumanMountPushTwist(body);
  const squared: ReturnType<typeof prepareHumanMountPushSquared> =
    prepareHumanMountPushSquared(body);
  const track: ReturnType<typeof prepareHumanMountTrack> =
    prepareHumanMountTrack(body);
  function turnOf(at: IHumanMountFlightFlown): number {
    return twist(at.hip, at.goal)?.degrees ?? 0;
  }
  function landsAt(side: AutoMovieHumanSide): number {
    return places[side].rests
      ? Math.min(flight[side][1], bearing[side])
      : flight[side][1];
  }
  function twistsOf(
    side: AutoMovieHumanSide,
  ): readonly [number, number] | undefined {
    return stays[side]
      ? undefined
      : [
          turnOf(flown[side](flight[side][0])),
          turnOf(flown[side](landsAt(side))),
        ];
  }
  const twists: Record<
    AutoMovieHumanSide,
    readonly [number, number] | undefined
  > = { left: twistsOf("left"), right: twistsOf("right") };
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

  // The body over the climb with its legs' goals, before the hands.
  function lower(
    t: number,
    without?: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanPosture {
    const frame: IHumanMountOnFrameFrame = frameAt(t);
    const standing: IAutoMovieMotionHumanPosture["limbs"] = legged(
      frame.root,
      floor,
    );
    const limbs: IAutoMovieMotionHumanPosture["limbs"] = {};
    const toes: IAutoMovieMotionHumanPosture["joints"] = {};
    for (const side of ["left", "right"] as const) {
      if (side === without) continue;
      // One leg's goal and its toes' turn are written to their own fields.
      function lay(goal: IAutoMovieHumanLimbGoal): void {
        if (side === "left") limbs.leftLeg = goal;
        else limbs.rightLeg = goal;
      }
      function layToes(angles: readonly [number, number, number]): void {
        if (side === "left") toes.leftToes = angles;
        else toes.rightToes = angles;
      }
      if (seatedKey !== undefined && t >= bearing[side]) {
        const goal: typeof seatedKey.feet[typeof side] = seatedKey.feet[side];
        // The terminal seed belongs to the hip on the seat. On the approach
        // the prepared climb trajectory continues the leg on its actual branch.
        lay(
          t < climb
            ? {
                point: goal.point,
                bend: goal.bend,
                rotation: goal.rotation!,
                contact: goal.contact!,
                planted: true,
              }
            : goal,
        );
        const restToes: readonly [number, number, number] | undefined =
          side === "left"
            ? seatedKey.posture.joints.leftToes
            : seatedKey.posture.joints.rightToes;
        if (restToes !== undefined) layToes(restToes);
        continue;
      }
      if (stays[side]) {
        lay(legOf[side](places[side].foot, true));
        continue;
      }
      const planted: IAutoMovieHumanLimbGoal = (
        side === "left" ? standing.leftLeg : standing.rightLeg
      )!;
      const leaves: number = flight[side][0];
      if (onFloor[side] && t < leaves) {
        if (side === push) {
          const rolled: IHumanMountPushRoll = rolledAt(frame, standing);
          lay(rolled.goal);
          layToes([rolled.roll, 0, 0]);
        } else lay(planted);
        continue;
      }
      const { ratio, hip, goal }: IHumanMountFlightFlown = flown[side](t);
      // The foot's turn out of the knee's plane eases between its two ends, so the knee keeps its own side (`HumanMountPush.twist`). Once the foot is on its rest it keeps its own turn there.
      const landing: number = landsAt(side);
      const ends: readonly [number, number] = twists[side]!;
      // An empty swing is a step at its one instant.
      const eased: number =
        landing > leaves
          ? share((t - leaves) / (landing - leaves))
          : t >= landing
            ? 1
            : 0;
      if (side === push && onFloor[side])
        layToes([left().roll * (1 - ratio), 0, 0]);
      // A foot that bears nothing turns its toes down about its ball, so the ball, not the ankle, comes onto the rest; once on it the heel lowers about that ball as the seat takes the body, from its bearing to seated.
      const tipped: ReturnType<(typeof tipOf)[typeof side]> = tipOf[side](
        hip,
        // The knee's plane is turned to hold the foot (`HumanMountTrack`).
        track(
          hip,
          t < landing
            ? squared(
                hip,
                goal,
                ends[0] +
                  AutoMovieEngineMath.wrapDegrees(ends[1] - ends[0]) * eased,
              )
            : goal,
        ),
        places[side].rests && t >= bearing[side]
          ? climb > bearing[side]
            ? 1 - share((t - bearing[side]) / (climb - bearing[side]))
            : 0
          : 1,
      );
      if (transfer && side === lead && nearGoal?.rotation !== undefined) {
        // Land on the full admitted ankle and toe configuration. The
        // earlier flight's reach cap and heel tip do not own the hold.
        lay({
          ...tipped,
          point: AutoMovieEngineVector3.prepareLerp(
            tipped.point,
            nearGoal.point,
          )(eased),
          bend: AutoMovieEngineVector3.prepareLerp(
            tipped.bend,
            nearGoal.bend,
          )(eased),
          rotation: AutoMovieEngineQuaternion.prepareSlerp(
            tipped.rotation ?? nearGoal.rotation,
            nearGoal.rotation,
          )(eased),
        });
        const to: readonly [number, number, number] | undefined =
          side === "left"
            ? seatedKey?.posture.joints.leftToes
            : seatedKey?.posture.joints.rightToes;
        if (to !== undefined) {
          const from: readonly [number, number, number] = (side === "left"
            ? frame.joints.leftToes
            : frame.joints.rightToes) ?? [0, 0, 0];
          layToes([
            from[0] + (to[0] - from[0]) * eased,
            from[1] + (to[1] - from[1]) * eased,
            from[2] + (to[2] - from[2]) * eased,
          ]);
        }
      } else lay(tipped);
    }
    return { ...frame, joints: { ...frame.joints, ...toes }, limbs };
  }

  function swingOf(side: AutoMovieHumanSide): IHumanSwungLegSwing | null {
    const leaves: number = flight[side][0];
    const lands: number = landsAt(side);
    return !stays[side] && lands > leaves ? [leaves, lands] : null;
  }
  // The far foot leaves the ground on its world path. The hip can lose its
  // connected swivel interval during the later crossing over the saddle.
  const flying: IHumanSwungLegSwing | null =
    astride && onFloor[push] && places[push].tread ? swingOf(push) : null;
  // Begin the keyed crossing once the leading stirrup bears the rider.
  const crossingSwing: IHumanSwungLegSwing | null =
    flying === null
      ? null
      : [
          Math.max(
            flying[0],
            crossing[0],
            places[lead].tread ? bearing[lead] : 0,
          ),
          flying[1],
        ];
  function freeCrossing(t: number): boolean {
    return (
      crossingSwing !== null && t >= crossingSwing[0] && t < crossingSwing[1]
    );
  }
  const carry: SitCarriedPose = sitCarriedPrepare(
    context,
    seat,
    duration,
    contacts,
  );
  const materialReader: IAutoMovieMotionHumanPropReader | undefined =
    material?.reader;
  const siteAt: ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> | undefined =
    materialReader?.prepareSite?.(material!.seat.affordance.id);
  const seatedSite: ReturnType<NonNullable<typeof siteAt>> | undefined =
    seatedKey === undefined ? undefined : siteAt?.(context.offset + climb);
  if (seatedSite?.success === false)
    return withContactWarnings({ ...seatedSite, value: null }, { warnings });
  warnings.push(...(seatedSite?.warnings ?? []));
  function placed(
    t: number,
    without?: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanPosture {
    return carry(lower(t, without), t);
  }
  // Establish the far foot's first supported branch on its own tread.
  const landing: number | undefined = crossingSwing?.[1];
  const seed: IAutoMovieSwivelSeed | null | undefined =
    landing === undefined
      ? undefined
      : push === "left"
        ? resolve(placed(landing, lead)).seeds.leftLeg
        : resolve(placed(landing, lead)).seeds.rightLeg;
  function support(t: number): IAutoMovieMotionHumanPosture {
    const posture: IAutoMovieMotionHumanPosture = placed(
      t,
      freeCrossing(t) ? push : undefined,
    );
    const goal: IAutoMovieHumanLimbGoal | undefined =
      push === "left" ? posture.limbs.leftLeg : posture.limbs.rightLeg;
    if (
      seatedKey === undefined &&
      t === landing &&
      seed !== undefined &&
      seed !== null &&
      goal !== undefined
    ) {
      if (push === "left") posture.limbs.leftLeg = { ...goal, seed };
      else posture.limbs.rightLeg = { ...goal, seed };
    }
    return posture;
  }

  // Prepare the leg trajectory and the palm geometry before laying the arms on
  // the displayed thighs.
  const palms: ReturnType<typeof prepareSeatedPalms> = prepareSeatedPalms(
    body,
    context.entry.posture,
  );
  const preparedLegs: ReturnType<typeof trajectoryHumanLegs> = trajectoryHumanLegs({
    body,
    posture: support,
    span: { start: 0, end: duration },
    instants: [
      commit,
      touch,
      climb,
      ...flight.left,
      ...flight.right,
      ...(crossingSwing ?? []),
    ],
    entry: context.entry.pose,
  });
  warnings.push(...(preparedLegs.warnings ?? []));
  if (!preparedLegs.success) return { ...preparedLegs, warnings };
  const legs: TrajectoryHumanLegsSeeded = preparedLegs.value;
  const localHeld: IAutoMovieRigidTransform | undefined =
    seatedKey === undefined || material === undefined
      ? undefined
      : AutoMovieEngineRigidTransform.prepareRelative(material.seat.frame)({
          position: seatedKey.posture.root,
          rotation: humanPostureHeading(seatedKey.posture),
        });
  const held: IAutoMovieMotionHumanPosture | undefined =
    seatedKey === undefined
      ? undefined
      : {
          ...seatedKey.posture,
          limbs: {
            leftLeg: seatedKey.feet.left,
            rightLeg: seatedKey.feet.right,
          },
        };
  function settledAt(t: number): IAutoMovieMotionHumanPosture {
    const posture: IAutoMovieMotionHumanPosture = carry(held!, t);
    if (siteAt === undefined || localHeld === undefined) return posture;
    const site: IAutoMovieRigidTransform | null = t === climb && seatedSite !== undefined
      ? seatedSite.value
      : readSupportObservation(context, siteAt(context.offset + t));
    if (site === null) return posture;
    const carried: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareCompose(site)(localHeld);
    return {
      ...posture,
      root: carried.position,
      ...humanPostureHeadingAngles(carried.rotation),
    };
  }
  function supported(t: number): IAutoMovieMotionHumanPosture {
    return seatedKey !== undefined && t >= climb
      ? settledAt(t)
      : legs(support(t), t);
  }
  const keys: IHumanSwungLegKeys | null =
    crossingSwing === null
      ? null
      : humanSwungLegAnchored(
          body,
          push,
          crossingSwing,
          supported,
          placed((crossingSwing[0] + crossingSwing[1]) / 2, lead),
        );
  const swungAt: ReturnType<typeof prepareHumanSwungLegAt> | null =
    keys === null ? null : prepareHumanSwungLegAt(body, keys);
  const mounted: IAutoMovieMotionHumanActionPlan = {
    end: duration,
    events: [
      { name: "commit", time: commit },
      { name: "seatContact", time: touch },
      { name: "seated", time: climb },
    ],
    contacts,
    contact: "seatContact",
    base: { kind: "seated", seat },
    posture: (t: number): IAutoMovieMotionHumanPosture => {
      const clamped: number = Math.min(duration, Math.max(0, t));
      const posture: IAutoMovieMotionHumanPosture = supported(clamped);
      if (keys === null || swungAt === null || !freeCrossing(clamped))
        return posture;
      return {
        ...posture,
        joints: {
          ...posture.joints,
          ...swungAt(share((clamped - keys.start) / (keys.end - keys.start))),
        },
      };
    },
  };

  // Each leather holds the length set for this rider over the whole mount, as
  // a rider sets it before mounting. Each hanging iron swings out as its foot
  // comes into it, over that foot's flight, and holds once the foot is in it.
  const drives: IAutoMovieMotionPropDrive[] =
    hung === undefined || material === undefined
      ? []
      : (["left", "right"] as const).flatMap(
          (side: AutoMovieHumanSide): IAutoMovieMotionPropDrive[] => {
            const leaves: number = flight[side][0];
            const lands: number = landsAt(side);
            const hasFlight: boolean = lands > leaves;
            return [
              ...hung.leathers[side].map(
                (articulation: string): IAutoMovieMotionPropDrive =>
                  preparePrepareMountHangDrive(
                    material.subject,
                    articulation,
                    [0, duration],
                    duration,
                    [hung.state[articulation]!, hung.state[articulation]!],
                  ),
              ),
              ...hung.irons[side].map(
                (articulation: string): IAutoMovieMotionPropDrive =>
                  preparePrepareMountHangDrive(
                    material.subject,
                    articulation,
                    hasFlight ? [leaves, lands] : [0, duration],
                    duration,
                    [
                      hasFlight ? 0 : hung.state[articulation]!,
                      hung.state[articulation]!,
                    ],
                  ),
              ),
            ];
          },
        );

  // The swung legs and the hands are laid as trajectories over the climb (`HumanMountOnTrajectories`).
  const planned: IAutoMovieMotionHumanActionPlan = HumanMountOnTrajectories({
    body,
    plan: mounted,
    pose: context.entry.pose,
    palms,
    climb,
    duration,
    ...(seatedKey === undefined ? {} : { materialSeat: true }),
    ...(keys === null ? {} : { crossing: { side: push, landing: keys.end } }),
    swing: (side: AutoMovieHumanSide): IHumanSwungLegSwing | null =>
      side === push && keys !== null ? null : swingOf(side),
  });
  const value: IAutoMovieMotionHumanActionPlan = drives.length === 0
    ? planned
    : { ...planned, drives: [...(planned.drives ?? []), ...drives] };
  return {
    success: true,
    value,
    warnings,
  };
}
