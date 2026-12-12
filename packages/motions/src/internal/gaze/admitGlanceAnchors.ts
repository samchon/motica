import type { IAutoMovieMotionError, IAutoMovieMotionHumanConversation, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** Every anchor is nonempty and names one turn. */
export function admitGlanceAnchors(
  turns: readonly IAutoMovieMotionHumanConversation.ITurn[],
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const anchors: readonly string[] = turns.flatMap(
    (turn: IAutoMovieMotionHumanConversation.ITurn): string[] =>
      turn.anchor === undefined ? [] : [turn.anchor],
  );
  const refused: string | undefined = anchors.find(
    (anchor: string, i: number): boolean =>
      anchor.length === 0 || anchors.indexOf(anchor) !== i,
  );
  if (refused !== undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "turns.anchor",
      value: refused,
      reason:
        "a turn anchor must be nonempty and unique within the conversation",
      fix: "give this turn a distinct anchor",
    });
  return { success: true, value: undefined };
}
