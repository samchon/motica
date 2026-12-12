import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { preparePlanHumanRoute } from "../locomotion/preparePlanHumanRoute";
import { WALK_LANDING_EVENT } from "../walk-step-schedule/WALK_LANDING_EVENT";

/**
 * Measure a route before the act's phases are laid out: how long the body
 * takes to walk or run it in whole steps from the entry stance, and how many
 * steps it takes.
 */
export function baseRoute(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRouteMeasure,
): IAutoMovieResult<IAutoMovieMotionHumanBase.IRouted, IAutoMovieMotionError, IAutoMovieMotionHumanBase.IRouted | null> {
  const prepared: IAutoMovieResult<ReturnType<ReturnType<typeof preparePlanHumanRoute>>, IAutoMovieMotionError, null> = readHumanValidation(context, () => preparePlanHumanRoute(
    context,
    props,
  )(0, (first: number): number => first));
  if (!prepared.success) return prepared;
  const routed: ReturnType<ReturnType<typeof preparePlanHumanRoute>> = prepared.value;
  if (!routed.success && routed.value === null) return { ...routed, value: null };
  const walks: readonly IHumanPlan[] = routed.value!.map(({ plan }): IHumanPlan => plan);
  const last: IHumanPlan = walks.at(-1)!;
  const before: number = walks
    .slice(0, -1)
    .reduce(
      (sum: number, walk: IHumanPlan): number =>
        sum + walk.end,
      0,
    );
  const footfall: number | undefined = last.events.find(
    (event: IAutoMovieMotionEvent): boolean =>
      event.name === "lastFootfall",
  )?.time;
  const value: IAutoMovieMotionHumanBase.IRouted = {
    duration: before + last.end,
    steps: walks.reduce(
      (sum: number, walk: IHumanPlan): number =>
        sum +
        walk.events.filter(
          (
            event: IAutoMovieMotionEvent,
          ): boolean => WALK_LANDING_EVENT.test(event.name),
        ).length,
      0,
    ),
    lastFootfall: before + (footfall ?? last.end),
    ...(walks.length > 1
      ? {
          legs: walks.map(
            (walk: IHumanPlan): number => walk.end,
          ),
        }
      : {}),
  };
  return { ...routed, value };
}
