import { AutoMovieEngineGravity } from "@automovie/engine";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanWalkFacing,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieMotionManner,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import {
  prepareCarryHumanArmSwing,
} from "../arm-trajectory/swing/prepareCarryHumanArmSwing";
import { WALK_STRIDE_RANGE } from "../gait-admission/WALK_STRIDE_RANGE";
import { type IWalkLocomoteSwingPlaces } from "../locomotion/IWalkLocomoteSwingPlaces";
import type { IPreparedWalkStation } from "../locomotion/IPreparedWalkStation";
import type { IWalkDrill } from "../locomotion/IWalkDrill";
import { type IWalkPoleCarriageHold } from "../locomotion/IWalkPoleCarriageHold";
import { WALK_ARM_SWING_RANGE } from "../locomotion/WALK_ARM_SWING_RANGE";
import { WALK_ELBOWS_RANGE } from "../locomotion/WALK_ELBOWS_RANGE";
import { prepareWalkFacingShare } from "../locomotion/prepareWalkFacingShare";
import { prepareWalkHorizontalRoot } from "../locomotion/prepareWalkHorizontalRoot";
import { prepareWalkPoleCarriage } from "../locomotion/prepareWalkPoleCarriage";
import { prepareWalkPoleCarriageWrite } from "../locomotion/prepareWalkPoleCarriageWrite";
import { prepareWalkPosture } from "../locomotion/prepareWalkPosture";
import { prepareWalkReachShort } from "../locomotion/prepareWalkReachShort";
import { walkCarriage } from "../locomotion/walkCarriage";
import { walkClear } from "../locomotion/walkClear";
import { walkLocomoteSwingPlaces } from "../locomotion/walkLocomoteSwingPlaces";
import { walkLocomoteSwings } from "../locomotion/walkLocomoteSwings";
import { walkPoleCarriageGrips } from "../locomotion/walkPoleCarriageGrips";
import { walkPoleCarriageKept } from "../locomotion/walkPoleCarriageKept";
import { walkStationCadenced } from "../locomotion/walkStationCadenced";
import { walkStationResolve } from "../locomotion/walkStationResolve";
import { finishWalkStation } from "../locomotion/finishWalkStation";
import { walkWindows } from "../locomotion/walkWindows";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { prepareHumanTravelAvoidance } from "../travel-clearance/prepareHumanTravelAvoidance";
import type { IWalkFootEnd } from "../walk-foot-contacts/IWalkFootEnd";
import { walkSwing } from "../walk-foot-contacts/walkSwing";
import type { IWalkStationPlan } from "../walk-tempo/IWalkStationPlan";
import type { IWalkTempoPlan } from "../walk-tempo/IWalkTempoPlan";
import { walkClock } from "../walk-tempo/walkClock";
import { walkClockSteps } from "../walk-tempo/walkClockSteps";
import { walkClockWeary } from "../walk-tempo/walkClockWeary";
import { type IWalkLocomoteGroundGround } from "./IWalkLocomoteGroundGround";
import { type IWalkLocomoteSwingsSwing } from "./IWalkLocomoteSwingsSwing";
import { prepareWalkLocomoteGround } from "./prepareWalkLocomoteGround";
import { prepareWalkLocomoteSolve } from "./prepareWalkLocomoteSolve";
import { prepareWalkSupportHeight } from "./prepareWalkSupportHeight";
import { prepareClosing } from "./walk-locomote/prepareClosing";
import { prepareEntryTilt } from "./walk-locomote/prepareEntryTilt";
import { preparePelvis } from "./walk-locomote/preparePelvis";
import { preparePeriod } from "./walk-locomote/preparePeriod";
import { preparePosture } from "./walk-locomote/preparePosture";
import { prepareStepped } from "./walk-locomote/prepareStepped";
import { walkLocomoteGroundScheduled } from "./walkLocomoteGroundScheduled";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * Plan stepping locomotion in a gait: footprints, their timing, the pelvis and
 * the arms, shared by walking and running.
 * @param given The action's context; `pace` is read by the caller only.
 * @param gait The gait.
 * @param lead The requested first swing foot at a standing entry.
 * @param drill Timing already resolved for a marching step.
 * @returns The plan.
 */
