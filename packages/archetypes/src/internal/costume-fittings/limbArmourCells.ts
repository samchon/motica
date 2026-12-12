import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { UP } from "../world-axes/UP";
import { ZERO } from "../world-axes/ZERO";
import { ARMOUR_PALM_SHARE } from "./ARMOUR_PALM_SHARE";
import type { IArmourProfileCell } from "./IArmourProfileCell";
import type { IArmourProfileProfile } from "./IArmourProfileProfile";
import { boxArmourCell } from "./boxArmourCell";
import { minimumDistanceArmourCell } from "./minimumDistanceArmourCell";
import { radialArmourCell } from "./radialArmourCell";

/**
 * Hollow forearm/shank guards and a cuff with a coarse mitten/thumb defense.
 *
 * A hand's sole radius input is its cuff's forearm radius, not an invented palm
 * or thumb measurement. The hand regions use explicit coarse envelope fractions
 * and the palm's share of the hand; their proportions are not specimen-exact
 * anatomy.
 * Unfitted elliptical guards/cuffs share one inner scale, retaining a minimum
 * authored normal gauge instead of claiming uniform specimen thickness.
 */
export function limbArmourCells(
  profile: IArmourProfileProfile,
): readonly IArmourProfileCell[] {
  const cells: IArmourProfileCell[] = [];
  const prepared: (IArmourProfileCell | undefined)[] = [];
  const rx: number = profile.outer.x / 2;
  const rz: number = profile.outer.z / 2;
  const half: number = profile.outer.y / 2;
  const t: number = profile.wall;
  const cavity: number | undefined = profile.fitted
    ? profile.inner.x / 2
    : undefined;
  const count: number = 16;
  // A gauntlet's cuff is the third at its wrist end, +Y up the arm.
  const bottom: number = profile.kind === "gauntlet" ? half / 3 : -half;
  const prefix: string = profile.kind === "gauntlet" ? "cuff" : "guard";
  const centre: IAutoMovieVector3 = ZERO;
  const lattice: (readonly IAutoMovieVector3[])[] = [];
  for (
    let canonical: number = 0;
    canonical < (profile.fitted ? 1 : count / 2);
    canonical++
  ) {
    const a: number = (2 * Math.PI * canonical) / count;
    const b: number = (2 * Math.PI * (canonical + 1)) / count;
    lattice[canonical] = [
      point(a, bottom),
      point(a, half),
      point(b, half),
      point(b, bottom),
    ];
  }
  const minimum: number | undefined = profile.fitted
    ? undefined
    : minimumDistanceArmourCell(lattice, centre);
  for (let index: number = 0; index < count; index++) {
    const canonical: number = profile.fitted ? 0 : index % (count / 2);
    const rotation: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(UP)(
        (-360 * (index - canonical)) / count,
      );
    if (prepared[canonical] === undefined) {
      const cell: IArmourProfileCell = radialArmourCell(
        prefix,
        lattice[canonical]!,
        centre,
        t,
        cavity,
        "axis",
        minimum,
      );
      prepared[canonical] = {
        ...cell,
        prepared: AutoMovieArchetypeConvexCell.of(cell.points),
      };
    }
    cells.push({
      ...prepared[canonical]!,
      id: `${prefix}-${index}`,
      rotation,
    });
  }
  if (profile.kind === "gauntlet") {
    // The hand runs from the cuff down to the fingertips at -Y, the palm's
    // breadth across Z with the thumb on +Z, as a hand lies at rest; the
    // walls are symmetric across X, the back and the palm, so one shape fits
    // either hand. The fingers part from the back of the hand at the palm's
    // share of the length and ride their own bones, as does the thumb.
    const knuckle: number = half - 2 * half * ARMOUR_PALM_SHARE;
    hand("hand", undefined, -rx, rx, knuckle, half / 3, -rz, rz / 2, false);
    hand("fingers", "MiddleProximal", -rx, rx, -half, knuckle, -rz, rz / 2, true);
    hand("thumb", "ThumbProximal", -rx / 2, rx / 2, -half / 3, half / 3, rz / 2, rz, true);
  }
  return cells;

  /**
   * Exact named outer ellipse; quadrants retain the original measured extrema.
   */
  function point(angleValue: number, y: number): IAutoMovieVector3 {
    return { x: rx * Math.cos(angleValue), y, z: rz * Math.sin(angleValue) };
  }

  /**
   * Four disjoint rectangular walls round a box open toward the cuff, closed
   * at its -Y end by a fifth for a tip, riding a bone of their own or the
   * piece's.
   */
  function hand(
    id: string,
    bone: AutoMovieArchetypeArmour.SegmentBone | undefined,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    tip: boolean,
  ): void {
    const walls: IArmourProfileCell[] = [
      boxArmourCell(
        `${id}-front`,
        { x: x0, y: y0, z: z1 - t },
        { x: x1, y: y1, z: z1 },
      ),
      boxArmourCell(
        `${id}-back`,
        { x: x0, y: y0, z: z0 },
        { x: x1, y: y1, z: z0 + t },
      ),
      boxArmourCell(
        `${id}-left`,
        { x: x0, y: y0, z: z0 + t },
        { x: x0 + t, y: y1, z: z1 - t },
      ),
      boxArmourCell(
        `${id}-right`,
        { x: x1 - t, y: y0, z: z0 + t },
        { x: x1, y: y1, z: z1 - t },
      ),
    ];
    if (tip)
      walls.push(
        boxArmourCell(
          `${id}-tip`,
          { x: x0 + t, y: y0, z: z0 + t },
          { x: x1 - t, y: y0 + t, z: z1 - t },
        ),
      );
    for (const wall of walls)
      cells.push(bone === undefined ? wall : { ...wall, bone });
  }
}
