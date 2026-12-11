import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
} from "@automovie/interface";

import { entry as humanSupportCarryEntry } from "../carrier-support/human-support-carry/entry";
import { on as humanSupportCarryOn } from "../carrier-support/human-support-carry/on";
import { board as humanSupportFrameBoard } from "../carrier-support/human-support-frame/board";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { walkLevelSupport } from "../walking-terrain/walkLevelSupport";
import { walkLocomote } from "../walking-terrain/walkLocomote";

/**
 * A whole walk or run in a gait, at the level its entry stands on and carried
 * by the support it is on.
 * @param context The occurrence, its entry and the route parameters.
 * @param props The gait and optional support.
 * @param lead The requested first swing foot.
 * @returns The plan, with its foot events and contact windows.
 */
export function planHumanGait(
  context: IAutoMovieMotionHumanActionContext<
    Omit<IAutoMovieMotionHumanWalkParams, "pace">
  >,
  props: IAutoMovieMotionHumanStep.IGait<IAutoMovieMotionHumanWalkGait>,
  lead?: AutoMovieHumanSide,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const support: string | undefined = props.on?.prop;
  const read = readHumanValidation(context, () => walkLevelSupport(
    support === undefined ? context : { ...context, entry: humanSupportCarryEntry(context, support) },
    support,
    (given) => walkLocomote(given, props.gait, lead),
  ));
  if (!read.success) return read;
  const planned = read.value;
  if (support === undefined) return planned;
  if (!planned.success) {
    const entered = context.entry.supports.some(({ support: contact }) =>
      contact.kind === "prop" && contact.subject === support);
    return !entered || planned.value === null
      ? planned
      : { ...planned, value: humanSupportCarryOn(context, planned.value, support) };
  }
  const board: ReturnType<typeof humanSupportFrameBoard> = humanSupportFrameBoard(
    context,
    support,
    Math.sqrt(
      props.gait.froude *
        AutoMovieEngineGravity.STANDARD *
        context.body.measure.hipHeight,
    ),
  );
  if (!board.success) return { ...board, ...(planned.warnings === undefined ? {} : { warnings: planned.warnings }) };
  return { ...planned, value: humanSupportCarryOn(context, planned.value, support) };
}
