import { AutoMovieEngineConstructionSplitBand } from "@automovie/engine";
import type { IAutoMovieConstructionBandProfile } from "@automovie/interface";

import type { IHumanEyelidMarginShelfParams } from "./IHumanEyelidMarginShelfParams";

/**
 * Build C2 cross-band tarsal margin shelf profiles for the upper and lower
 * eyelids between the actual lateral and medial canthal band clocks.
 *
 * Basis: `Derived` angular window alignment from projected canthal clocks
 * combined with `Source` free-margin thickness (`Hykin & Bron 1992` via
 * `Zhu et al. 2022`) and `ESTIMATE` cross-band bevel squareness and canthal
 * taper span.
 *
 * Differential-geometric rationale:
 * - A plain G2 quintic port band between the vertical head skin and the
 *   posterior globe-hugging orbital pocket chamfers the ciliary corner smoothly
 *   across the band.
 * - On a recessed orbital port (`recess: true`), positive band-profile offset
 *   moves along the outward band normal away from the eyeball. Applying a
 *   bounded positive interior knot at band share `t = 0.28`
 *   (`depth = +(marginThickness * shelfSquareness)` in metres) squares the
 *   anterior ciliary edge outward into a distinct ~2 mm tarsal margin shelf
 *   without altering the host or pocket 2-jets and with guaranteed positive
 *   clearance from the globe (zero offset at the posterior border `t = 1`).
 * - Both windows vanish smoothly by quintic smoothstep over `canthalFadeRad`
 *   before reaching the medial and lateral canthal clocks.
 * - The same sin-squared envelope as deriveHumanEyelidPocketLoop narrows the
 *   platform towards the canthi. Apply the projected tarsal fraction to
 *   the two prescribed depths, preserving the measured mid-lid thickness.
 *   Adjacent point windows sum to one between their clocks because their
 *   opposite quintic smoothsteps are complementary.
 */
export function humanEyelidMarginShelfProfiles(
  shelf: IHumanEyelidMarginShelfParams,
  lateralClockRad: number,
  medialClockRad: number,
  scale: number,
  tarsal: readonly [number, number][],
): IAutoMovieConstructionBandProfile[] {
  if (shelf.upperMarginThicknessMm < 0 || shelf.lowerMarginThicknessMm < 0)
    throw new Error("eyelid margin shelf thickness must be non-negative");
  if (shelf.shelfSquareness < 0 || shelf.shelfSquareness > 0.25)
    throw new Error("eyelid margin shelfSquareness must lie in [0, 0.25]");
  if (!(shelf.canthalFadeRad > 0))
    throw new Error("eyelid margin canthalFadeRad must be positive");
  if (shelf.shelfSquareness === 0) return [];

  const turn: number = 2 * Math.PI;
  function wrap(angle: number): number {
    return ((angle % turn) + turn) % turn;
  }

  const cLat: number = wrap(lateralClockRad);
  const cMed: number = wrap(medialClockRad);
  const lowerSpan: number = wrap(cMed - cLat);
  const upperSpan: number = turn - lowerSpan;

  const profiles: IAutoMovieConstructionBandProfile[] = [];
  function addProfile(
    startAngle: number,
    spanAngle: number,
    marginThicknessMm: number,
  ): void {
    if (!(marginThicknessMm > 0)) return;
    const fade: number = Math.min(shelf.canthalFadeRad, spanAngle * 0.4);
    const innerStart: number = startAngle + fade;
    const innerEnd: number = startAngle + spanAngle - fade;
    if (!(innerEnd >= innerStart && fade > 0)) return;
    const depthMetres: number =
      (marginThicknessMm * scale * shelf.shelfSquareness) / 1000;
    profiles.push({
      knots: [
        [0.28, depthMetres],
        [0.62, depthMetres * 0.35],
      ],
      start: innerStart,
      end: innerEnd,
      transition: fade,
    });
  }

  // Upper eyelid arc runs from medial canthus through clock 0 to lateral canthus.
  addProfile(cMed, upperSpan, shelf.upperMarginThicknessMm);
  // Lower eyelid arc runs from lateral canthus through clock pi to medial canthus.
  addProfile(cLat, lowerSpan, shelf.lowerMarginThicknessMm);
  const step: number = turn / tarsal.length;
  const columns: IAutoMovieConstructionBandProfile[] = [];
  for (const [clock, fraction] of tarsal) {
    for (const profile of profiles) {
      const w: number =
        fraction * AutoMovieEngineConstructionSplitBand.weight(clock, profile);
      if (w === 0) continue;
      columns.push({
        start: clock,
        end: clock,
        transition: step,
        knots: profile.knots.map(
          ([t, depth]: [number, number]): [number, number] => [t, w * depth],
        ),
      });
    }
  }
  return columns;
}
