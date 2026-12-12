import type { IAutoMovieMeshMorphTarget } from "@automovie/interface";
import type * as THREE from "three";

import { PosedSkinnedMesh } from "../skeletal-pose/PosedSkinnedMesh";

/**
 * Attach one morph region of a bound skinned part as a child mesh that draws
 * as the part does: the part's material and blend method, its skeleton and
 * bind matrix, its visibility, and the drivers of the region's own targets.
 *
 * The child is unnamed and carries no identity, so inspection paths, picks and
 * identities read it as the part, and it keeps the identity local transform,
 * so its world matrix stays the part's. Expressions and `applyPose` find its
 * targets by name when they traverse the model. It is flagged for
 * {@link isMorphRegionMesh}, so collision collection reads it with its part and
 * a material swap of the part reaches it.
 */
export function attachMorphRegionMesh(
  part: PosedSkinnedMesh,
  geometry: THREE.BufferGeometry,
  driven: readonly Pick<IAutoMovieMeshMorphTarget, "name" | "driver">[],
): PosedSkinnedMesh {
  const region: PosedSkinnedMesh = new PosedSkinnedMesh(
    geometry,
    part.material,
    part.method,
  );
  region.visible = part.visible;
  region.userData.automovieMorphRegion = true;
  if (driven.length !== 0)
    region.userData.automovieMorphTargetDrivers = driven;
  part.add(region);
  region.updateMatrixWorld(true);
  region.bind(part.skeleton, part.bindMatrix);
  return region;
}
