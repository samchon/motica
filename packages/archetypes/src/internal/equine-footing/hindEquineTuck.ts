import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedLimbPrepared } from "../quadruped-anatomy/IQuadrupedLimbPrepared";
import { prepareQuadrupedLimb } from "../quadruped-anatomy/prepareQuadrupedLimb";
import { requireStockArchetype } from "../seeded-parameters/requireStockArchetype";
import { EQUINE_TUCK_SHORTENING } from "./EQUINE_TUCK_SHORTENING";
import type { EquineTuckTuck } from "./EquineTuckTuck";
import { prepareEquineTuck } from "./prepareEquineTuck";

/**
 * One hind's tuck: the hock fold at which the hind's greatest reach, hip to
 * hoof, is its standing length less `EQUINE_TUCK_SHORTENING` of the height at
 * the withers.
 * @param chain The hind's neutral joint points.
 * @param withers The height at the withers, metres.
 * @returns The tuck reader.
 */
export function hindEquineTuck(
  chain: readonly IAutoMovieVector3[],
  withers: number,
): EquineTuckTuck {
  const limb: IQuadrupedLimbPrepared = requireStockArchetype(prepareQuadrupedLimb(chain, false, undefined, {
    archetype: "horse", path: "$input.animal.hind",
  }));
  const target: number =
    Math.hypot(
      chain[4]!.x - chain[0]!.x,
      chain[4]!.y - chain[0]!.y,
      chain[4]!.z - chain[0]!.z,
    ) -
    EQUINE_TUCK_SHORTENING * withers;
  let low: number = 0;
  let high: number = 180;
  for (let k: number = 0; k < 48; k++) {
    const middle: number = (low + high) / 2;
    if (limb.range(middle).maximum > target) low = middle;
    else high = middle;
  }
  return prepareEquineTuck(chain, low, false);
}