export function walkLocomote(
  given: IAutoMovieMotionHumanActionContext<
    Omit<IAutoMovieMotionHumanWalkParams, "pace">
  >,
  gait: IAutoMovieMotionHumanWalkGait,
  lead?: AutoMovieHumanSide,
  drill?: IWalkDrill,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  // A station is a way read from its slot; without one the context is as given.
  const stationed: ReturnType<typeof walkStationResolve<typeof given.params>> = drill === undefined
    ? walkStationResolve(given)
    : { success: true, value: { context: given, station: drill.station } };
  if (!stationed.success && stationed.value === null) return { ...stationed, value: null };
  const { context: resolved, station }: NonNullable<typeof stationed.value> = stationed.value!;
  const span: number | undefined = station === undefined ? undefined : station.end - given.offset;
  const body: IAutoMovieMotionHumanBody = resolved.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const l: number = m.hipHeight;
  const froude: number = gait.froude;
  // The manner's gait factors: its step and swing scale the authored step
  // and arm swing, and its tempo divides the speed at that step, so a weary
  // walk is slower in cadence as well as shorter in step.
  const timingManner: ReturnType<typeof readMotionManner> = readMotionManner(resolved, resolved.params.manner);
  if (!timingManner.success) return finishWalkStation(stationed, span, timingManner);
  const manner: IAutoMovieMotionManner.IModifiers = timingManner.value;
  const speed: number =
    Math.sqrt(froude * AutoMovieEngineGravity.STANDARD * l) / manner.tempo;
  const avoidance: ReturnType<typeof prepareHumanTravelAvoidance<typeof resolved.params>> | undefined =
    resolved.params.avoid === undefined ? undefined : prepareHumanTravelAvoidance(resolved, speed);
  if (avoidance?.success === false) return finishWalkStation(stationed, span, avoidance);
  const prepare: (context: typeof resolved) => IAutoMovieResult<IWalkStationPlan, IAutoMovieMotionError, IWalkStationPlan | null> = (context: typeof resolved): IAutoMovieResult<IWalkStationPlan, IAutoMovieMotionError, IWalkStationPlan | null> =>
    planWalk(context, gait, lead, manner, speed, station, drill);
  return finishWalkStation(stationed, span, withContactWarnings(avoidance?.value === undefined
    ? prepare(resolved)
    : avoidance.value.select(prepare, (plan) => ({
        read: plan.horizontalRoot ?? ((t: number) => plan.posture(t).root),
        end: plan.end,
        knots: plan.events.map(({ time }): number => time),
      })), avoidance));
}

