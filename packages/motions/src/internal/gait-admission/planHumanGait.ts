import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanWalkGait,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { entry as humanSupportCarryEntry } from "../carrier-support/human-support-carry/entry";
import { on as humanSupportCarryOn } from "../carrier-support/human-support-carry/on";
import { board as humanSupportFrameBoard } from "../carrier-support/human-support-frame/board";
import { prepareAt } from "../carrier-support/human-support-frame/prepareAt";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type { IHumanWalkCarrier } from "../walking-terrain/IHumanWalkCarrier";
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
  let carrier: IHumanWalkCarrier | undefined;
  if (support !== undefined) {
    const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, support);
    if (!binding.success) return binding;
    const reader: IAutoMovieMotionHumanPropReader = binding.value;
    const opening: ReturnType<ReturnType<typeof prepareAt>> = prepareAt(
      context,
      { kind: "prop", subject: support },
      (t: number): IAutoMovieResult.ISuccess<IAutoMovieRigidTransform, IAutoMovieMotionError> =>
        ({ success: true, value: reader.frame(t) }),
    )(context.offset);
    if (!opening.success) return { ...opening, value: null };
    carrier = { reader, frame: opening.value };
  }
  const read: IAutoMovieResult<ReturnType<typeof walkLevelSupport>, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): ReturnType<typeof walkLevelSupport> => walkLevelSupport(
      carrier === undefined ? context : { ...context, entry: humanSupportCarryEntry(context, carrier.frame) },
      carrier,
      (given: typeof context): ReturnType<typeof walkLocomote> => walkLocomote(given, props.gait, lead, drill),
    ));
  if (!read.success) return read;
  const planned: ReturnType<typeof walkLevelSupport> = read.value;
  if (carrier === undefined) return planned;
  if (!planned.success) {
    const entered: boolean = context.entry.supports.some(({ support: contact }: typeof context.entry.supports[number]): boolean =>
      contact.kind === "prop" && contact.subject === support);
    return !entered || planned.value === null
      ? planned
      : { ...planned, value: humanSupportCarryOn(context.offset, planned.value, carrier.reader, carrier.frame) };
  }
  const board: ReturnType<typeof humanSupportFrameBoard> = humanSupportFrameBoard(
    context,
    carrier.reader.prop.subject,
    Math.sqrt(
      props.gait.froude *
        AutoMovieEngineGravity.STANDARD *
        context.body.measure.hipHeight,
    ),
    carrier.frame.velocity,
  );
  if (!board.success) return withContactWarnings(board, planned);
  return withContactWarnings({ success: true, value: humanSupportCarryOn(context.offset, planned.value, carrier.reader, carrier.frame) }, planned, board);
}
