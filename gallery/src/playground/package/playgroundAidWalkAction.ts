import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionHumanAidWalk,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";

/**
 * Read the one opening action that owns a placed aid's native route.
 * Both the site player and the example source use the same action.
 *
 * @param object The placed aid.
 * @param performers The composition's performers.
 * An aid without an authored route stays at its placement.
 */
export function playgroundAidWalkAction(
  object: IPlaygroundComposition.IObject,
  performers: readonly IPlaygroundComposition.IPerformer[],
): IAutoMovieResult<IAutoMovieMotionHumanAidWalk | undefined, IAutoMovieConstraintError, null> {
  const aid: IPlaygroundComposition.IAidWalk | undefined = object.aidWalk;
  if (aid === undefined) return { success: true, value: undefined };
  const action: IPlaygroundComposition.IAction | undefined = performers.find(
    ({ subject }: IPlaygroundComposition.IPerformer): boolean =>
      subject === aid.subject,
  )?.actions[0];
  if (
    action?.name !== "aidWalk" ||
    action.params.prop !== object.subject ||
    action.sync !== undefined ||
    action.until !== undefined
  )
    return PlaygroundConstraintRefusal.unavailable(
      object.subject,
      "aidWalk.subject",
      aid.subject,
      `The performer for ${object.subject} must open with its aidWalk action.`,
      "Start the named performer with this aid without a sync or cut.",
    );
  return {
    success: true,
    value: action.params as unknown as IAutoMovieMotionHumanAidWalk,
  };
}