function planWalk(
  context: IAutoMovieMotionHumanActionContext<Omit<IAutoMovieMotionHumanWalkParams, "pace">>,
  gait: IAutoMovieMotionHumanWalkGait,
  lead: AutoMovieHumanSide | undefined,
  manner: IAutoMovieMotionManner.IModifiers,
  speed: number,
  station: IPreparedWalkStation | undefined,
  drill: IWalkDrill | undefined,
): IAutoMovieResult<IWalkStationPlan, IAutoMovieMotionError, IWalkStationPlan | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const l: number = body.measure.hipHeight;
  const froude: number = gait.froude;
  const p: Omit<IAutoMovieMotionHumanWalkParams, "pace"> = context.params;
  const facing: IAutoMovieMotionHumanWalkFacing.IFacing | undefined = p.facing;
  const authored: Record<"stride" | "arms", number> = {
    stride: p.stride ?? 1,
    arms: p.armSwing ?? 1,
  };
  const elbows: number = p.elbows ?? 0;
  const stepLength = admitHumanNumericRange("stride", authored.stride, {
    ...WALK_STRIDE_RANGE, kind: "range", unit: "",
  });
  if (!stepLength.success) return stepLength;
  const swingArms = admitHumanNumericRange("armSwing", authored.arms, {
    ...WALK_ARM_SWING_RANGE, kind: "range", unit: "",
  });
  if (!swingArms.success) return swingArms;
  const flexElbows = admitHumanNumericRange("elbows", elbows, {
    ...WALK_ELBOWS_RANGE, kind: "range", unit: "degrees",
  });
  if (!flexElbows.success) return flexElbows;
  const stride: number = authored.stride * manner.step;
  const arms: number = authored.arms * manner.swing;
  const clear = walkClear(context);
  if (!clear.success) return clear;
  // Step length follows the speed actually requested by the manner.
  const effectiveFroude: number = froude / (manner.tempo * manner.tempo);
  const forward: number = stride * l * gait.step(effectiveFroude);
  // A walk that does not face its way keeps the share of its speed and
  // step its direction allows, at the same cadence.
  const share: number =
    facing === undefined
      ? 1
      : prepareWalkFacingShare(body)(context.entry, p, facing, forward);
  const longest: number = forward * share;
  // A tired member walks slower; a cadenced gait keeps its count (`walkClock.weary`).
  const weary: number = walkClockWeary(context, gait);
  const scheduled: ReturnType<typeof walkClockSteps> = walkClockSteps(
      context,
      {
        body,
        entry: context.entry,
        to: p.to,
        ...(p.via === undefined ? {} : { via: p.via }),
        ...(p.face === undefined ? {} : { face: p.face }),
        ...(facing === undefined ? {} : { facing }),
        speed: speed * share * weary,
        longest,
        period: preparePeriod(context, gait),
        swing: gait.swing,
        gait,
        ...walkStationCadenced(context, gait, speed * share * weary, station),
      },
      lead,
      drill,
    );
  if (!scheduled.success && scheduled.value === null)
    return { ...scheduled, value: null, warnings: [...(clear.warnings ?? []), ...(scheduled.warnings ?? [])] };
  const { plan: steps, clock } = scheduled.value!;
  const duration: number = steps.end;
  const claim: (hip: IAutoMovieVector3, ankle: IAutoMovieVector3) => number =
    prepareWalkReachShort(body);

  const pelvis: ReturnType<typeof preparePelvis> = preparePelvis(steps);
  const { events, contacts }: ReturnType<typeof walkWindows> =
    walkWindows(steps);
  const tilt: ReturnType<typeof prepareEntryTilt> = prepareEntryTilt(
    context.entry.posture,
    steps,
  );
  // Every swing of the schedule, so each swing's constants are prepared as
  // the walk is planned rather than on the first second that reads them.
  const swings: IWalkLocomoteSwingsSwing[] = walkLocomoteSwings(steps);
  const places: IWalkLocomoteSwingPlaces = walkLocomoteSwingPlaces(swings);

  // The foot schedule and the swing both carry the original heel-strike time.
  const closing: NonNullable<Parameters<typeof walkSwing>[5]> = prepareClosing(
    steps.lastLanding,
  );
  // A flight gait's steps in place are a walk's (`walkStepsFootprints`).
  const stepped: NonNullable<Parameters<typeof walkSwing>[6]> = prepareStepped(
    steps.walked,
  );
  const scheduledAt: ReturnType<typeof walkSwing> = walkSwing(
    body,
    gait,
    (side: AutoMovieHumanSide, t: number): IWalkFootEnd =>
      walkLocomoteGroundScheduled(steps.foot(side, t)),
    swings,
    places,
    closing,
    stepped,
  );

  const walking: boolean =
    gait.swing < 1 && gait.bob === undefined && steps.inPlace !== true;
  const support: ReturnType<typeof prepareWalkSupportHeight> | undefined =
    walking
      ? prepareWalkSupportHeight(steps, body, gait.lift, pelvis, claim, swings)
      : undefined;
  const ground: IWalkLocomoteGroundGround = prepareWalkLocomoteGround(
    {
      body,
      gait,
      steps,
      root: support?.root ?? steps.root,
      pelvis,
      claim,
      support,
      scheduled: scheduledAt,
      rockers: steps.rockers,
    },
    swings,
    places,
  );
  // A swing joins the stance it left and the stance it lands in, each
  // settled at the swing's own two ends: constants of the step, settled once
  // for the plan, as its descent and its flight are.
  const unswung: ReturnType<typeof prepareWalkPosture> = prepareWalkPosture(
    body,
    gait,
    arms,
    elbows,
    steps,
    tilt,
    prepareWalkLocomoteSolve(
      {
        body,
        gait,
        steps,
        pelvis,
        ground,
        reached: walkSwing(
          body,
          gait,
          ground.end,
          swings,
          places,
          closing,
          stepped,
        ),
      },
      swings,
      places,
    ),
    swings,
    places,
  );

  // The swinging arms are carried clear of the body, the hands passing the
  // thighs no nearer than they hang beside them, by one abduction read
  // over one of its strides (`walkCarriage`), once for the plan.
  const full: ReturnType<typeof unswung> = unswung();
  const clearance: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "clearance.armSwing" });
  const carried: ReturnType<typeof walkCarriage> = walkCarriage(
    body,
    steps.events,
    duration,
    (t: number): IAutoMovieMotionHumanPosture => full(t, clock?.toFilm(t)),
    clearance,
    0,
    clock === null || clock === undefined
      ? undefined
      : (t: number): number => context.offset + clock.toFilm(t),
  );

  if (!carried.success)
    return withContactWarnings({
      ...carried,
      errors: [...(scheduled.success ? [] : scheduled.errors), ...carried.errors],
    }, clear, scheduled);

  // A hand carrying a long prop is driven by the walk, which takes the prop
  // over with a grip window, so the performance lets the walk's carriage
  // reach it (`walkPoleCarriage`).
  const grips: ReturnType<typeof prepareWalkPoleCarriage> = prepareWalkPoleCarriage(
    context,
    events,
    duration,
  );
  if (!grips.success)
    return withContactWarnings({
      ...grips,
      errors: [...(scheduled.success ? [] : scheduled.errors), ...grips.errors],
    }, clear, scheduled, carried);
  const poles: IWalkPoleCarriageHold[] = grips.value;
  const planned: IWalkTempoPlan = {
    end: duration,
    events,
    contacts: [...contacts, ...walkPoleCarriageGrips(poles)],
    defaults: [clearance.use],
    ...(poles.length === 0
      ? {}
      : { holds: walkPoleCarriageKept(context, poles) }),
    horizontalRoot: prepareWalkHorizontalRoot(body, gait, steps, tilt),
    ...preparePosture(
      unswung,
      full,
      prepareCarryHumanArmSwing(carried.value),
      prepareWalkPoleCarriageWrite(body, poles),
    ),
  };

  // The steps' timing: uneven, entrained to a beat, or kept on a station (`walkClock`).
  const timed: ReturnType<typeof walkClock> = walkClock(context, planned, gait, clock, station, drill);
  const warnings: IAutoMovieMotionError[] = [
    ...(clear.warnings ?? []),
    ...(scheduled.warnings ?? []),
    ...(carried.warnings ?? []),
    ...(grips.warnings ?? []),
    ...(timed.warnings ?? []),
  ];
  const notes: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (scheduled.success && timed.success) return { ...timed, ...notes };
  return {
    success: false,
    value: {
      ...timed.value,
      events: timed.value.events.filter(({ name }) => name !== "arrive"),
    },
    errors: [...(scheduled.success ? [] : scheduled.errors), ...(timed.success ? [] : timed.errors)],
    ...notes,
  };
}
