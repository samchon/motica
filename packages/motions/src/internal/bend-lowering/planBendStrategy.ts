import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmPlanned,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanBendLower,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { BEND_LOWER_REACH } from "../arm-placement/BEND_LOWER_REACH";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { humanArmPlannedTogether } from "../arm-pose-planning/humanArmPlannedTogether";
import { humanArmCarryCarried } from "../arm-trajectory/humanArmCarryCarried";
import { prepareHumanTimingAimed } from "../authored-motion-timing/prepareHumanTimingAimed";
import { prepareHumanBalanceSupport } from "../balance-reading/prepareHumanBalanceSupport";
import type { IHumanPoseBones } from "../body-kinematics/IHumanPoseBones";
import { prepareAdmitBendBrace } from "../body-kinematics/prepareAdmitBendBrace";
import { prepareBendGoal } from "../body-kinematics/prepareBendGoal";
import { prepareBendReleasedFingers } from "../body-kinematics/prepareBendReleasedFingers";
import { prepareLowerHumanPosture } from "../body-kinematics/prepareLowerHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanCollidersPlaced } from "../collider-placement/prepareHumanCollidersPlaced";
import { braceOnThigh } from "../floor-support/bracing/braceOnThigh";
import { humanFrameForward } from "../floor-support/crawl/humanFrameForward";
import { prepareStandKeys } from "../foot-support/prepareStandKeys";
import { prepareHumanGazeAim } from "../gaze/prepareHumanGazeAim";
import { humanHandShape } from "../hand-kinematics/humanHandShape";
import { prepareFrame as humanHandPrepareFrame } from "../hand-placement/human-hand/prepareFrame";
import type { SupportOffset as HumanPhysicsSupportOffset } from "../law/human-physics/SupportOffset";
import { declared as humanPhysicsDeclared } from "../law/human-physics/declared";
import { prepare as humanPhysicsPrepare } from "../law/human-physics/prepare";
import { prepareSupportOffset } from "../law/human-physics/prepareSupportOffset";
import { prepareWeightAt } from "../law/human-physics/prepareWeightAt";
import { planStand } from "../locomotion/planStand";
import { composeMotionHumanAction } from "../phase-clock/composeMotionHumanAction";
import { motionClock } from "../phase-clock/motionClock";
import { prepareHumanFrameLocal } from "../reference-frames/prepareHumanFrameLocal";
import { quantity as humanSkillQuantity } from "../striking-timing/human-skill/quantity";
import type { BendLowerWristAt } from "./BendLowerWristAt";
import type { IAuthoredBend } from "./IAuthoredBend";
import { HOLD as BEND_HOLD } from "./bend/HOLD";
import { REACH_OUT as BEND_REACH_OUT } from "./bend/REACH_OUT";
import { balance as bendBalance } from "./bend/balance";
import { prepareLowering } from "./bend/prepareLowering";
import { prepareBendFloorHand } from "./prepareBendFloorHand";
import { prepareBendLowerLateralTilt } from "./prepareBendLowerLateralTilt";
import { prepareBendLowerLower } from "./prepareBendLowerLower";
import { prepareBendSquat } from "./prepareBendSquat";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { locateHumanFrameFailure } from "../reference-frames/locateHumanFrameFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Fit one complete lowering of a bend: both arm trajectories and the held surface,
 * for the requested strategy.
 *
 * Moved unchanged from `bend` to keep that file under the repository's 500-line
 * limit; its caller and behaviour are unchanged.
 */
