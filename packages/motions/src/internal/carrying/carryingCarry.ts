import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanStep,
} from "../../authoring/index";
import type { AutoMovieMotionHumanCarrying } from "../../carrying/AutoMovieMotionHumanCarrying";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { INTERRUPTS } from "./INTERRUPTS";
import type { Instant } from "./Instant";
import { WORLD } from "./WORLD";

/**
 * Walk with a box or serve a level tray already in both hands.
 */
export function carryingCarry(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanCarrying.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { type, prop, leftSite, rightSite, to, arrival, speed }: AutoMovieMotionHumanCarrying.IParams =
    context.params;
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!entered.success) return entered;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, prop);
  if (!bound.success) return bound;
  const planned: ReturnType<typeof AutoMovieMotionHumanStep.prepareLocomote> = AutoMovieMotionHumanStep.prepareLocomote(context, {
    mode: "walk",
    path: [to],
    ...(speed === undefined ? {} : { speed }),
  });
  if (planned.value === null) return noHumanMotionValue(planned);
  const walk: NonNullable<typeof planned.value> = planned.value;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<Instant>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "travel", length: walk.end, fixed: true, event: false }],
      names: { end: "arrive" },
    });
  if (!clock.success) return { ...clock, errors: [...(planned.success ? [] : planned.errors), ...clock.errors], warnings: [...(planned.warnings ?? []), ...(clock.warnings ?? [])] };
  const phases: IAutoMovieMotionHumanPhases<Instant> = clock.value;
  const placed: ReturnType<typeof walk.place> = walk.place({
    phases,
    start: "start",
    end: "end",
  });
  const warnings: readonly IAutoMovieMotionError[] = [...(planned.warnings ?? []), ...(clock.warnings ?? []), ...(placed.warnings ?? [])];
  const support: typeof placed = planned.success
    ? { ...placed, warnings }
    : { ...planned, warnings, value: placed.value, errors: [
      ...planned.errors, ...(placed.success ? [] : placed.errors),
    ] };
  return prepareHumanSupportedAction(context, phases, support, (
    base: IAutoMovieMotionHumanPreparedPart,
  ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
    const carried: ReturnType<typeof AutoMovieMotionHumanCustody.share<Instant>> =
      AutoMovieMotionHumanCustody.share<Instant>(
        AutoMovieMotionHumanAuthoring.over(context, [base]),
        {
          phases,
          prop,
          frame: WORLD,
          holders: [
            { side: "left", site: leftSite },
            { side: "right", site: rightSite },
          ],
          path: [
            {
              time: "start",
              pose: bound.value.frame(context.entry.time),
            },
            { time: "end", pose: arrival },
          ],
          orientation: type === "tray" ? "upright" : "hand",
          recourse: [],
        },
      );
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [carried],
      interrupts: INTERRUPTS,
    });
  });
}
