import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidCarrierSample,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { readHumanPropBinding } from "../../../human-performance-reading/readHumanPropBinding";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanRide,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAnkleRidePedalFootTurn } from "../../../bicycle-transfers/IAnkleRidePedalFootTurn";
import { prepareAnkleRidePedalFootTurn } from "../../../bicycle-transfers/prepareAnkleRidePedalFootTurn";
import { humanPostureHeading } from "../../../body-kinematics/humanPostureHeading";
import { humanPostureHeadingAngles } from "../../../body-kinematics/humanPostureHeadingAngles";
import { prepareCarryHumanPosture } from "../../../body-kinematics/prepareCarryHumanPosture";
import { readSupportObservation } from "../../../carrier-support/readSupportObservation";
import { prepareHumanFootOffset } from "../../../jump/prepareHumanFootOffset";
import type { IWorkingSeatRidePlanPlan } from "../../equestrian/IWorkingSeatRidePlanPlan";
import { prepareHipJoints } from "../../equestrian/prepareHipJoints";
import { prepareHumanEquestrianRide } from "../../equestrian/prepareHumanEquestrianRide";
import { prepareWorkingSeatRidePlan } from "../../equestrian/prepareWorkingSeatRidePlan";
import { workingSeatRidePlanPostureOnly } from "../../equestrian/workingSeatRidePlanPostureOnly";
import { workingSeatRidePlanWithFrame } from "../../equestrian/workingSeatRidePlanWithFrame";
import { HUMAN_MOUNT_RIDER_ANKLING } from "../../mount-transfers/HUMAN_MOUNT_RIDER_ANKLING";
import { HUMAN_MOUNT_RIDER_KNEE } from "../../mount-transfers/HUMAN_MOUNT_RIDER_KNEE";
import { prepareHumanMountRiderAnkled } from "../../mount-transfers/prepareHumanMountRiderAnkled";
import { prepareHumanMountRiderHold } from "../../mount-transfers/prepareHumanMountRiderHold";
import { prepareHumanMountRiderTaking } from "../../mount-transfers/prepareHumanMountRiderTaking";
import { HUMAN_RIDE_POST } from "../HUMAN_RIDE_POST";
import { HUMAN_RIDE_TAKE } from "../HUMAN_RIDE_TAKE";
import { prepareHeldRideArms } from "../prepareHeldRideArms";
import { HumanRideHands } from "../HumanRideHands";
import type { IHeldRideArmsKept } from "../IHeldRideArmsKept";
import type { IHumanRideHandsHands } from "../IHumanRideHandsHands";
import type { IHumanRidePostingPosting } from "../IHumanRidePostingPosting";
import type { IPlaceRideFeetSupports } from "../IPlaceRideFeetSupports";
import type { IHumanRideReachReach } from "../IHumanRideReachReach";
import type { IHumanRideWindowsResting } from "../IHumanRideWindowsResting";
import type { IPlaceRideFeetRetained } from "../IPlaceRideFeetRetained";
import type { IPlaceRideFeetRideFoot } from "../IPlaceRideFeetRideFoot";
import type { IPlaceRideFeetRidePedal } from "../IPlaceRideFeetRidePedal";
import type { IRideRestingHandsRests } from "../IRideRestingHandsRests";
import { RideRestingHands } from "../RideRestingHands";
import { humanRideWindows } from "../humanRideWindows";
import { placeRideFeetAdmit } from "../placeRideFeetAdmit";
import { placeRideFeetReach } from "../placeRideFeetReach";
import { placeRideFeetSupports } from "../placeRideFeetSupports";
import { prepareHumanRidePosting } from "../prepareHumanRidePosting";
import { prepareHumanRideReach } from "../prepareHumanRideReach";
import { preparePlaceRideFeetAcquire } from "../preparePlaceRideFeetAcquire";
import { prepareRideRestingHandsPlace } from "../prepareRideRestingHandsPlace";
import type { IAcquiring } from "./IAcquiring";
import type { IPedalRide } from "./IPedalRide";
import type { IRideStridesC } from "./IRideStridesC";
import type { ISitting } from "./ISitting";
import type { RideWrittenTipped } from "./RideWrittenTipped";
import { prepareLeg } from "./prepareLeg";
import { createHumanRangeRefusal } from "../../../human-refusal-diagnostics/createHumanRangeRefusal";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare the seated support path and its working-seat admission. */
export function prepareHumanRideSeatedRide(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRide.IParams>,
): IAutoMovieResult<IWorkingSeatRidePlanPlan, IAutoMovieMotionError, IWorkingSeatRidePlanPlan | null> {
  const { on, duration }: IAutoMovieMotionHumanRide.IParams = context.params;
  if (!(duration > 0))
    return createHumanRangeRefusal(
      "duration", duration,
      { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" },
      (props) => refuseHumanMotion(props, context.offset),
    );
  const placeFeet: boolean = context.params.placeFeet === true;
  if (placeFeet && duration < HUMAN_RIDE_TAKE)
    return createHumanRangeRefusal(
      "duration", duration,
      { kind: "range", minimum: HUMAN_RIDE_TAKE, maximum: null, unit: "s" },
      (props) => refuseHumanMotion(props, context.offset),
    );

    // Any seated entry rides: straight from sitting down, from another ride, or from an act taken seated, which keeps the seated base.
  const entered: IAutoMovieMotionHumanBase = context.entry.base;
  if (entered.kind !== "seated")
      return refuseHumanMotion({
        kind: "base",
        axis: "base",
        value: entered.kind,
        feasible: { kind: "alternatives", values: ["sit", "ride"] },
        reason: `a ride is entered seated on its support, and the performer is ${entered.kind}`,
        fix: "sit on the support's seat first, then ride it",
      }, context.offset);
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, on);
  const requested: IAutoMovieMotionHumanRide.IPosting | undefined = context.params.rising;
  const strideTrack: ReturnType<typeof context.cue> | undefined =
    requested?.type === "cue" ? context.cue(requested.cue) : undefined;
  const entryArms: ReturnType<typeof prepareHeldRideArms> = prepareHeldRideArms(context);
  const warnings: IAutoMovieMotionError[] = [
    ...(binding.warnings ?? []), ...(strideTrack?.warnings ?? []), ...(entryArms.warnings ?? []),
  ];
  const errors: IAutoMovieMotionError[] = [
    ...(strideTrack?.success === false ? strideTrack.errors : []),
    ...(entryArms.success ? [] : entryArms.errors),
  ];
  if (!binding.success) return { ...binding, errors: [...binding.errors, ...errors], warnings };
  const support: IAutoMovieMotionHumanPropReader = binding.value;
  const kept: IHeldRideArmsKept = entryArms.value;
  const seated: IAutoMovieMotionHumanPosture = kept.posture;
  const origin: IAutoMovieRigidTransform = support.frame(context.offset);
    // A rising trot stands in the stirrups, so it needs both.
  const rising: IAutoMovieMotionHumanRide.IPosting | undefined = strideTrack?.success === false ? undefined : requested;
  const posted: ReturnType<typeof prepareHumanRidePosting> = prepareHumanRidePosting(
      rising === undefined
        ? undefined
        : rising.type === "period"
          ? { kind: "period", duration: rising.period }
          : {
              kind: "strides",
              cue: rising.cue,
              strides: (strideTrack?.value ?? [])
                .map((c: IRideStridesC): number => c.time)
                .sort((a: number, b: number): number => a - b),
            },
      context.offset,
      HUMAN_RIDE_POST * context.body.measure.thigh,
    );
  if (!posted.success) return stopped(posted);
  warnings.push(...(posted.warnings ?? []));
  const posting: IHumanRidePostingPosting = posted.value;
  if (rising !== undefined) {
    if (
        !context.entry.feet.left.planted ||
        !context.entry.feet.right.planted
      )
        return stopped(refuseHumanMotion({
          kind: "affordance",
          axis: "rising",
          value: rising,
          feasible: { kind: "alternatives", values: ["seated"] },
          reason: `a rising trot stands in the stirrups, and a foot of the rider rests on nothing`,
          fix: "sit on a saddle whose stirrups both legs reach, or ride seated",
        }, context.offset));
  }

    // Each foot keeps the support it entered with. A named stirrup plant
    // carries its entering fit in the tread frame. Moving pedals track
    // their crank points, and a foot that hung at entry keeps hanging.
  const feet: ReturnType<typeof placeRideFeetSupports> = placeRideFeetSupports(context, support);
  if (!feet.success) return stopped(feet);
  warnings.push(...(feet.warnings ?? []));
  const { pedals, placed, retained }: IPlaceRideFeetSupports = feet.value;
  const resting: IHumanRideWindowsResting[] = [];
  for (const side of ["left", "right"] as const) {
    if (
        !context.entry.feet[side].planted ||
        (placeFeet && context.params.feet?.[side] !== undefined)
      )
        continue;
    const mounted: IPlaceRideFeetRetained | undefined = retained.find(
      (foot: IPlaceRideFeetRetained): boolean => foot.side === side,
    );
    if (mounted !== undefined) {
      resting.push({ side, pedal: mounted.id, socket: mounted.socket });
      continue;
    }
    const id: string | undefined = pedals.find(
      (pedal: IPlaceRideFeetRidePedal): boolean => pedal.side === side,
    )?.id;
    resting.push(id === undefined ? { side } : { side, pedal: id });
  }

    // The hands: the points they hold, the lean that brings them in reach and the fingers closed on the support (`HumanRideHands`).
  const playback: ReturnType<typeof AutoMovieEngineRigidCarrierSample.playback> =
    AutoMovieEngineRigidCarrierSample.playback(support.prop);
  const hands: ReturnType<typeof HumanRideHands> =
    HumanRideHands(context, on, support, seated, origin, HUMAN_RIDE_TAKE, playback);
  if (!hands.success) return stopped(hands);
  warnings.push(...(hands.warnings ?? []));
  const { posture, gripsAt, closures, alternatives }: IHumanRideHandsHands = hands.value;
    // When each hand sets off for its grip and how long it takes, by the rider's skill and the take's seed (`humanRideReach`).
  const reach: IHumanRideReachReach = prepareHumanRideReach(
      context,
      HUMAN_RIDE_TAKE,
      (["left", "right"] as const).filter(
        (side: AutoMovieHumanSide): boolean =>
          context.params.hands?.[side] !== undefined,
      ),
    );
  const ratioLeft: (t: number) => number = reach.ratio("left");
  const ratioRight: (t: number) => number = reach.ratio("right");
  const saddle: string | undefined = context.params.seat;
  if (saddle !== undefined && support.prop.points[saddle] === undefined)
      return stopped(refuseHumanMotion({
        kind: "affordance",
        axis: "seat",
        value: saddle,
        feasible: {
          kind: "alternatives",
          values: Object.keys(support.prop.points),
        },
        reason: `${on} has no point ${saddle} to sit on`,
        fix: "name the support's seat",
      }, context.offset));
  const sat: IAutoMovieVector3 | undefined =
      saddle === undefined
        ? undefined
        : support.prop.point?.(saddle)?.(
            context.offset,
            support.state?.(context.offset) ?? {},
          )?.point;
  const prepared = prepareHumanEquestrianRide(context, origin, sat);
  warnings.push(...(prepared.warnings ?? []));
  if (!prepared.success) errors.push(...prepared.errors);
  const equestrian = prepared.value ?? undefined;
    // An arm that takes no grip of the ride keeps where its entry displays it, resting or holding a prop; an articulation bends and tips the trunk over the pelvis, so there it rides the pelvis (`RideRestingHands`).
  const rests: IRideRestingHandsRests =
      equestrian === undefined
        ? {}
        : RideRestingHands(
            context.body,
            seated,
            context.entry.pose,
            (["left", "right"] as const).filter(
              (side: AutoMovieHumanSide): boolean =>
                context.params.hands?.[side] === undefined,
            ),
          );
  const placeLeftRest: ReturnType<typeof prepareRideRestingHandsPlace> | undefined =
      rests.left === undefined
        ? undefined
        : prepareRideRestingHandsPlace(rests.left);
  const placeRightRest: ReturnType<typeof prepareRideRestingHandsPlace> | undefined =
      rests.right === undefined
        ? undefined
        : prepareRideRestingHandsPlace(rests.right);
  const contacts: IAutoMovieMotionHumanContactWindow[] = humanRideWindows({
      on,
      seat: saddle,
      end: duration,
      kept: kept.contacts,
      resting,
      placed: placed.map(
        (foot: (typeof placed)[number]): AutoMovieHumanSide => foot.side,
      ),
      take: HUMAN_RIDE_TAKE,
      ...(equestrian?.offSeat === undefined
        ? {}
        : { offSeat: equestrian.offSeat }),
      rising: rising !== undefined,
    });

    // How far a part of the support has left the place the support alone would have carried it to from where it was when the ride began.
  const turned: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    origin.rotation,
  );
  const prepareStrayed = (
      id: string,
      began: IAutoMovieVector3,
    ): ((
      film: number,
      now: IAutoMovieRigidTransform,
      sample?: AutoMovieEngineRigidCarrierSample.IRead,
    ) => IAutoMovieVector3) => {
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      began,
      origin.position,
    );
    const at: ReturnType<NonNullable<typeof support.prop.point>> | undefined =
        support.prop.point?.(id);
    return (
        film: number,
        now: IAutoMovieRigidTransform,
        sample?: AutoMovieEngineRigidCarrierSample.IRead,
      ): IAutoMovieVector3 => {
      const moved: IAutoMovieVector3 | undefined =
          sample?.point(id).translation ??
          at?.(film, support.state?.(film) ?? {})?.point;
      return moved === undefined
        ? { x: 0, y: 0, z: 0 }
        : AutoMovieEngineVector3.subtract(
            moved,
            AutoMovieEngineVector3.add(
              now.position,
              AutoMovieEngineQuaternion.rotateVector(
                AutoMovieEngineQuaternion.multiply(now.rotation, turned),
                offset,
              ),
            ),
          );
    };
  };
    // Each pedal with the readers of how far its part strayed and of its ankle.
  const rides: IPedalRide[] = pedals.map(
    (pedal: IPlaceRideFeetRidePedal): IPedalRide => ({
      pedal,
      leg: prepareLeg(pedal.side),
      ball: prepareHumanFootOffset(context.body, pedal.side, "ball")(),
      strayed: prepareStrayed(pedal.id, pedal.began),
      ankled: prepareHumanMountRiderAnkled(context.body, pedal.side),
    }),
  );
  const saddleStrayed =
      sat === undefined || saddle === undefined
        ? undefined
        : prepareStrayed(saddle, sat);
  // A rising thigh can reach the forearm even though the palm stays on the
  // bar. Guide the elbow by the sum of the two limb radii on a pedaling side.
  const elbowClearance: Partial<Record<AutoMovieHumanSide, number>> = {};
  const { thighRadius, forearmRadius } = context.body.measure;
  for (const side of ["left", "right"] as const)
    if (
      support.prop.affordances?.some(
        ({ id, kind }) => kind === "pedal" && id === context.params.feet?.[side],
      )
    )
      elbowClearance[side] = thighRadius + forearmRadius;
  const taking = prepareHumanMountRiderTaking(context.body, elbowClearance);
  const leftHold = prepareHumanMountRiderHold(
    context.body,
    "left",
    elbowClearance.left,
  );
  const rightHold = prepareHumanMountRiderHold(
    context.body,
    "right",
    elbowClearance.right,
  );
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
      AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const carrying: ReturnType<typeof prepareCarryHumanPosture> =
      prepareCarryHumanPosture(origin);
  const hipsOf: ReturnType<typeof prepareHipJoints> = prepareHipJoints(
    context.body,
  );
    // Each placed foot's acquisition of its surface, from the carried pose.
  const acquiring: IAcquiring[] = placed.map(
    (foot: IPlaceRideFeetRideFoot): IAcquiring => ({
      side: foot.side,
      acquire: preparePlaceRideFeetAcquire(foot),
    }),
  );
    // The pose and any certified candidate use the same actual carrier read.
  const prepareWritten = <T>(
      publish: (
        posture: IAutoMovieMotionHumanPosture,
        frame: IAutoMovieRigidTransform,
      ) => T,
    ): ((t: number) => T) => (t: number): T => {
      const film: number = context.offset + Math.min(duration, Math.max(0, t));
      const now: IAutoMovieRigidTransform = support.frame(film);
      const sample: AutoMovieEngineRigidCarrierSample.IRead | undefined =
        playback?.sample(film);
      const taken: number = share(Math.min(1, t / HUMAN_RIDE_TAKE));
      const grips: ReturnType<IHumanRideHandsHands["gripsAt"]> = gripsAt(
        film,
        now,
        sample,
      );
      const leant: IAutoMovieMotionHumanPosture = posture(
        grips,
        now,
        reach.lean(t),
      );
      const carried: IAutoMovieMotionHumanPosture = carrying(leant)(now);

      // The pelvis keeps its place on the seat, so it tips with a support that leans or pitches; the heading stays the unwrapped one the carry gives.
      const tipped: Pick<IAutoMovieMotionHumanPosture, RideWrittenTipped> =
        humanPostureHeadingAngles(
          AutoMovieEngineQuaternion.multiply(
            AutoMovieEngineQuaternion.multiply(now.rotation, turned),
            humanPostureHeading(leant),
          ),
        );

      // Rising, the seat lifts off the saddle along the mount's own up and comes back once a stride; the feet stay on their rests.
      const lift: number = posting.lift(t);

      const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        now.rotation,
        {
          x: 0,
          y: 1,
          z: 0,
        },
      );

      // A foot on a part that moves within the support goes with the part: by how far the part has left the place the support alone would have carried it to.
      const limbs: IAutoMovieMotionHumanPosture["limbs"] = {
        ...carried.limbs,
      };
      for (const { leg, strayed } of rides) {
        const goal: IAutoMovieHumanLimbGoal | undefined = leg.read(
          carried.limbs,
        );
        if (goal === undefined) continue;
        leg.write(limbs, {
          ...goal,
          point: AutoMovieEngineVector3.add(goal.point, strayed(film, now)),
        });
      }
      for (const foot of retained) {
        const limb: "leftLeg" | "rightLeg" = foot.side === "left" ? "leftLeg" : "rightLeg";
        const held: IAutoMovieHumanLimbGoal | null = readSupportObservation(context, foot.at(film, sample));
        if (held === null) delete limbs[limb];
        else limbs[limb] = held;
      }
      const seat: IAutoMovieVector3 =
        saddleStrayed === undefined
          ? { x: 0, y: 0, z: 0 }
          : saddleStrayed(film, now, sample);
      const riding: IAutoMovieMotionHumanPosture = {
        ...carried,
        limbs,
        root: {
          x: carried.root.x + seat.x + up.x * lift,
          y: carried.root.y + seat.y + up.y * lift,
          z: carried.root.z + seat.z + up.z * lift,
        },
        yaw: tipped.yaw + 360 * Math.round((carried.yaw - tipped.yaw) / 360),
        pitch: tipped.pitch,
        roll: tipped.roll,
      };
      const out: IAutoMovieMotionHumanPosture =
        equestrian?.at(film - context.offset, riding, now, seat, up) ?? riding;
      if (placeLeftRest !== undefined) limbs.leftArm = placeLeftRest(out);
      if (placeRightRest !== undefined) limbs.rightArm = placeRightRest(out);

      // A hand told to hold a point of the support goes to it on its own trajectory within `TAKE` seconds and stays, turned to it and closed on it (`HumanMountRider.prepareHold`). Two hands on the same ratio of their trajectories start from one free posture (`HumanMountRider.prepareTaking`).
      const grasp: IAutoMovieMotionHumanPosture["joints"] = {};
      const shares: Record<AutoMovieHumanSide, number> = {
        left: ratioLeft(t),
        right: ratioRight(t),
      };
      const together: ReturnType<ReturnType<typeof prepareHumanMountRiderTaking>> | undefined =
        shares.left < 1 &&
        shares.left === shares.right &&
        grips.left !== undefined &&
        grips.right !== undefined
          ? taking(out, shares.left)
          : undefined;
      for (const side of ["left", "right"] as const) {
        const left: boolean = side === "left";
        const grip: ReturnType<IHumanRideHandsHands["gripsAt"]>["left"] =
          left ? grips.left : grips.right;
        if (grip === undefined) continue;
        const closed: IAutoMovieMotionHumanPosture["joints"] =
          (left ? closures.left : closures.right) ?? {};
        const held: ReturnType<ReturnType<typeof prepareHumanMountRiderHold>> =
          together !== undefined
            ? (left ? together.left : together.right)(grip, closed)
            : (left ? leftHold : rightHold)(out, grip, shares[side], closed);
        if (left) limbs.leftArm = held.arm;
        else limbs.rightArm = held.arm;
        Object.assign(grasp, held.fingers);
      }
      if (Object.keys(grasp).length > 0)
        out.joints = { ...out.joints, ...grasp };
      for (const { side, acquire } of acquiring)
        limbs[side === "left" ? "leftLeg" : "rightLeg"] = acquire(
          out,
          film,
          taken,
        );
      if (rides.length === 0) return publish(out, now);

      // Where a pedal is further than the leg reaches with its knee still bent, the foot points down about its ball, as a cyclist's ankle does through the bottom of the stroke.
      const hips: Record<AutoMovieHumanSide, IAutoMovieVector3> = hipsOf(
        out.root,
        humanPostureHeading(out),
        out.joints.hips,
      );
      for (const { pedal, leg, ball, ankled } of rides) {
        const goal: IAutoMovieHumanLimbGoal | undefined = leg.read(limbs);
        if (goal === undefined) continue;
        const hip: IAutoMovieVector3 =
          pedal.side === "left" ? hips.left : hips.right;
        leg.write(
          limbs,
          ankled(
            // A pedalling foot bears on its ball, so where the ankle cannot give the foot its turn (at the top of the stroke) the ball stays on the pedal and the turn gives way; its knee bends forward, toward a point a thigh's length ahead of its hip (the bend hint picks the side only), whichever way the leg came onto it.
            {
              ...goal,
              contact: goal.contact ?? ball,
              bend: AutoMovieEngineVector3.add(
                hip,
                AutoMovieEngineQuaternion.rotateVector(
                  humanPostureHeading(out),
                  {
                    x: 0,
                    y: 0,
                    z: context.body.measure.thigh,
                  },
                ),
              ),
            },
            hip,
            humanPostureHeading(out),
          ),
        );
      }
      return publish(out, now);
    };
  const writtenPosture: (t: number) => IAutoMovieMotionHumanPosture =
      prepareWritten(workingSeatRidePlanPostureOnly);
  const plan: IWorkingSeatRidePlanPlan = {
      end: duration,
      events: [],
      contacts,

      ...(kept.holds.length === 0 ? {} : { holds: kept.holds }),

      // The seat sat on is passed on, so getting off after the ride still knows it.
      base: entered,
      posture: writtenPosture,
      postureWithFrame: prepareWritten(workingSeatRidePlanWithFrame),
    };
    // A pedal the leg cannot reach is refused, never stretched
    // (`placeRideFeet.reach`). Its search reads the seat's own geometry in
    // the frame the support stood in when the ride began: a free seat's
    // lean bends the spine above the hips, so only the part's stray, the
    // seat's and a posting lift move a pedal relative to its hip there. The
    // verdict reads the posture the ride samples, which also carries a
    // working seat's pelvic swing and an articulated saddle.
  if (rides.length !== 0) {
    const level: IAutoMovieQuaternion = humanPostureHeading(seated);
    const sittingHips: Record<AutoMovieHumanSide, IAutoMovieVector3> =
        hipsOf(seated.root, level, seated.joints.hips);
      // Each pedal's goal in the posture the ride sits in is fixed, and so is its ankle's turn.
    const sitting: ISitting[] = rides.map(
      ({ pedal, leg, strayed }: IPedalRide): ISitting => ({
        pedal,
        strayed,
        goal: leg.read(seated.limbs)!,
        turn: prepareAnkleRidePedalFootTurn(
          context.body,
          pedal.side,
          HUMAN_MOUNT_RIDER_KNEE,
          HUMAN_MOUNT_RIDER_ANKLING,
        ),
      }),
    );
    const reached: ReturnType<typeof placeRideFeetReach> = placeRideFeetReach({
        context,
        pedals,
        turns: (t: number): IAnkleRidePedalFootTurn[] => {
          const film: number =
            context.offset + Math.min(duration, Math.max(0, t));
          const now: IAutoMovieRigidTransform = support.frame(film);
          const back: IAutoMovieQuaternion =
            AutoMovieEngineQuaternion.inverse(
              AutoMovieEngineQuaternion.multiply(now.rotation, turned),
            );
          const seat: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            saddleStrayed === undefined
              ? { x: 0, y: 0, z: 0 }
              : saddleStrayed(film, now),
            AutoMovieEngineVector3.scale(
              AutoMovieEngineQuaternion.rotateVector(now.rotation, {
                x: 0,
                y: 1,
                z: 0,
              }),
              posting.lift(t),
            ),
          );
          return sitting.map(
            ({ pedal, strayed, goal, turn }: ISitting): IAnkleRidePedalFootTurn =>
              turn(
                {
                  ...goal,
                  point: AutoMovieEngineVector3.add(
                    goal.point,
                    AutoMovieEngineQuaternion.rotateVector(
                      back,
                      AutoMovieEngineVector3.subtract(strayed(film, now), seat),
                    ),
                  ),
                },
                sittingHips[pedal.side],
                level,
              ),
          );
        },
        posture: writtenPosture,
      });
    if (!reached.success) return stopped(reached);
    warnings.push(...(reached.warnings ?? []));
  }
  if (placed.length !== 0) {
    const admitted: ReturnType<typeof placeRideFeetAdmit> =
      placeRideFeetAdmit(context, placed, plan.posture, HUMAN_RIDE_TAKE);
    if (!admitted.success) return stopped(admitted);
    warnings.push(...(admitted.warnings ?? []));
  }
    // At TAKE both reach ratios and the trunk's lean are 1. Without other
    // ride phases, a carrier certified still through the action leaves the
    // authored posture, grip goals, floor goals and pair clearance fixed.
  const fixedStart: number | undefined =
      context.settled === true &&
      !placeFeet &&
      rising === undefined &&
      equestrian === undefined &&
      playback === undefined &&
      support.restsThrough?.(context.offset + duration) === true
        ? HUMAN_RIDE_TAKE
        : undefined;
  const value: IWorkingSeatRidePlanPlan = alternatives === undefined ? plan : prepareWorkingSeatRidePlan(
    plan,
    context.body,
    alternatives,
    plan.postureWithFrame,
    fixedStart,
  );
  const findings: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value, ...findings }
    : { success: false, value, errors, ...findings };

  function stopped(result: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return { ...result, errors: [...errors, ...result.errors], warnings: [...warnings, ...(result.warnings ?? [])] };
  }
}
