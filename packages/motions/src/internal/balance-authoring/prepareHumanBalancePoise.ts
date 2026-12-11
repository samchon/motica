import { AutoMovieEngineIllinois } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
  IAutoMovieResult,
  IAutoMovieRootSearch,
} from "@automovie/interface";

import { HUMAN_BALANCE_POISE_BUDGET } from "./HUMAN_BALANCE_POISE_BUDGET";
import { HUMAN_BALANCE_POISE_TOLERANCE } from "./HUMAN_BALANCE_POISE_TOLERANCE";
import type { IHumanBalancePoiseSample } from "./IHumanBalancePoiseSample";
import { prepareHumanBalancePoiseSample } from "./prepareHumanBalancePoiseSample";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Find the posture whose centre of mass lies over a support point.
 *
 * The family's centre must move monotonically along the search axis.
 * Uses Illinois regula falsi (Dowell and Jarratt 1971).
 *
 * @returns The balanced posture or the findings that prevented the fit.
 */
export function prepareHumanBalancePoise(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBalance.IPoise,
): IAutoMovieResult<IAutoMovieMotionHumanBalance.IPoised, IAutoMovieMotionError, null> {
  const sample: (ratio: number) => IHumanBalancePoiseSample = prepareHumanBalancePoiseSample(
    context,
    props,
  );
  const atStart: ReturnType<typeof readHumanValidation<IHumanBalancePoiseSample>> = readHumanValidation(context, (): IHumanBalancePoiseSample => sample(0));
  if (!atStart.success) return atStart;
  const first: IHumanBalancePoiseSample = atStart.value;
  if (first.distance === 0) return { success: true, value: { share: first.share, posture: first.posture } };
  // The engine's Illinois search (Dowell and Jarratt 1971) stops on the
  // residual, a tenth of a millimetre along the axis here, or after a fixed
  // budget, so the result depends only on the family. Each reading solves a
  // posture; the latest one is kept so the root's posture is not solved again,
  // and the open end, already solved above, is read back.
  let latest: IHumanBalancePoiseSample = first;
  const search: ReturnType<typeof readHumanValidation<IAutoMovieRootSearch>> = readHumanValidation(context, (): IAutoMovieRootSearch => AutoMovieEngineIllinois.search(
    (ratio: number): number =>
      Object.is(ratio, 0) ? first.distance : (latest = sample(ratio)).distance,
    0,
    1,
    HUMAN_BALANCE_POISE_TOLERANCE,
    HUMAN_BALANCE_POISE_BUDGET,
  ));
  if (!search.success) return search;
  const found: IAutoMovieRootSearch = search.value;
  const argument: IAutoMovieRootSearch["value"] = found.value;
  if (!found.success && typeof argument !== "number" && argument.type === "bracket")
    return refuseHumanMotion({
      kind: "base",
      axis: "posture",
      value: null,
      source: found.errors[0],
      reason: `the centre of mass lies ${first.distance > 0 ? "past" : "short of"} the point at both ends of the family`,
      fix: "widen the family or move the point between its ends",
    }, context.offset);
  const trial: IHumanBalancePoiseSample =
    !found.success || Object.is(argument, latest.share) ? latest : first;
  if (!found.success || typeof argument !== "number" || Math.abs(trial.distance) > HUMAN_BALANCE_POISE_TOLERANCE)
    return refuseHumanMotion({
      kind: "base",
      axis: "posture",
      value: trial.distance,
      ...(found.success ? {} : { source: found.errors[0] }),
      reason: "the posture family did not settle with its centre of mass over the point",
      fix: "supply a continuous posture family that crosses the point",
    }, context.offset);
  return { success: true, value: { share: trial.share, posture: trial.posture } };
}
