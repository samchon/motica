import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDressPartner,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { planDressPartner } from "./planDressPartner";

/**
 * Dress another performer: a ring onto a finger, a necklace at the nape, a
 * medal at the chest, a crown on a kneeling partner's head. The dresser's hand
 * carries the held item to the partner's region and lays it there, worn on the
 * bone under the region from its arrival (`AutoMovieMotionHumanCustody.place`,
 * a wear on the partner's site): the grip ends as the wear begins, so custody
 * passes from the hand to the partner's body without a gap or an overlap. The
 * item's `point` (its wear socket) lands on the region, or its origin; an item
 * laid on a region facing up, a crown, is set from above, palm down, and on any
 * other region the palm lays it against the region (the place's own attitude
 * rule). A region beyond the standing arm, a kneeling partner's crown, is
 * reached by the reach's recourse (a hinge at the hips first), so the dresser
 * keeps its standoff. The reach is aimed at the region; the hand stays the
 * named pause before it returns (`planDressPartner`).
 *
 * Events: `stroke` as the item is worn, `relax` as the arm starts back;
 * `stroke` is decisive.
 *
 * Refusals: `participant` on `partner` for the performer itself; the place's
 * refusals of a hand not holding the item, a region the partner lacks and a
 * region out of reach.
 */
export function dressPartner(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanDressPartner>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const planned = planDressPartner(context);
  if (!planned.success) return planned;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...planned.value,
    family: "dressPartner",
    interrupts: {},
  });
  return planned.warnings === undefined
    ? prepared
    : { ...prepared, warnings: [...planned.warnings, ...(prepared.warnings ?? [])] };
}
