import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { QUADRUPED_LEADED_GAITS } from "./QUADRUPED_LEADED_GAITS";
import type { IQuadrupedStridePlanStride } from "./IQuadrupedStridePlanStride";
import { QUADRUPED_STRIDE_PLAN_LIMBS } from "./QUADRUPED_STRIDE_PLAN_LIMBS";
import { phaseQuadrupedGaitArchetype } from "./phaseQuadrupedGaitArchetype";

/**
 * The turn of the landing pattern at a change of gait or lead: the shift, in
 * strides, added to every landing from the new stride on.
 *
 * A hoof that landed in the stride before lands next at one stride plus the
 * new pattern's phase less the old one's, plus the shift. Its swing in
 * between runs from the old stance's duty to that landing; a steady gait
 * swings for one less its own duty, so the swing may take any span between
 * the two gaits' steady spans of that hoof, and no longer or shorter. Each
 * hoof allows an interval of shifts; the shift nearest zero in the
 * intersection of the four is taken, so a change whose natural pattern
 * already fits is left as it is. Where the four intervals do not meet (the
 * patterns cannot all fit), the middle of the gap between the tightest lower
 * and upper bounds spreads the excess evenly.
 *
 * The description of a gait by each foot's duty factor and the phase of its
 * landing in the stride is Hildebrand's (M. Hildebrand, "Symmetrical gaits of
 * horses", Science 150(3697):701-708, 1965; "Analysis of asymmetrical gaits",
 * Journal of Mammalogy 58(2):131-156, 1977). A change of gait is a change of
 * those phases and duties, and a foot's swing is the stride less its duty, so
 * the swing across a change is bounded by the two gaits' own values.
 * @param species The ride's species and table.
 * @param was The stride before the change.
 * @param will The stride after it.
 * @param before The old gait's timing at the change.
 * @param after The new gait's timing at the change.
 * @returns The shift in strides; zero when nothing changes or a rein-back is
 * involved.
 */
export function shiftQuadrupedGaitChange(
  species: AutoMovieArchetypeQuadruped.ISpecies,
  was: IQuadrupedStridePlanStride,
  will: IQuadrupedStridePlanStride,
  before: AutoMovieArchetypeQuadrupedGait.ITiming,
  after: AutoMovieArchetypeQuadrupedGait.ITiming,
): number {
  if (was.reinBack || will.reinBack) return 0;
  if (
    was.gait === will.gait &&
    (was.lead === will.lead ||
      !QUADRUPED_LEADED_GAITS.includes(will.gait))
  )
    return 0;
  let low: number = -Infinity;
  let high: number = Infinity;
  for (const limb of QUADRUPED_STRIDE_PLAN_LIMBS) {
    const hind: boolean = limb.endsWith("Hind");
    const dutyWas: number = hind
      ? (before.hindDuty ?? before.duty)
      : before.duty;
    const dutyWill: number = hind ? (after.hindDuty ?? after.duty) : after.duty;
    const natural: number =
      1 +
      phaseQuadrupedGaitArchetype(species, will, limb) -
      phaseQuadrupedGaitArchetype(species, was, limb) -
      dutyWas;
    low = Math.max(low, Math.min(1 - dutyWas, 1 - dutyWill) - natural);
    high = Math.min(high, Math.max(1 - dutyWas, 1 - dutyWill) - natural);
  }
  if (low <= 0 && 0 <= high) return 0;
  return low <= high ? (low > 0 ? low : high) : (low + high) / 2;
}
