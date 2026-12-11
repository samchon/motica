import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBalanceWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionInfluence,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareGroundedBalance } from "../balance-reading/prepareGroundedBalance";
import { prepareReadHumanStanceObservation } from "../foot-support/prepareReadHumanStanceObservation";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IHumanChangeKey } from "../prepared-tracks/IHumanChangeKey";
import { prepareHumanChange } from "../prepared-tracks/prepareHumanChange";
import { prepareMixHumanPosture } from "../rider-placement/equestrian/prepareMixHumanPosture";
import type { IInfluenceKeyTime } from "../trunk-authoring/IInfluenceKeyTime";
import { prepareInfluenceKeyWeight } from "../trunk-authoring/prepareInfluenceKeyWeight";
import { influenceKeyTimes } from "../trunk-authoring/influenceKeyTimes";
import { isHumanBalanceKeepBetweenInstants } from "./isHumanBalanceKeepBetweenInstants";
import { prepareAdmitHumanBalanceKeep } from "./prepareAdmitHumanBalanceKeep";

/**
 * Keeps the centre of mass over the support over a window: a
 * `balance`-stage modifier that shifts the hips (or tips the trunk) by the
 * least amount that brings the centre onto the bearing soles' hull.
 *
 * Use it only on request or for a physical outcome: a reach or a load that
 * would carry the centre off the feet. For a limb held out ahead, the
 * cheaper `AutoMovieMotionHumanTrunk.counterbalance`; for a sustained
 * external force, `leanInto`; when the needed shift is too large, a step
 * (`AutoMovieMotionHumanStep.stance` or `capture`).
 *
 * Two forms. Between two instants (`IKeep`): `by` is the shifted part, the
 * hips when absent, and the shift blends in and out over the phases'
 * default ramps. Over a law's declared physical window (`IKeepWindow`): the
 * window's part, weight and minimum-jerk ramps apply as declared, in action
 * seconds, and a null window keeps nothing. With the hips, the root moves
 * along the heading onto the support's sagittal span; with the trunk, the
 * trunk pitches about the hips. No event, no defaults. Skill and seed change
 * nothing here.
 *
 * Source: the base of support and the centre's projection (Hof, Gazendam
 * and Sinke 2005); the hip strategy of postural control (Horak and Nashner
 * 1986).
 *
 * @param context The occurrence's context.
 * @param props The window: two instants of the phases or a declared window.
 * @returns The part or `base` findings on `by` when the centre lies
 *   more than the shift range, 0.4 m, off the support
 *   at the window's opening, middle or close (fix: step under the load, or
 *   reach less).
 */
export function prepareHumanBalanceKeep<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props:
    | IAutoMovieMotionHumanBalance.IKeep<Instant>
    | IAutoMovieMotionHumanBalance.IKeepWindow,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  if (props.window === null) return { success: true, value: prepareHumanPart({}) };
  const instants: IAutoMovieMotionHumanBalance.IKeep<Instant> | undefined =
    isHumanBalanceKeepBetweenInstants(props) ? props : undefined;
  interface ITiming {
    window: IAutoMovieMotionHumanBalanceWindow;
    influence: IAutoMovieMotionInfluence;
  }
  const timed: ReturnType<typeof readHumanValidation<ITiming>> = readHumanValidation(context, (): ITiming => {
    const window: IAutoMovieMotionHumanBalanceWindow =
      instants === undefined
        ? props.window!
        : {
            start: instants.phases.time(instants.start),
            end: instants.phases.time(instants.end),
            by: instants.by ?? "hips",
            weight: 1,
            ramp: { in: 0, out: 0 },
          };
    const influence: IAutoMovieMotionInfluence =
      instants === undefined
        ? {
            start: window.start,
            end: window.end,
            rise: window.ramp.in,
            fall: window.ramp.out,
            peak: 1,
          }
        : instants.phases.influence({
            start: instants.start,
            end: instants.end,
          });
    return { window, influence };
  });
  if (!timed.success) return timed;
  const { window, influence }: ITiming = timed.value;
  const stance: ReturnType<typeof prepareReadHumanStanceObservation> = prepareReadHumanStanceObservation(context);
  const admitted: Map<number, IAutoMovieMotionHumanPosture> = new Map();
  const warnings: IAutoMovieMotionError[] = [];
  const admitKept: ReturnType<typeof prepareAdmitHumanBalanceKeep> = prepareAdmitHumanBalanceKeep(context, window);
  for (const t of [window.start, (window.start + window.end) / 2, window.end]) {
    if (admitted.has(t)) continue;
    const observed: ReturnType<typeof stance> = stance(t);
    if (!observed.success) return withContactWarnings(observed, { warnings });
    warnings.push(...(observed.warnings ?? []));
    const kept: ReturnType<typeof admitKept> = admitKept(t, observed.value);
    if (!kept.success) return withContactWarnings(kept, { warnings });
    warnings.push(...(kept.warnings ?? []));
    admitted.set(t, observed.value);
  }
  const weigh: (t: number) => number =
    prepareInfluenceKeyWeight(influence);
  // The influence above supplies the ramps. The last key samples the
  // correction just before the cut, including a phase ending at that cut.
  const { phase, weight }: IAutoMovieMotionHumanBalanceWindow = window;
  const grounded: ReturnType<typeof prepareGroundedBalance> =
    prepareGroundedBalance(context.body, window, undefined, (t: number): number => {
      if (phase === undefined) return weight;
      return t === window.end
        ? phase.start < t && t <= phase.end ? weight : 0
        : phase.start <= t && t < phase.end ? weight : 0;
    });
  const keys: IHumanChangeKey[] = [];
  const times: readonly IInfluenceKeyTime[] = influenceKeyTimes(influence, true);
  for (const key of times) {
    const cached: IAutoMovieMotionHumanPosture | undefined = admitted.get(key.time);
    const observed: ReturnType<typeof stance> = cached === undefined
      ? stance(key.time)
      : { success: true, value: cached };
    if (!observed.success) return withContactWarnings(observed, { warnings });
    warnings.push(...(observed.warnings ?? []));
    const beneath: IAutoMovieMotionHumanPosture = observed.value;
    const read: ReturnType<typeof readHumanValidation<IHumanChangeKey>> =
      readHumanValidation(context, (): IHumanChangeKey => {
        context.work?.({
          kind: "solve",
          operation: "humanBalanceShift",
          command: "AutoMovieMotionHumanBalance.keep",
        });
        const settled: IAutoMovieMotionHumanPosture = grounded(
          beneath,
          key.time,
          (): IAutoMovieMotionHumanPosture => beneath,
        );
        return {
          ...key,
          beneath,
          changed: prepareMixHumanPosture(beneath, settled)(weigh(key.time)),
        };
      }, key.time);
    if (!read.success) return withContactWarnings(read, { warnings });
    keys.push(read.value);
  }
  return withContactWarnings(readHumanValidation(context, (): IAutoMovieMotionHumanPreparedPart => prepareHumanPart({
    tracks: prepareHumanChange(context, keys, influence.start, influence.end),
  }), influence.start), { warnings });
}