export function planBendStrategy(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBend.IParams>,
  requested: IAutoMovieMotionHumanBend.Strategy,
  target: IAutoMovieVector3,
  wristReach?: number,
  alignTrunk: boolean = false,
  authored?: IAuthoredBend,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.hand,
  );
  const hold: number = context.params.hold ?? BEND_HOLD;
  const heldDuration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", hold, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!heldDuration.success) return humanValidationFailure(context, heldDuration.errors);
  const sway: number | undefined = authored === undefined ? undefined : 0;
  const planted: ReturnType<typeof prepareStandKeys> = prepareStandKeys(context, 1);
  if (!planted.success) return planted;
  const stand: typeof planted.value = planted.value;
  const upright: IAutoMovieMotionHumanPosture = stand.entry();
  // When the sagittal trajectory is obstructed, direct the upper trunk's
  // inclination toward the unilateral contact. The angle is the lateral
  // displacement of the contact over the pelvis-to-shoulder lever.
  const lateralTilt: number = alignTrunk
    ? prepareBendLowerLateralTilt(body, side)(upright, target)
    : 0;
  const region: IAutoMovieHumanoidSurfaces.IFrame | undefined =
    context.params.target.kind === "self"
      ? body.surfaces.regions[context.params.target.region]
      : undefined;
  const floorContact: boolean =
    region === undefined &&
    [stand.supports.left, stand.supports.right].some(
      (support): boolean =>
        support.kind === "ground" && target.y === (support.height ?? 0),
    );
  const goal: ReturnType<typeof prepareBendGoal> = prepareBendGoal(
    body,
    side,
    target,
    region,
    BEND_REACH_OUT,
  );
  const fixedWrist: IAutoMovieVector3 | undefined =
    region === undefined ? goal(upright).point : undefined;
  const wristAt: BendLowerWristAt =
    fixedWrist === undefined
      ? (lowered: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
          goal(lowered).point
      : () => fixedWrist;
  // The time of a movement that stops on a target, for the hand's travel
  // (`humanTimingAimed`), scaled by skill.
  const hand: IAutoMovieVector3 = humanHandPrepareFrame(
    body,
    side,
    "palm",
  )(preparePoseBones(body)(prepareResolveHumanPosture(body)(upright).pose))
    .point;
  const D: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(target, hand),
  );
  const speed: number = humanSkillQuantity(context.skill, "speed", 1.4, 1.0);
  const down: number = speed * prepareHumanTimingAimed(0)(D);
  const duration: number = 2 * down + hold;
  const clock: IAutoMovieMotionClock = motionClock(duration, [
    { name: "contact", time: down },
    { name: "deepest", time: down },
    { name: "upright", time: duration },
  ]);
  const window: IAutoMovieMotionHumanBalance.Window = humanPhysicsPrepare(
    context.params,
    { balance: bendBalance },
    context.offset,
    { end: duration, events: clock.events() },
    context.time,
    context.notice,
  );
  if (window !== null && window.by !== "hips")
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "balance.by",
      value: window.by,
      reason:
        "the bend carries its trunk inclination through the hips above planted feet",
      fix: "give hips for balance.by",
    }]);
  // A changing balance window can move the body during its hold.
  const moving: number = window === null ? 2 * down : duration;
  const rise: number = moving - down;
  // The body stands under the bend, its sway signed in the bending side's
  // frame, so a left bend mirrors a right one (`stand.plan`).
  const stood: ReturnType<typeof planStand> = planStand(
    {
      ...context,
      params: { hold: 2 * down, ...(sway === undefined ? {} : { sway }) },
    },
    side,
  );
  if (!stood.success) return stood;
  const standing: IAutoMovieMotionHumanActionPlan = stood.value;
  const atContact: IAutoMovieMotionHumanPosture = standing.posture(down);
  const solved: IAutoMovieResult<IAutoMovieMotionHumanBendLower.ISolved, IAutoMovieMotionError, null> =
    prepareLowering(
      body,
      side,
      requested,
    )(
      atContact,
      target,
      wristReach ??
        BEND_LOWER_REACH * (body.measure.upperArm + body.measure.forearm),
      undefined,
      wristAt,
      lateralTilt,
    );
  if (!solved.success)
    return withContactWarnings(
      locateHumanFrameFailure(solved, context.subject, context.offset + down),
      planted, stood,
    );
  const { strategy, lean, pitch }: IAutoMovieMotionHumanBendLower.ISolved = solved.value;

  const squat: ReturnType<typeof prepareBendSquat> =
    strategy === "stoop"
      ? undefined
      : prepareBendSquat(
          context,
          atContact,
          prepareBendLowerLower(body, strategy)(
            atContact,
            pitch,
            1,
            lean * Math.sin((pitch * Math.PI) / 180),
            lateralTilt,
          ),
          strategy,
          side,
          fixedWrist === undefined
            ? (
                posture: IAutoMovieMotionHumanPosture,
                placed?: IAutoMovieResolvedBones,
              ): IAutoMovieVector3 => goal(posture, undefined, placed).point
            : (): IAutoMovieVector3 => fixedWrist,
        );
  const base: IAutoMovieMotionHumanActionPlan =
    window === null
      ? standing
      : {
          ...standing,
          end: moving,
          posture: (t, channels, projection): IAutoMovieMotionHumanPosture =>
            standing.posture(
              Math.min(down, t) + Math.max(0, t - rise),
              channels,
              projection,
            ),
        };

  // How far down the bend is at a second: down over the descent, held,
  // and up again over as long.
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function ratio(t: number): number {
    // The last instant of the bend is read by clamping.
    const clamped: number = Math.min(moving, Math.max(0, t));
    return 1 - share(Math.max(down - clamped, clamped - rise, 0) / down);
  }

  const free: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const lowerAt: ReturnType<typeof prepareBendLowerLower> =
    prepareBendLowerLower(body, strategy);
  const armSpan: IAutoMovieMotionHumanArmPlanned.ISpan = {
    start: 0,
    ready: down,
    relax: rise,
    end: moving,
  };
  const weightAt: ReturnType<typeof prepareWeightAt> =
    prepareWeightAt(window);
  const supportOf: ReturnType<typeof prepareHumanBalanceSupport> =
    prepareHumanBalanceSupport(body);
  const supportOffset: ReturnType<typeof prepareSupportOffset> =
    prepareSupportOffset();
  const lowerOnto: ReturnType<ReturnType<typeof prepareLowerHumanPosture>> | undefined =
    squat === undefined ? undefined : prepareLowerHumanPosture(body)();
  const aim: ReturnType<typeof prepareHumanGazeAim> = prepareHumanGazeAim(
    body,
    "head",
  );
  const sink: IAutoMovieMotionHumanPrimitive = {
    channels: ["root", "trunk", "head", "leftLeg", "rightLeg"],
    reads: ["root", "trunk", "head", "leftLeg", "rightLeg"],
    start: 0,
    end: moving,
    write: (
      standing: IAutoMovieMotionHumanPosture,
      t: number,
      _before?: IAutoMovieMotionHumanPrimitive.Reader,
    ): IAutoMovieMotionHumanPosture => {
      const s: number = ratio(t);
      const angle: number = pitch * s;
      const back: number = lean * Math.sin((angle * Math.PI) / 180);
      let lowered: IAutoMovieMotionHumanPosture = lowerAt(
        standing,
        angle,
        s,
        back,
        lateralTilt,
      );
      if (squat !== undefined) lowered = squat(lowered, s, standing);
      const weight: number = weightAt(t);
      if (weight > 0) {
        const support: IAutoMovieMotionHumanBalance.ISupport =
          supportOf(lowered);
        const shift: HumanPhysicsSupportOffset = supportOffset(
          support,
          humanFrameForward(lowered.yaw),
        );
        if (shift !== null && shift !== 0)
          lowered =
            lowerOnto === undefined
              ? lowerAt(standing, angle, s, back - weight * shift, lateralTilt)
              : lowerOnto({
                  ...lowered,
                  root: AutoMovieEngineVector3.addScaled(
                    lowered.root,
                    humanFrameForward(lowered.yaw),
                    weight * shift,
                  ),
                });
      }
      return aim(lowered, target, {
        eyes: s,
        head: s,
        trunk: 0,
      });
    },
  };

  // The measured target and the supporting thigh are each held in their
  // own frames. The arm planner lays their routes on the lowered body.
  const arms: IAutoMovieMotionHumanArmPlanned.ITogether =
    humanArmPlannedTogether();
  const lateral: number = prepareHumanFrameLocal({
    origin: upright.root,
    yaw: upright.yaw,
  })(target).x;
  const apart: boolean = side === "left" ? lateral > 0 : lateral < 0;
  const lowerLegs: readonly AutoMovieHumanoidBone[] = [
    "leftLowerLeg",
    "rightLowerLeg",
  ];
  const readShins: IHumanPoseBones = preparePoseBones(body, lowerLegs);
  const placeShins: ReturnType<typeof prepareHumanCollidersPlaced> =
    prepareHumanCollidersPlaced(body, lowerLegs);
  // The contact read's bones and their reader, prepared once with the plan.
  const contactBones: readonly AutoMovieHumanoidBone[] | undefined =
    region === undefined
      ? undefined
      : [...lowerLegs, region.bone, `${side}UpperArm`];
  const readContact: IHumanPoseBones | undefined =
    contactBones === undefined
      ? undefined
      : preparePoseBones(body, contactBones);
  const solveContact: ReturnType<typeof prepareResolveHumanPosture> | undefined =
    contactBones === undefined
      ? undefined
      : prepareResolveHumanPosture(body, contactBones);
  const solveShins: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body, lowerLegs);
  const reach: IAutoMovieMotionHumanPrimitive = humanArmCarryCarried({
    body,
    side,
    start: 0,
    end: moving,
    span: armSpan,
    ...(region === undefined ? {} : { on: region.bone }),
    ...(apart ? { beside: arms } : { together: arms }),
    rest: prepareHumanArmAnglesAngles(side)(context.entry.pose),
    weight: ratio,
    goal: (
      posture: IAutoMovieMotionHumanPosture,
      _t: number,
      projection?: IAutoMovieMotionHumanPosture.Projection | undefined,
    ): IAutoMovieHumanLimbGoal => {
      // Native target and shin readers observe one posture with no edit between them.
      // The union requests every chain required by either observation. Bind it only
      // after checking the actual body and loan, since binding itself is observable.
      if (
        strategy !== "stoop" &&
        region !== undefined &&
        contactBones !== undefined &&
        readContact !== undefined &&
        solveContact !== undefined &&
        (projection === undefined || projection === body.projection)
      ) {
        const frame: IAutoMovieMotionHumanResolveHumanPosture.ISeeded =
          solveContact(posture);

        const placed: IAutoMovieResolvedBones = readContact(frame.pose);
        return {
          ...goal(posture, projection, placed),
          clear: placeShins(placed),
        };
      }
      const site: IAutoMovieHumanLimbGoal = goal(posture, projection);
      if (strategy === "stoop") return site;
      const frame: IAutoMovieMotionHumanResolveHumanPosture.ISeeded =
        solveShins(posture);
      return { ...site, clear: placeShins(readShins(frame.pose)) };
    },
  });
  const brace: IAutoMovieMotionHumanPrimitive[] =
    authored === undefined || authored.brace
      ? [
          braceOnThigh(
            context,
            free,
            prepareHumanArmAnglesAngles(free)(context.entry.pose),
            moving,
            ratio,
            armSpan,
            arms,
            apart,
            squat === undefined ? "surface" : "up",
          ),
          fingers(free),
        ]
      : [];
  function fingers(hand: AutoMovieHumanSide): IAutoMovieMotionHumanPrimitive {
    return hand !== side || !floorContact
      ? humanHandShape({
          side: hand,
          shape: "flat",
          start: 0,
          end: moving,
          weight: ratio,
        })
      : prepareBendFloorHand(body, upright, hand, moving, ratio);
  }
  const travel: IAutoMovieMotionClock = motionClock(moving, [
    { name: "contact", time: down },
    { name: "deepest", time: down },
    { name: "upright", time: moving },
  ]);
  const reached: ReturnType<typeof composeMotionHumanAction> =
    composeMotionHumanAction({
      base,
      clock: travel,
      contact: "contact",
      primitives: [sink, reach, fingers(side), ...brace],
    });
  if (!reached.success) return { ...reached, value: null };
  const completed: ReturnType<typeof composeMotionHumanAction> = floorContact
    ? composeMotionHumanAction({
        base: reached.value,
        clock: travel,
        contact: "contact",
        primitives: [
          prepareBendReleasedFingers(body, side, moving, ratio, target.y, D),
        ],
      })
    : reached;
  if (!completed.success) return { ...completed, value: null };
  const trajectory: IAutoMovieMotionHumanActionPlan = completed.value;
  // A bracing palm must bear on the front of its thigh (`admitBendBrace`).
  const braced: ReturnType<ReturnType<typeof prepareAdmitBendBrace>> | undefined =
    region === undefined || brace.length === 0
      ? undefined
      : prepareAdmitBendBrace(body, trajectory, free)(down, context.offset + down);
  if (braced?.success === false) return braced;
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(planted.warnings ?? []), ...(stood.warnings ?? []), ...(solved.warnings ?? []),
    ...(reached.warnings ?? []), ...(completed === reached ? [] : completed.warnings ?? []),
    ...(braced?.warnings ?? []),
  ];
  const notices: Pick<ReturnType<typeof planBendStrategy>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (hold === 0 || window !== null)
    return { success: true, value: { ...trajectory, ...humanPhysicsDeclared(context.params, window) }, ...notices };

  // Nothing changes while holding a bend. Measure one actual lowest
  // body with both hands placed. The reaching and returning trajectories
  // meet on this single key regardless of how long it is held.
  const held: IAutoMovieMotionHumanPosture = braced?.value ?? trajectory.posture(down);
  const withHold = (read: IAutoMovieMotionHumanActionPlan.Read): IAutoMovieMotionHumanActionPlan.Read =>
    (t, projection, evaluation) =>
      t < down || down + hold <= t
        ? read(t < down ? t : t - hold, projection, evaluation)
        : held;
  const value: IAutoMovieMotionHumanActionPlan = {
    ...trajectory,
    ...humanPhysicsDeclared(context.params, window),
    end: duration,
    events: clock.events(),
    posture: withHold(trajectory.posture),
    preparePosture: (channels) =>
      withHold(trajectory.preparePosture?.(channels) ?? trajectory.posture),
  };
  return { success: true, value, ...notices };
}
