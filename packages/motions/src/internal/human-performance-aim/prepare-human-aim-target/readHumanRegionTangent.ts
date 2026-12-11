import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanBody,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/**
 * The surface frame a tangent offset lays beside a region of a body: the point
 * on the body's curved surface the offset reaches from the region's point, and
 * its outward normal, on the region's bone
 * (`AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfaceOffset`,
 * which mirrors a left region from its right twin). The region's own frame
 * when no tangent is given; a zero tangent lays the region's own point and
 * normal through the same offset.
 * Parameter body: The body the region is on.
 * Parameter region: The region.
 * Parameter tangent: The offset in the region's tangent plane, metres.
 * Returns: The surface frame, bone-local.
 * Refuses `parameter` on `target.tangent` for a region the surface offset does
 * not place (the palms, soles, heels, seat and the digits' tips and pads).
 */
export function readHumanRegionTangent(
  body: Pick<IAutoMovieMotionHumanBody, "skeleton" | "profile" | "surfaces">,
  region: AutoMovieHumanoidRegion,
  tangent: IAutoMovieHumanoidSurfaces.ITangent | undefined,
): IAutoMovieResult<IAutoMovieHumanoidSurfaces.IFrame | undefined, IAutoMovieMotionError, null> {
  const own: IAutoMovieHumanoidSurfaces.IFrame | undefined =
    body.surfaces.regions[region];
  if (tangent === undefined || own === undefined) return { success: true, value: own };
  // A socket's point or a phalanx's line is not a surface an offset is laid
  // across; the engine places only a region defined by a ray exit.
  if (!AutoMovieEngineKinematics.resolveAutoMovieHumanoidSurfaceRayed(region))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "target.tangent",
      value: region,
      reason: `the ${region} is not a surface an offset can be laid across`,
      fix: "aim at the region's own point, or offset across a trunk, head or limb surface",
    });
  return { success: true, value: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfaceOffset(
    body.skeleton,
    body.profile,
    region,
  )(tangent) };
}
