import type { IAutoMovieVector3 } from "@automovie/interface";

import { ARMOUR_PROFILE_TORSO } from "./ARMOUR_PROFILE_TORSO";
import type { IArmourProfileCell } from "./IArmourProfileCell";
import type { IArmourProfileProfile } from "./IArmourProfileProfile";
import { boxArmourCell } from "./boxArmourCell";

/**
 * Open torso walls, a mail shirt's without its sleeves.
 *
 * Neck/arm openings and the sleeve course use thirds and sixths as explicit
 * coarse authoring topology, not measurements of a historical neckline or body.
 * The record's spread, height and depth remain independent extrema.
 */
export function torsoArmourCells(
  profile: IArmourProfileProfile,
): readonly IArmourProfileCell[] {
  const cells: IArmourProfileCell[] = [];
  const t: number = profile.wall;
  const width: number =
    profile.kind === "mail" && !profile.fitted
      ? profile.record.x * ARMOUR_PROFILE_TORSO.breadthShare
      : profile.outer.x;
  const height: number = profile.outer.y;
  const depth: number = profile.outer.z;
  const x: number = width / 2;
  const y: number = height / 2;
  const z: number = depth / 2;
  const neck: number = (width * ARMOUR_PROFILE_TORSO.neckBreadthShare) / 2;
  const shoulder: number = y - height * ARMOUR_PROFILE_TORSO.neckHeightShare;
  const armpit: number = y - height * ARMOUR_PROFILE_TORSO.sleeveHeightShare;
  for (const side of [-1, 1] as const) {
    const lowZ: number = side === -1 ? -z : z - t;
    const highZ: number = side === -1 ? -z + t : z;
    panel(
      `${side === -1 ? "back" : "front"}-body`,
      -x,
      x,
      -y,
      shoulder,
      lowZ,
      highZ,
    );
    for (const shoulderSide of [-1, 1] as const)
      panel(
        `${side === -1 ? "back" : "front"}-shoulder-${shoulderSide}`,
        shoulderSide === -1 ? -x : neck,
        shoulderSide === -1 ? -neck : x,
        shoulder,
        y,
        lowZ,
        highZ,
      );
    panel(
      `side-${side}`,
      side === -1 ? -x : x - t,
      side === -1 ? -x + t : x,
      -y,
      armpit,
      -z + t,
      z - t,
    );
  }
  // A shirt's sleeves are left out: one rigid shell on the chest cannot move
  // them with the arms.
  return cells;

  /**
   * Interval bounds are the shared definition of rendered and physical walls.
   */
  function panel(
    id: string,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
  ): void {
    const low: IAutoMovieVector3 = { x: x0, y: y0, z: z0 };
    const high: IAutoMovieVector3 = { x: x1, y: y1, z: z1 };
    cells.push(boxArmourCell(id, low, high));
  }
}
