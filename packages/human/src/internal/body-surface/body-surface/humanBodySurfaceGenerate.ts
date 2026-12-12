import type {
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanBodySurface,
  IAutoMovieResult,
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import { humanLoftMeshNormals } from "../../loft-sampling/loft-mesh/humanLoftMeshNormals";
import { humanBodySurfaceContactHeld } from "../body-surface-contact/humanBodySurfaceContactHeld";
import { humanBodySurfaceNormals } from "../body-surface-normals/humanBodySurfaceNormals";
import { humanBodySurfaceNormalsRingBlend } from "../body-surface-normals/humanBodySurfaceNormalsRingBlend";
import { humanBodySurfacePolesDomed } from "../body-surface-poles/humanBodySurfacePolesDomed";
import { humanBodySurfaceMesh } from "./humanBodySurfaceMesh";
import type { IHumanBodySurfaceMesh } from "./IHumanBodySurfaceMesh";

/**
 * Loft the whole calibrated body.
 *
 * @param calibration Shared chain coefficients, events and poles.
 */
export function humanBodySurfaceGenerate(
  calibration: IAutoMovieHumanBodyCalibration,
  details: IAutoMovieHumanBodySurface.GenerateDetails = [],
): IAutoMovieResult<IAutoMovieHumanBodySurface.IOutput, IAutoMovieSolidMesh.IError> {
  const built: ReturnType<typeof humanBodySurfaceMesh> =
    humanBodySurfaceMesh(calibration, details);
  const { context, contacts, domes, construction }: IHumanBodySurfaceMesh =
    built.value;
  const errors: IAutoMovieSolidMesh.IError[] = built.success ? [] : [...built.errors];
  const warnings: IAutoMovieSolidMesh.IError[] = [...(built.warnings ?? [])];
  const faces: number[] = humanLoftMeshNormals(context.mesh);
  const normals: ReturnType<typeof humanBodySurfaceNormals> = humanBodySurfaceNormals(calibration, context.coordinates, faces);
  if (normals.warnings !== undefined) warnings.push(...normals.warnings);
  if (!normals.success) errors.push(...normals.errors);
  const value: IAutoMovieHumanBodySurface.IOutput = {
    mesh: context.mesh,
    construction,
    rims: context.rims,
    normals: humanBodySurfacePolesDomed(
      domes,
      humanBodySurfaceContactHeld(
        contacts.pinned,
        faces,
        humanBodySurfaceNormalsRingBlend(
          calibration,
          context.coordinates,
          context.mesh.indices,
          normals.value,
        ),
      ),
    ),
    // Vertices the cut and the tuck added after lofting have no loft
    // coordinates of their own.
    coordinates: [
      ...context.coordinates,
      ...new Array<number>(
        context.mesh.positions.length - context.coordinates.length,
      ).fill(Infinity),
    ],
  };
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };
}
