import type {
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftContract,
  IAutoMovieResult,
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import { humanBodySurfaceSolidsDraw } from "../internal/body-surface/body-surface-solids/humanBodySurfaceSolidsDraw";
import { humanBodySurfaceSolidsNames } from "../internal/body-surface/body-surface-solids/humanBodySurfaceSolidsNames";

/**
 * The skin of the solids: every chain a merge or diff names, and every face of
 * a published body (`IAutoMovieHumanBodyCalibration.bodies`, merges onto merged
 * hosts), drawn by the solid tessellation (`AutoMovieEngineSolidMesh`) into the
 * body's mesh with the body's loft coordinates.
 *
 * Each merge's seam is drawn first (its two rails, one vertex per column, and
 * its blend chain's rows between them); then each host and part chain once as a
 * face on its own grid, the bisection stations of the body's chord tolerance
 * (`AutoMovieHumanLoftStations.bisect`) and its own uniform phases, trimmed by
 * every rail that lies on it. A face's end that an event owns (a contact ring
 * of the ring loft, today's neck on a new trunk) keeps that ring: the face
 * stops a station short and its edge is bridged to the ring's shared vertices
 * (`AutoMovieEngineSolidMeshTessellate.bridge`), so the two tessellations meet watertight. A
 * face's end left open by its trims closes on the chain's pole by a fan, the
 * apex's phase Infinity as for every pole of the body. Every other vertex carries
 * `[chain, station, phase]` on the chain that evaluated it, the blend's on its
 * blend chain, so the normals, the binding and the chart read them as they read
 * any lofted vertex. Triangle groups are `<chain>/solid`.
 *
 * Each chain must carry its jets (`AutoMovieEngineLoftJet.carries`): the view
 * operator's chains and the blend chains do. A merge naming a chain without
 * them, or a face end left open without a pole, is one diagnostic and the merge
 * or the end is left out.
 */
export namespace AutoMovieHumanBodySurfaceSolids {
  /**
   * The chains the solids draw.
   *
   * @param calibration The calibration.
   * @returns Their names.
   */
  export function names(
    calibration: IAutoMovieHumanBodyCalibration,
  ): Set<string> {
    return humanBodySurfaceSolidsNames(calibration);
  }

  /**
   * Draw every merge's seam and faces into the body's mesh.
   *
   * @param context The body's surface context.
   * @param calibration The calibration.
   * @returns Every broken premise.
   */
  export function draw(
    context: IAutoMovieHumanSurfaceContext,
    calibration: IAutoMovieHumanBodyCalibration,
  ): IAutoMovieResult<IAutoMovieLoftContract.IDiagnostic[], IAutoMovieSolidMesh.IError> {
    return humanBodySurfaceSolidsDraw(context, calibration);
  }
}
