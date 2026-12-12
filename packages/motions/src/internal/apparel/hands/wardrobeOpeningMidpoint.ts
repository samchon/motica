import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { wardrobeAffordanceFrame } from "./wardrobeAffordanceFrame";
import { wardrobeFinding } from "./wardrobeFinding";

/**
 * A true aperture's middle rather than its lower-edge origin.
 */
export function wardrobeOpeningMidpoint(
  aperture: IAutoMovieAffordance,
): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  if (
    aperture.height === undefined ||
    aperture.width === undefined ||
    aperture.height <= 0 ||
    aperture.width <= 0
  )
    return refuseHumanMotion(wardrobeFinding(
      "opening",
      aperture.id,
      "the slot supplies no positive opening dimensions",
    ));
  const frame: IAutoMovieRigidTransform = wardrobeAffordanceFrame(aperture);
  const value = AutoMovieEngineRigidTransform.prepareCompose(frame)({
    position: { x: 0, y: aperture.height / 2, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  });
  return { success: true, value };
}
