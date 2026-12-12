import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmPhrase,
  IAutoMovieMotionHumanArmTarget,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLeanInto,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanOperateDrive,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionManner,
  IAutoMovieMotionTarget,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanVariation } from "../../../authoring/AutoMovieMotionHumanVariation";
import { mapPreparedHumanPlan } from "../../action-preparation/mapPreparedHumanPlan";
import { humanArmPhraseStroke } from "../../arm-motion-phrases/humanArmPhraseStroke";
import { prepareHumanTimingAimed } from "../../authored-motion-timing/prepareHumanTimingAimed";
import { prepareHumanLeanInto } from "../../balance-reading/prepareHumanLeanInto";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { frameBones as humanHandFrameBones } from "../../hand-placement/human-hand/frameBones";
import { declared as humanPhysicsDeclared } from "../../law/human-physics/declared";
import { readBalanceWindow } from "../../law/human-physics/readBalanceWindow";
import { HUMAN_OPERATE_DWELL } from "../../object-affordances/operation/HUMAN_OPERATE_DWELL";
import { HUMAN_OPERATE_PACE } from "../../object-affordances/operation/HUMAN_OPERATE_PACE";
import { HUMAN_OPERATE_RATE } from "../../object-affordances/operation/HUMAN_OPERATE_RATE";
import { HUMAN_OPERATE_REACH } from "../../object-affordances/operation/HUMAN_OPERATE_REACH";
import { HUMAN_OPERATE_STOOP } from "../../object-affordances/operation/HUMAN_OPERATE_STOOP";
import { HUMAN_OPERATE_UPRIGHT } from "../../object-affordances/operation/HUMAN_OPERATE_UPRIGHT";
import { HUMAN_OPERATE_WIDTH } from "../../object-affordances/operation/HUMAN_OPERATE_WIDTH";
import { amount as operateDriveAmount } from "../../object-affordances/operation/operate-drive/amount";
import { drive as operateDriveDrive } from "../../object-affordances/operation/operate-drive/drive";
import { hinge as operateDriveHinge } from "../../object-affordances/operation/operate-drive/hinge";
import { hingeStrokeDuration } from "../../object-affordances/operation/operate-drive/hingeStrokeDuration";
import type { IPart as IOperateDrivePart } from "../../object-affordances/operation/operate-drive/IPart";
import { preparePart as operateDrivePreparePart } from "../../object-affordances/operation/operate-drive/preparePart";
import { radius as operateDriveRadius } from "../../object-affordances/operation/operate-drive/radius";
import type { IRouted as IOperateInsertRouteRouted } from "../../object-affordances/operation/operate-insert-route/IRouted";
import { operateCorrection } from "../../object-affordances/operation/operateCorrection";
import { operateHand } from "../../object-affordances/operation/operateHand";
import { operateInsertRoute } from "../../object-affordances/operation/operateInsertRoute";
import { humanBaseUnder } from "../../partner-contact/humanBaseUnder";
import { composeMotionHumanAction } from "../../phase-clock/composeMotionHumanAction";
import { readMotionManner } from "../../phase-clock/readMotionManner";
import { motionMannerTime } from "../../phase-clock/motionMannerTime";
import { HUMAN_REACH_LEAN_LIMIT } from "../../reach-range/HUMAN_REACH_LEAN_LIMIT";
import { motionClockPhrase } from "../../staged-motion/partner-sequences/motionClockPhrase";
import { travel as operateInsertTravel } from "../../striking-held/operate-insert/travel";
import { prepareHumanArmTargetGoal } from "../prepareHumanArmTargetGoal";
import { prepareHumanArmTargetOrigin } from "../prepareHumanArmTargetOrigin";
import { prepareHumanArmTargetPoint } from "../prepareHumanArmTargetPoint";
import type { IPlanStroke } from "./IPlanStroke";
import { balance as operateBalance } from "./balance";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

type IOperationResult = IAutoMovieResult<
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan | null
>;

