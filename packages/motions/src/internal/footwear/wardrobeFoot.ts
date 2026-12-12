import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IWardrobePropParams } from "../apparel/hands/IWardrobePropParams";
import type { IWardrobeFootClock } from "./IWardrobeFootClock";
import { prepareWardrobeFoot } from "./prepareWardrobeFoot";

/**
 * Stage seated shoe or sock transfer with the working foot at the floor and
 * the other grounded.
 *
 * The seat and opposite foot carry the body while the working foot passes
 * into or out of the footwear on the floor ahead of it, toes first, and the
 * spine leans to it (`wardrobeFootPassage`); the hand slides the footwear in
 * under the foot or out beside it and holds it by the side of its heel counter
 * while the foot passes, beside the heel and outside the shin. The five
 * distinct phases recorded in the seated shoe study include
 * raising a leg and inserting the foot (Miyadera and Furuta 2019, J Phys Ther
 * Sci 31:387, Table 2, https://pmc.ncbi.nlm.nih.gov/articles/PMC6451954/). The
 * slow hand phase here is an authored stage timing.
 * Parameter context: The live entry and held or worn footwear.
 * Parameter side: The foot that enters or leaves the footwear.
 * Parameter hand: The hand that holds the prop.
 * Parameter remove: Whether to take it off instead of putting it on.
 * Parameter clock: The optional placed opening, clear and end, in seconds.
 * Returns: A seated performance with an actual aperture crossing and custody
 * transfer.
 * For a failed seat, reach, identity or fit.
 */
export function wardrobeFoot(
  context: IAutoMovieMotionHumanActionContext<IWardrobePropParams>,
  side: AutoMovieHumanSide,
  hand: AutoMovieHumanSide,
  remove: boolean,
  clock?: IWardrobeFootClock,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const prepared = prepareWardrobeFoot(context, side, hand, remove, clock);
  if (!prepared.success) return prepared;
  const shown = prepared.value.certify();
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(prepared.warnings ?? []),
    ...(shown.warnings ?? []),
  ];
  const findings: { warnings?: typeof warnings } = warnings.length === 0 ? {} : { warnings };
  return shown.success
    ? { ...shown, ...findings, value: shown.value() }
    : { ...shown, ...findings };
}
