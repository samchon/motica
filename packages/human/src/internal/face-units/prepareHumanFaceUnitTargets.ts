import type { IAutoMovieMeshMorphTarget } from "@automovie/interface";

import { carryHumanFaceUnits } from "./carryHumanFaceUnits";
import type { IHumanFaceUnitsFollowers } from "./IHumanFaceUnitsFollowers";
import type { IHumanFaceUnitsRegion } from "./IHumanFaceUnitsRegion";

/**
 * Carry MakeHuman's 52 `faceunits01` and 15 `visemes02` targets from HM08 onto
 * a prepared skin's face (#5089) through the region bound to it
 * (`prepareHumanFaceUnitRegion`): each target's shifts are carried through the
 * binding (`carryHumanFaceUnits`), and the lining follows its lips' rims
 * (`followHumanMouthRims`).
 *
 * @param region HM08's region bound to the face.
 * @param followers The lining's vertices following the rims
 *   (`followHumanMouthRims`).
 * @param coincident The first coincident vertex of each skin vertex.
 * @param shape Stores a target of the skin from its shifts
 *   (`prepareHumanSkinTargetShape`).
 * @param keep Which targets to carry, by name; all when omitted.
 * @returns The carried targets, named by their sources.
 */
export function prepareHumanFaceUnitTargets(
  region: IHumanFaceUnitsRegion,
  followers: IHumanFaceUnitsFollowers,
  coincident: Int32Array,
  shape: (
    shift: Float64Array,
    moved: readonly number[],
  ) => { indices: number[]; positions: number[]; normals: number[] },
  keep?: (name: string) => boolean,
): IAutoMovieMeshMorphTarget[] {
  return carryHumanFaceUnits(
    region.units,
    region.subdivision,
    region.binding,
    followers,
    region.spline,
    coincident,
    shape,
    keep,
  );
}