/** Prepare the mechanism plan and keep the composition's located findings. */
export function prepareOperatePlan(
  entered: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams>,
): IOperationResult {
  const route: ReturnType<typeof operateInsertRoute> = operateInsertRoute(entered, {
    reach: HUMAN_OPERATE_REACH,
    pace: HUMAN_OPERATE_PACE.slide,
    width: HUMAN_OPERATE_WIDTH.insert,
  });
  if (!route.success) return route;
  const routed: IOperateInsertRouteRouted = route.value;
  if (routed.plan !== undefined) return withContactWarnings(routed.plan, route);
  const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams> =
    routed.context;
  const body: IAutoMovieMotionHumanBody = context.body;
  const mechanism: IAutoMovieMotionHumanOperate.IMechanism =
    context.params.kind;
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.hand,
  );
  const styled: ReturnType<typeof readMotionManner> = readMotionManner(
    context,
    context.params.manner,
  );
  if (!styled.success) return withContactWarnings(styled, route);
  const modifiers: IAutoMovieMotionManner.IModifiers = styled.value;
  const at: IAutoMovieMotionTarget =
    mechanism.kind === "insert" ? mechanism.into : mechanism.at;
  const aimed: ReturnType<ReturnType<typeof context.prepareAim>> = context.prepareAim(at)(context.offset);
  if (!aimed.success) return withContactWarnings(aimed, route, styled);
  const place: IAutoMovieMotionHumanPerformanceAim.IResult = aimed.value;

  // On a prop that articulates, the hand follows the part the prop poses
  // and the operation drives that articulation; a held prop inserted into
  // a socket is moved by the hand that holds it.
  const drive: ReturnType<typeof operateDrivePreparePart> | undefined =
    mechanism.kind === "insert"
      ? undefined
      : operateDrivePreparePart(
          context,
          at,
          operateDriveAmount(mechanism),
          mechanism.kind,
        );
  if (drive?.success === false) return withContactWarnings(drive, route, styled, aimed);
  const part: IOperateDrivePart | undefined = drive?.value;

  const hinged: ReturnType<typeof operateDriveHinge> | undefined =
    mechanism.kind === "hinge"
      ? operateDriveHinge(context, mechanism, part)
      : undefined;
  if (hinged?.success === false) return withContactWarnings(hinged, route, styled, aimed, drive);
  const hinge: IAutoMovieMotionHumanOperateDrive.IHinge | undefined = hinged?.value;
  const radius: number =
    hinge === undefined ? 0 : operateDriveRadius(hinge, place.point);

  // The movement's length by the mechanism's pace, at this performer's and
  // this take's rate.
  const rate: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, {
      range: HUMAN_OPERATE_RATE,
    });
  const nominal: number = ((): number => {
    switch (mechanism.kind) {
      case "button":
        return HUMAN_OPERATE_PACE.press;
      case "knob":
        return Math.abs(mechanism.turn) / HUMAN_OPERATE_PACE.turn;
      case "slider":
        return Math.abs(mechanism.travel) / HUMAN_OPERATE_PACE.slide;
      case "hinge":
        return (
          (((Math.abs(mechanism.swing) * Math.PI) / 180) * radius) /
          HUMAN_OPERATE_PACE.swing
        );
      case "insert":
        return operateInsertTravel(mechanism) / HUMAN_OPERATE_PACE.slide;
    }
  })();
  const timed: ReturnType<typeof hingeStrokeDuration> | undefined =
    mechanism.kind === "hinge" && mechanism.load !== undefined
      ? hingeStrokeDuration(mechanism, mechanism.load, part, radius, context.offset)
      : undefined;
  if (timed?.success === false) return withContactWarnings(timed, route, styled, aimed, drive, hinged);
  const minimum: number = timed?.value ?? 0;
  // The force bound is in film seconds, after the manner stretches the stroke.
  const operating: number = Math.max(
    nominal / rate.value,
    minimum / modifiers.tempo,
  );

  const inserted: IAutoMovieMotionHumanStrikingHeld.ITool | undefined = routed.inserted;
  const surface: "indexTip" | "grip" =
    mechanism.kind === "button" ? "indexTip" : "grip";
  const origin: IAutoMovieMotionHumanArmTarget.IOrigin =
    prepareHumanArmTargetOrigin(
      body,
      side,
      surface,
    )(
      preparePoseBones(
        body,
        humanHandFrameBones(body, side, surface),
      )(context.entry.pose),
      { origin: context.entry.posture.root, yaw: context.entry.posture.yaw },
    );
  const distance: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(
      place.point,
      prepareHumanArmTargetPoint(origin)(context.entry.posture),
    ),
  );
  // The hand reaches the part and leaves it in the aimed time to its width;
  // it dwells on the part before and after working it, at this performer's
  // and this take's dwell.
  const reach: number = prepareHumanTimingAimed(
    HUMAN_OPERATE_WIDTH[mechanism.kind],
  )(distance);
  const [before, after]: IAutoMovieMotionHumanVariation.IQuantified[] = [
    0, 1,
  ].map(
    (repeat: number): IAutoMovieMotionHumanVariation.IQuantified =>
      AutoMovieMotionHumanVariation.quantity(context, {
        range: HUMAN_OPERATE_DWELL,
        repeat,
      }),
  );
  const variations: readonly IAutoMovieMotionHumanVariation.IUse[] = [
    rate.use,
    before!.use,
    after!.use,
  ];
  const phrase: ReturnType<typeof motionClockPhrase> = motionClockPhrase({
      prepare: reach,
      delay: before!.value,
      attack: operating,
      hold: after!.value,
      retract: reach,
    }, context.offset);
  if (!phrase.success) return withContactWarnings(phrase, route, styled, aimed, drive, hinged, timed);
  const clock: IAutoMovieMotionClock = motionMannerTime(phrase.value, modifiers);
  const end: number = clock.end;
  const base: IAutoMovieMotionHumanActionPlan = humanBaseUnder(context, end);
  const preparedHand: ReturnType<typeof operateHand> = operateHand(context, {
    clock,
    place,
    part,
    hinge,
    inserted,
    upright: HUMAN_OPERATE_UPRIGHT,
  });
  if (!preparedHand.success) return withContactWarnings(preparedHand, route, styled, aimed, drive, hinged, timed, phrase);
  const hand: typeof preparedHand.value = preparedHand.value;
  const target: typeof hand.target = hand.target;

  // The lean into a part beyond the standing arm.
  const standing: IAutoMovieMotionHumanPosture = base.posture(0);
  const goal: ReturnType<typeof prepareHumanArmTargetGoal> =
    prepareHumanArmTargetGoal(body, side);
  const pitchWarnings: IAutoMovieMotionError[] = [];
  const pitchErrors: IAutoMovieMotionError[] = [];
  let planning: boolean = true;
  const lean: IAutoMovieMotionHumanLeanInto.ILean = prepareHumanLeanInto({
    notice: (finding: IAutoMovieMotionError): void => {
      if (!planning) context.notice?.(finding);
      else if (finding.severity === "warning") pitchWarnings.push(finding);
      else pitchErrors.push(finding);
    },
    body,
    side,
    share: HUMAN_OPERATE_REACH,
    offset: context.offset,
    subject: context.subject,
    // A part below the hips is stooped to, further than a standing reach.
    limit:
      place.point.y < body.measure.hipHeight
        ? HUMAN_OPERATE_STOOP
        : HUMAN_REACH_LEAN_LIMIT,
    wrist: hand.wrist,
    wristAt: hand.wristAt,
    ...(hand.linearWrist === undefined
      ? {}
      : { linearWrist: hand.linearWrist }),
    // The arm on the part at the stroke's start, as the stroke grips it.
    arm: (posture: IAutoMovieMotionHumanPosture): IAutoMovieHumanLimbGoal =>
      goal(target(posture, 0)),
    refuse: (beyond: number, limit: number): string =>
      `${context.subject}: the ${mechanism.kind} stays ${(1000 * beyond).toFixed(0)} mm beyond the ${side} arm at a lean of ${limit} degrees; a part this far is walked up to first`,
  })(standing);
  // Refuse at plan time a part whose movement leaves the reach. Over a
  // carrier the trunk is the carrier's (`overlay`: it claims only the
  // parts it moves), so the part is worked by the arm alone, and one that
  // would need a lean is refused there instead of leaned to.
  const grounded: boolean = context.carrier === undefined;
  const strokeStart: number = clock.time("strokeStart");
  const strokeEnd: number = clock.time("strokeEnd");
  const progress: (t: number) => number = clock.ratio("strokeStart", "strokeEnd");
  // The live writer samples the stroke boundaries at zero weight. Only
  // active contact follows the scene outside the stroke itself.
  const samples: Set<number> = new Set();
  if (grounded) {
    const ready: number = clock.time("ready");
    samples.add(ready);
    samples.add((ready + strokeStart) / 2);
  }
  for (let k: number = 0; k <= 8; k++)
    samples.add(grounded ? strokeStart + (strokeEnd - strokeStart) * (k / 8) : k / 8);
  if (grounded) {
    const relax: number = clock.time("relax");
    samples.add((strokeEnd + relax) / 2);
    samples.add(relax);
  }
  for (const sample of samples) {
    const pitched: ReturnType<typeof lean.pitch> = grounded
      ? lean.pitch(standing, progress(sample), sample)
      : lean.pitch(standing, sample);
    if (!pitched.success)
      return withContactWarnings(pitched, route, styled, aimed, drive, hinged, timed, phrase, preparedHand, { warnings: pitchWarnings });
    pitchWarnings.push(...(pitched.warnings ?? []));
    const needed: number = pitched.value;
    if (!grounded && needed > 1e-6)
      return withContactWarnings(refuseHumanMotion({
        kind: "reach",
        performer: context.subject,
        axis: "at",
        value: needed,
        feasible: { kind: "range", minimum: 0, maximum: 0, unit: "deg" },
        reason: `${context.subject}: the ${mechanism.kind} needs a lean of ${needed.toFixed(1)} degrees to reach, and the action it is performed over keeps the trunk for itself`,
        fix: "operate it as an action of its own, or bring the body nearer first",
      }, context.offset), route, styled, aimed, drive, hinged, timed, phrase, preparedHand, { warnings: pitchWarnings });
  }
  const balanced: ReturnType<typeof readBalanceWindow> = readBalanceWindow(
    context.params,
    { balance: operateBalance },
    context.offset,
    { end, events: clock.events() },
    context.time,
  );
  if (!balanced.success) return withContactWarnings(
    balanced, route, styled, aimed, drive, hinged, timed, phrase, preparedHand, { warnings: pitchWarnings },
  );
  pitchWarnings.push(...(balanced.warnings ?? []));
  const window: IAutoMovieMotionHumanBalance.Window = balanced.value;
  const reachLean: IAutoMovieMotionHumanPrimitive | undefined = grounded
    ? lean.primitive(clock)
    : undefined;
  const correction: ReturnType<typeof operateCorrection> | undefined =
    window === null
      ? undefined
      : operateCorrection(body, window, base, clock, end, reachLean);
  if (correction?.success === false) return withContactWarnings(
    correction, route, styled, aimed, drive, hinged, timed, phrase, preparedHand, { warnings: pitchWarnings },
  );
  pitchWarnings.push(...(correction?.warnings ?? []));
  if (pitchErrors.length !== 0) return withContactWarnings(
    { success: false, value: null, errors: pitchErrors },
    route, styled, aimed, drive, hinged, timed, phrase, preparedHand, { warnings: pitchWarnings },
  );
  const adjusted: IAutoMovieMotionHumanPrimitive | undefined = correction?.value ?? reachLean;
  const stroke: IAutoMovieMotionHumanArmPhrase.IStrokeProps & IPlanStroke = {
    body,
    clock,
    side,
    origin,
    contact: {
      kind: "grip",
      support:
        mechanism.kind === "insert"
          ? { kind: "prop", subject: mechanism.prop }
          : at.kind === "prop"
            ? { kind: "prop", subject: at.subject, carries: false }
            : { kind: "ground" },
    },
    // The part read at the write's own second: a moving part is
    // intercepted where it is, from the ready pose on.
    path: (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      ratio: number,
    ): IAutoMovieMotionHumanArmTarget.ITarget => target(posture, ratio, t),
  };
  function compose(
    arm: IAutoMovieMotionHumanPrimitive,
  ): ReturnType<typeof composeMotionHumanAction> {
    return composeMotionHumanAction({
      base,
      clock,
      contact: "strokeEnd",
      primitives: [
        ...(adjusted === undefined ? [] : [adjusted]),
        arm,
      ],
    });
  }
  const composed: ReturnType<typeof composeMotionHumanAction> = compose(
    humanArmPhraseStroke(stroke),
  );
  planning = false;
  if (pitchErrors.length !== 0) return withContactWarnings({
    success: false, value: null,
    errors: [...pitchErrors, ...(composed.success ? [] : composed.errors)],
  }, route, styled, aimed, drive, hinged, timed, phrase, preparedHand, { warnings: pitchWarnings }, composed);
  if (!composed.success) return withContactWarnings(composed, route, styled, aimed, drive, hinged, timed, phrase, preparedHand, { warnings: pitchWarnings });
  const declared: Pick<
    IAutoMovieMotionHumanActionPlan, "balanceWindow" | "variations" | "drives"
  > = {
    ...humanPhysicsDeclared(context.params, window),
    variations,
    ...(part === undefined
      ? {}
      : { drives: [operateDriveDrive(part, clock)] }),
  };
  const motion: IAutoMovieMotionHumanActionPlan = composed.value;
  const value: IAutoMovieMotionHumanActionPlan = {
    ...motion,
    ...declared,
    ...(motion.prepare === undefined
      ? {}
      : {
          prepare: (): ReturnType<typeof mapPreparedHumanPlan> =>
            mapPreparedHumanPlan(motion, (prepared: IAutoMovieMotionHumanActionPlan): IAutoMovieMotionHumanActionPlan => ({
              ...prepared,
              ...declared,
            })),
        }),
  };
  return withContactWarnings({ ...composed, value }, route, styled, aimed, drive, hinged, timed, phrase, preparedHand, { warnings: pitchWarnings });
}
