import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IMaterialBodyContact } from "./IMaterialBodyContact";
import { prepareHumanMaterialContactRegions } from "./prepareHumanMaterialContactRegions";

/**
 * Bind the measured exterior and its finite receiving outline. A read
 * places the selected colliders in the current receiving frame.
 */
export function prepareHumanMaterialContactBody(
  body: IAutoMovieMotionHumanBody,
  names: readonly AutoMovieHumanoidBone[],
  contact: IMaterialBodyContact,
): IAutoMovieResult<
  (bones: IAutoMovieResolvedBones, frame: IAutoMovieRigidTransform) =>
    IAutoMovieMotionHumanContactWindow.IMaterial | undefined,
  IAutoMovieMotionError,
  null
> {
  const regions: ReturnType<typeof prepareHumanMaterialContactRegions> =
    prepareHumanMaterialContactRegions(body, contact);
  return regions.success ? { ...regions, value: regions.value(names) } : regions;
}
