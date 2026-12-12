import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieMotionHumanTabletop } from "@automovie/interface";

import type { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { humanTabletopPick } from "./humanTabletopPick";
import { humanTabletopPut } from "./humanTabletopPut";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Deal cards from the top of the deck round the seats, face down.
 * Parameter chain: The chain the deal continues.
 * Parameter params: The cards in dealing order, the seats and the hand.
 * Returns: The chain after the deal.
 * When no seat is named; the placement refuses a seat
 * beyond the arm with its distance.
 */
export function humanTabletopDeal(
  chain: AutoMovieMotionHumanChain,
  params: IAutoMovieMotionHumanTabletop.IDeal,
): IAutoMovieResult<AutoMovieMotionHumanChain, IAutoMovieMotionError, AutoMovieMotionHumanChain> {
  if (params.seats.length === 0)
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "seats",
      value: 0,
      feasible: null,
      reason: "a deal needs at least one seat",
      fix: "name each seat's place",
    }), value: chain };
  const hand: IAutoMovieMotionHumanTabletop.IDeal["hand"] =
    params.hand ?? "right";
  const value: AutoMovieMotionHumanChain = params.cards.reduce(
    (
      next: AutoMovieMotionHumanChain,
      card: string,
      i: number,
    ): AutoMovieMotionHumanChain =>
      humanTabletopPut(humanTabletopPick(next, { prop: card, handle: "grip", hand, lift: 0.04 }), {
        prop: card,
        to: params.seats[i % params.seats.length]!,
        hand,
      }),
    chain,
  );
  return { success: true, value };
}
