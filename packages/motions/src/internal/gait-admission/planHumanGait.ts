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
import type { IWalkDrill } from "../locomotion/IWalkDrill";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * A whole walk or run in a gait, at the level its entry stands on and carried
 * by the support it is on.
 * @param context The occurrence, its entry and the route parameters.
 * @param props The gait and optional support.
 * @param lead The requested first swing foot.
 * @param drill The station and beat track used to choose the drill step.
 * @returns The plan, with its foot events and contact windows.
 */
export function planHumanGait(
  context: IAutoMovieMotionHumanActionContext<
    Omit<IAutoMovieMotionHumanWalkParams, "pace">
  >,
  props: IAutoMovieMotionHumanStep.IGait<IAutoMovieMotionHumanWalkGait>,
  lead?: AutoMovieHumanSide,
  drill?: IWalkDrill,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const support: string | undefined = props.on?.prop;
  const read: IAutoMovieResult<ReturnType<typeof walkLevelSupport>, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): ReturnType<typeof walkLevelSupport> => walkLevelSupport(
      support === undefined ? context : { ...context, entry: humanSupportCarryEntry(context, support) },
      support,
      (given: typeof context): ReturnType<typeof walkLocomote> => walkLocomote(given, props.gait, lead, drill),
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
  if (!board.success) return withContactWarnings(board, planned);
  return withContactWarnings({ success: true, value: humanSupportCarryOn(context, planned.value, support) }, planned, board);
}
