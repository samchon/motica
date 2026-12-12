import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { IBoatBladeAngles } from "./IBoatBladeAngles";

/** Absolute dip angles of the blade's corners about a horizontal oarlock. */
export function anglesBoatBlade(
  pivot: number,
  outboard: number,
  root: number,
  half: number,
  clearance: number,
): IBoatBladeAngles {
  // At working depth the upper root corner is the highest submerged corner.
  const working: number = -Math.asin(pivot / Math.hypot(root, half)) - Math.atan2(half, root);
  const tipRadius: number = Math.hypot(outboard, half);
  const crest: number = Math.atan2(half, outboard);
  function angle(height: number): number {
    return (Math.asin((height - pivot) / tipRadius) + crest) / AutoMovieArchetypeUnits.DEGREE;
  }
  return { working: working / AutoMovieArchetypeUnits.DEGREE, touch: angle(0), clear: angle(clearance) };
}
