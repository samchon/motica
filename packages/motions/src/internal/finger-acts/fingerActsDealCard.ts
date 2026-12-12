import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanFingerActs } from "../../handling/AutoMovieMotionHumanFingerActs";
import { placePiece } from "./placePiece";

/**
 * Lay one already pinched playing card at its dealt position.
 */
export function fingerActsDealCard(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanFingerActs.IPiecePlacement>,
): ReturnType<typeof placePiece> {
  return placePiece(context, "dealCard", "cardLanded", "cardDealt");
}
