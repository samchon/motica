import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanScene,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { BITE } from "./BITE";
import { readBoardSite } from "./readBoardSite";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/** Refuse an edge that does not bite the snow at a film second. */
export function admitEdge(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanScene.ISnowboardRide>,
  board: IAutoMovieMotionHumanPropReader,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const { edge, edgeAt, snow }: IAutoMovieMotionHumanScene.ISnowboardRide = context.params;
  const t: number = context.offset + edgeAt;
  const other: IAutoMovieMotionHumanScene.ISnowboardRide["edge"] =
    edge === "leftEdge" ? "rightEdge" : "leftEdge";
  const chosen: ReturnType<typeof readBoardSite> = readBoardSite(context, board, edge, edgeAt);
  const opposite: ReturnType<typeof readBoardSite> = readBoardSite(context, board, other, edgeAt);
  if (!chosen.success || !opposite.success)
    return withContactWarnings({
      success: false,
      value: null,
      errors: [...(chosen.success ? [] : chosen.errors), ...(opposite.success ? [] : opposite.errors)],
    }, chosen, opposite);
  const biting: typeof chosen.value = chosen.value;
  const free: typeof opposite.value = opposite.value;
  if (
    biting === undefined ||
    free === undefined ||
    biting.position.y >= free.position.y ||
    Math.abs(biting.position.y - snow) > BITE
  )
    return withContactWarnings(humanValidationFailure(context, [{
      kind: "affordance",
      axis: "edge",
      value: edge,
      reason:
        biting === undefined || free === undefined
          ? `${board.prop.subject} has no ${edge} and ${other}`
          : `at ${t.toFixed(3)} s the board's ${edge} is ${AutoMovieEngineVector3.distance(
              biting.position,
              { ...biting.position, y: snow },
            ).toFixed(
              3,
            )} m from the snow and ${biting.position.y < free.position.y ? "below" : "not below"} its ${other}`,
      fix: "roll the board's authored trajectory onto that edge on the snow plane at that second, or choose the other edge",
    }], edgeAt, biting?.position), chosen, opposite);
  return withContactWarnings({ success: true, value: undefined }, chosen, opposite);
}
