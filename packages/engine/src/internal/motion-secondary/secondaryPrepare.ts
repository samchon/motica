import type { IAutoMovieSecondaryChain } from "@automovie/interface";

import { SECONDARY_STEP } from "../secondary-motion/SECONDARY_STEP";
import { prepareSecondaryChain } from "../secondary-motion/prepareSecondaryChain";

/**
 * Prepare a dangling chain to lag and settle behind its anchor.
 */
export function secondaryPrepare(
  props: IAutoMovieSecondaryChain.IProps,
): IAutoMovieSecondaryChain.IResult {
  return prepareSecondaryChain(props, props.step ?? SECONDARY_STEP);
}
