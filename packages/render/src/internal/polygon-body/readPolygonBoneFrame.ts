import type { IAutoMovieHumanBonePlacement } from "@automovie/interface";
import { Vector3 } from "three";

import type { IHumanPolygonActorFrame } from "./IHumanPolygonActorFrame";
import { admitPolygonRotation } from "./admitPolygonRotation";

/**
 * Copy one source joint frame for arithmetic without mutating the evaluated
 * pose.
 */
export function readPolygonBoneFrame(
  placement: IAutoMovieHumanBonePlacement,
): IHumanPolygonActorFrame {
  const { position, rotation } = placement;
  return {
    position: new Vector3(position.x, position.y, position.z),
    rotation: admitPolygonRotation(rotation.x, rotation.y, rotation.z, rotation.w, placement.bone),
  };
}
