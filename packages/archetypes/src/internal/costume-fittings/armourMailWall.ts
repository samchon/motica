import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeDensity } from "../../core/AutoMovieArchetypeDensity";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { ARMOUR_PROFILE_TORSO } from "./ARMOUR_PROFILE_TORSO";
import { refuseArmourProfile } from "./refuseArmourProfile";

/**
 * The shirt's torso/neck/side coverage is shared with torsoArmourCells. A
 * fitted shell grows by the wall on both sides of its breadth and depth, so
 * it must stay inside the record's whole box.
 */
export function armourMailWall(
  size: IAutoMovieVector3,
  record: IAutoMovieVector3,
  mass: number,
  fitted: boolean,
): AutoMovieArchetype.IAdmission<number> {
  const breadth: number = fitted
    ? size.x
    : size.x * ARMOUR_PROFILE_TORSO.breadthShare;
  const depth: number = size.z;
  const widthRate: number = fitted ? 2 : 0;
  const depthRate: number = fitted ? 0 : -2;
  const frontHeight: number =
    size.y * (1 - ARMOUR_PROFILE_TORSO.neckBreadthShare * ARMOUR_PROFILE_TORSO.neckHeightShare);
  const sideHeight: number =
    size.y * (1 - ARMOUR_PROFILE_TORSO.sleeveHeightShare);
  const a: number = 2 * breadth * frontHeight + 2 * sideHeight * depth;
  const b: number = 2 * widthRate * frontHeight + 2 * sideHeight * depthRate;
  const volume: number = mass / AutoMovieArchetypeDensity.STEEL;
  // A negative discriminant leaves the mass no wall at this coverage.
  const discriminant: number = a * a + 4 * b * volume;
  const wall: number | null =
    discriminant < 0 ? null : (2 * volume) / (a + Math.sqrt(discriminant));
  if (
    wall === null ||
    wall <= 0 ||
    (!fitted && 2 * wall >= Math.min(breadth, depth)) ||
    (fitted &&
      (breadth + 2 * wall >= record.x || depth + 2 * wall >= record.z))
  )
    return refuseArmourProfile(
      "mail",
      "the record mass at the declared steel density cannot fit this shirt's torso with a positive cavity inside the record's spread and depth",
    );
  return { success: true, value: wall };
}
