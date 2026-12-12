import type {
  IAutoMovieInteractionEvent,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanPropFracture,
} from "@automovie/interface";

import type { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import {
  findHumanProp,
} from "../action-placement";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { prepareHumanPropFracture } from "./prepareHumanPropFracture";

/**
 * Stage a model's replacement at a recorded hit on its placed prop.
 *
 * Read the prop's frame only after confirming the hit belongs to it.
 */
export function fractureHumanPerformanceProp<
  Piece extends IAutoMovieMotionHumanObject.IModel,
>(
  performance: Pick<AutoMovieMotionHumanPerformance, "hits" | "prop">,
  state: Pick<IHumanPerformanceState, "props" | "index">,
  request: IAutoMovieMotionHumanPropFracture.IRequest<Piece>,
): ReturnType<typeof prepareHumanPropFracture<Piece>> {
  const placed: boolean = findHumanProp(state, request.subject) !== undefined;
  const subject: string = request.subject;
  if (!placed) return { success: true, value: null };
  const hit: IAutoMovieInteractionEvent | undefined = performance
    .hits(subject)
    .find(
      (event: IAutoMovieInteractionEvent): boolean =>
        event.kind === "hit" && event.id === request.hit,
    );
  return hit === undefined
    ? { success: true, value: null }
    : prepareHumanPropFracture(request, hit, performance.prop(subject));
}
