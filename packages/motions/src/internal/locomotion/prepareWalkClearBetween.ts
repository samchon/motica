import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareHumanObstacleBlocking,
} from "../object-obstacles/prepareHumanObstacleBlocking";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Refuses a place to stand by a person when something solid lies between the
 * two: a walker escorting, following or meeting someone ends on their side of
 * a wall, not across it.
 * @param context The action's context.
 * @returns The check of a place the walker would stand at and of the place the
 * person is at, world metres.
 * A `reach` refusal on `path` naming the obstacle
 * between them.
 */
export function prepareWalkClearBetween(
  context: IAutoMovieMotionHumanActionContext<object>,
): (place: IAutoMovieVector3, person: IAutoMovieVector3) => IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const obstacles: readonly IAutoMovieMotionHumanObstacle[] =
    context.obstacles();
  const need: IAutoMovieMotionHumanObstacle.INeed = {
    breadth: context.body.measure.chestBreadth,
    height: context.body.measure.stature,
  };
  const blocking: ReturnType<typeof prepareHumanObstacleBlocking> =
    prepareHumanObstacleBlocking(obstacles, need);
  return (place: IAutoMovieVector3, person: IAutoMovieVector3): IAutoMovieResult<undefined, IAutoMovieMotionError, null> => {
    const block: IAutoMovieMotionHumanObstacle.IBlock | null = blocking(
      place,
      person,
    );
    if (block !== null)
      return humanValidationFailure(context, [{
        kind: "reach",
        axis: "path",
        value: block.subject,
        feasible: null,
        reason: `${block.subject} stands between the place to stop at and the person, ${block.distance.toFixed(2)} m from that place`,
        fix: "stop on the person's own side of it: name another side of them or another gap",
      }], 0, place);
    return { success: true, value: undefined };
  };
}
