import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieMotionHumanTabletop } from "@automovie/interface";

import type { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { humanTabletopPick } from "./humanTabletopPick";
import { humanTabletopPut } from "./humanTabletopPut";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Lay cards at given places and attitudes, such as revealing them face up.
 * Parameter chain: The chain the laying continues.
 * Parameter params: The cards and each one's place.
 * Returns: The chain after the cards are laid.
 * When cards and places differ in number.
 */
export function humanTabletopLay(
  chain: AutoMovieMotionHumanChain,
  params: IAutoMovieMotionHumanTabletop.ILay,
): IAutoMovieResult<AutoMovieMotionHumanChain, IAutoMovieMotionError, AutoMovieMotionHumanChain> {
  if (params.cards.length !== params.places.length)
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "places",
      value: params.places.length,
      feasible: {
        kind: "range",
        minimum: params.cards.length,
        maximum: params.cards.length,
        unit: "",
      },
      reason: "each laid card needs exactly one place",
      fix: "give one place per card",
    }), value: chain };
  const hand: IAutoMovieMotionHumanTabletop.ILay["hand"] =
    params.hand ?? "right";
  const value: AutoMovieMotionHumanChain = params.cards.reduce(
    (
      next: AutoMovieMotionHumanChain,
      card: string,
      i: number,
    ): AutoMovieMotionHumanChain =>
      humanTabletopPut(humanTabletopPick(next, { prop: card, handle: "grip", hand, lift: 0.04 }), {
        prop: card,
        to: params.places[i]!.at,
        rotation: params.places[i]!.rotation,
        hand,
      }),
    chain,
  );
  return { success: true, value };
}
