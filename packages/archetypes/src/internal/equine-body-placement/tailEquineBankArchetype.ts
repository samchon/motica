import type { IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetypeEquineBank } from "../../animals/AutoMovieArchetypeEquineBank";
import type { IQuadrupedTailBar } from "../quadruped-anatomy/IQuadrupedTailBar";
import { readQuadrupedTailBars } from "../quadruped-anatomy/readQuadrupedTailBars";

/**
 * The rigid tail of a neutral model: the lower of its dock and its far end,
 * its caudal bars lying on one line from the dock out, and their radius.
 */
export function tailEquineBankArchetype(parts: readonly IAutoMovieModelPart[]): AutoMovieArchetypeEquineBank.ITail {
  const bars: IQuadrupedTailBar[] | undefined = readQuadrupedTailBars(parts)?.(parts);
  if (bars === undefined)
    throw new RangeError("A bank slide needs the model's tail bars");
  const dock: IQuadrupedTailBar = bars[0]!;
  const last: IQuadrupedTailBar = bars[bars.length - 1]!;
  return {
    end: last.tip.y < dock.base.y ? last.tip : dock.base,
    radius: dock.radius,
  };
}
