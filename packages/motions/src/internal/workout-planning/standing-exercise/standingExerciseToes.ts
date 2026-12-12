import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanFoot,
} from "@automovie/interface";

import { AutoMovieMotionHumanFoot } from "../../../authoring/AutoMovieMotionHumanFoot";

/**
 * A foot bearing on its toes at its entry place: the entry pose's toe socket
 * with a vertical normal, so the toes stay flat on the floor while the heel
 * rises over them, as a trailing foot stands on its ball at a lunge's bottom.
 *
 * @param context The standing entry.
 * @param side The foot.
 * @returns The support, borne over the whole act.
 */
export function standingExerciseToes(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
): IAutoMovieMotionHumanBase.ISupportContact<string> {
  const toe: IAutoMovieMotionHumanFoot.ISocket = AutoMovieMotionHumanFoot.prepareSockets(
    context,
    { side },
  )().find(({ socket }: IAutoMovieMotionHumanFoot.ISocket): boolean => socket === "toe")!;
  return {
    effector: { type: "foot", side, point: "toe" },
    target: {
      type: "world",
      transform: { position: toe.point, rotation: AutoMovieEngineQuaternion.identity() },
    },
  };
}
