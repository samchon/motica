import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IWardrobePropParams } from "../apparel/hands/IWardrobePropParams";
import type { IWardrobeFootClock } from "./IWardrobeFootClock";
import { prepareWardrobeFoot } from "./prepareWardrobeFoot";

/** Read the natural clock of an admitted exchange. */
export function measureWardrobeFoot(
  context: IAutoMovieMotionHumanActionContext<IWardrobePropParams>,
  side: AutoMovieHumanSide,
  hand: AutoMovieHumanSide,
  remove: boolean,
): IAutoMovieResult<IWardrobeFootClock, IAutoMovieMotionError, null> {
  const prepared = prepareWardrobeFoot(
    context,
    side,
    hand,
    remove,
  );
  if (!prepared.success) return prepared;
  return { ...prepared, value: prepared.value.clock };
}
