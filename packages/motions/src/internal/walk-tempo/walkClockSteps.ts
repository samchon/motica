import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieMotionHumanWalkSteps,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePlanRunStance } from "../locomotion/preparePlanRunStance";
import { walkWindowsEvents } from "../walk-cadence/walkWindowsEvents";
import { type IWalkStepsOpening } from "../walk-step-schedule/IWalkStepsOpening";
import { type IWalkStepsPlanResult } from "../walk-step-schedule/IWalkStepsPlanResult";
import { planWalkSteps } from "../walk-step-schedule/planWalkSteps";
import type { IWalkClockStepsResult } from "./walk-clock-steps/IWalkClockStepsResult";
import { walkClockEntrainment } from "./walkClockEntrainment";
import type { IWalkDrill } from "../locomotion/IWalkDrill";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Fit a designated station's film-time travel to the step events' clock.
 *
 * It is the same clock the step events and playback use. At a fixed step
 * frequency, walkers change step length with speed
 * (https://doi.org/10.1038/s41597-022-01817-1).
 *
 * @param context The resolved walk's cue, discipline and time origin.
 * @param input The step planner's inputs, including any film-time travel.
 * @param lead The requested first swing foot at a standing entry.
 * @returns The step plan and any cue clock already prepared for it.
 */
export function walkClockSteps(
  context: IAutoMovieMotionHumanActionContext<
    Omit<IAutoMovieMotionHumanWalkParams, "pace">
  >,
  input: IAutoMovieMotionHumanWalkSteps.IInput,
  lead?: AutoMovieHumanSide,
  drill?: IWalkDrill,
): IAutoMovieResult<IWalkClockStepsResult, IAutoMovieMotionError, IWalkClockStepsResult | null> {
  const travel: IAutoMovieMotionHumanWalkSteps.IInput["travel"] =
    input.travel;
  if (travel === undefined || context.params.cadence === undefined) {
    const nominal: ReturnType<typeof planWalkSteps> = planWalkSteps(context, input, undefined, undefined, lead);
    return nominal.success ? { ...nominal, value: { plan: nominal.value } } : nominal;
  }

  let solveStance: ReturnType<typeof preparePlanRunStance> | undefined;
  let previous: {
    input: Parameters<ReturnType<typeof preparePlanRunStance>>[0];
    stance: ReturnType<ReturnType<typeof preparePlanRunStance>>;
  } | undefined;
  const fitStance: ReturnType<typeof preparePlanRunStance> = (props) => {
    if (previous !== undefined) {
      const last: Parameters<ReturnType<typeof preparePlanRunStance>>[0] = previous.input;
      if (
        Object.is(last.stride, props.stride) &&
        Object.is(last.share, props.share) &&
        Object.is(last.front, props.front) &&
        Object.is(last.lead, props.lead) &&
        Object.is(last.heels, props.heels)
      ) return previous.stance;
    }
    // Only a flight consumes the stance. An unchanged footfall count in
    // the refit keeps the same physical inputs to its bound solver.
    const stance: ReturnType<ReturnType<typeof preparePlanRunStance>> = (solveStance ??= preparePlanRunStance(input.body))(
      props,
    );
    previous = { input: props, stance };
    return stance;
  };
  const nominal: ReturnType<typeof planWalkSteps> = planWalkSteps(
    context,
    input,
    undefined,
    undefined,
    lead,
    fitStance,
  );
  if (!nominal.success) return nominal;
  let plan: IWalkStepsPlanResult = nominal.value;
  const warnings: IAutoMovieMotionError[] = [...(nominal.warnings ?? [])];
  const opening: IWalkStepsOpening = plan.opening;
  for (;;) {
    const entrained: ReturnType<typeof walkClockEntrainment> = walkClockEntrainment(context, {
      end: plan.end,
      events: walkWindowsEvents(plan),
    }, drill);
    if (!entrained.success) return withContactWarnings({ ...entrained, value: { plan, clock: null } }, { warnings });
    const clock: typeof entrained.value = entrained.value;
    if (clock === null) return withContactWarnings({ ...entrained, value: { plan, clock } }, { warnings });
    warnings.push(...(entrained.warnings ?? []));

    // Footprints and pelvis both read the station in film seconds. Fit
    // again if a different strike closes the new plan. The fixed opening
    // and step period keep the shared prefix of each clock identical.
    const start: number = clock.toFilm(opening.end);
    const fitted: ReturnType<typeof planWalkSteps> = planWalkSteps(
      context,
      {
        ...input,
        travel: (t: number): number =>
          travel(clock.toFilm(t + opening.end) - start),
      },
      opening,
      (film: number): number => travel(film - start),
      undefined,
      fitStance,
    );
    warnings.push(...(fitted.warnings ?? []));
    if (!fitted.success)
      return { ...fitted, value: { plan, clock: null }, ...(warnings.length === 0 ? {} : { warnings }) };
    if (fitted.value.end === plan.end)
      return { ...entrained, value: { plan: fitted.value, clock }, ...(warnings.length === 0 ? {} : { warnings }) };
    plan = fitted.value;
  }
}
