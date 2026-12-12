import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanBodySurfaceNormals,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_BODY_SURFACE_NORMALS_AGREE } from "../internal/body-surface/body-surface-normals/HUMAN_BODY_SURFACE_NORMALS_AGREE";
import { HUMAN_BODY_SURFACE_NORMALS_BLEND } from "../internal/body-surface/body-surface-normals/HUMAN_BODY_SURFACE_NORMALS_BLEND";
import { HUMAN_BODY_SURFACE_NORMALS_FOLD } from "../internal/body-surface/body-surface-normals/HUMAN_BODY_SURFACE_NORMALS_FOLD";
import { HUMAN_BODY_SURFACE_NORMALS_PASSES } from "../internal/body-surface/body-surface-normals/HUMAN_BODY_SURFACE_NORMALS_PASSES";
import { HUMAN_BODY_SURFACE_NORMALS_STEP } from "../internal/body-surface/body-surface-normals/HUMAN_BODY_SURFACE_NORMALS_STEP";
import { humanBodySurfaceNormals } from "../internal/body-surface/body-surface-normals/humanBodySurfaceNormals";
import { humanBodySurfaceNormalsPlace } from "../internal/body-surface/body-surface-normals/humanBodySurfaceNormalsPlace";
import { humanBodySurfaceNormalsRingBlend } from "../internal/body-surface/body-surface-normals/humanBodySurfaceNormalsRingBlend";
import { humanBodySurfaceNormalsStationJet } from "../internal/body-surface/body-surface-normals/humanBodySurfaceNormalsStationJet";

/**
 * The skin's normals: each vertex's station jet and the blend of the normals of
 * rings shared between chains.
 */
export namespace AutoMovieHumanBodySurfaceNormals {
  /**
   * Shading normals from the lofted surface itself.
   *
   * The mesh joins equal phases of consecutive stations, and where a chain's
   * correspondence slides along its sections (5 to 7 mm per 0.8 mm of station
   * beside the outer eye corners) or a child's own ring meets the ring it
   * inherits by a zipper, the triangles cut across the curved surface. Their
   * area-weighted normals then turn by several degrees from one band to the
   * next, which shaded as lines along the head rings and round the hips
   * although the surface those rings lie on is smooth (profiled in fixed
   * planes, its slope is continuous to 0.1 mm). Every regular vertex with loft
   * coordinates takes the analytic normal when the original physical jets are
   * available. Otherwise its actual phase derivative and the existing
   * {@link STEP} mm station difference give `dS/dt x dS/ds`, oriented with the
   * mesh normal. Retained cap geometry needs Point0 only, so vertices outside
   * the principal physical2 domain keep their triangle normals without
   * inventing missing derivatives. A vertex without coordinates, or whose two
   * normals differ by more than {@link AGREE} degrees (a pinch bridge or a pole
   * apex, where the mesh is the surface), keeps the mesh normal.
   */
  export function surfaceNormals(
    calibration: IAutoMovieHumanBodyCalibration,
    coordinates: readonly number[],
    mesh: number[],
  ): IAutoMovieResult<number[], IAutoMovieGeometryError> {
    return humanBodySurfaceNormals(calibration, coordinates, mesh);
  }

  /**
   * Shading normals blended across the event rings.
   *
   * Parent and child are fitted on their own and meet at a shared ring with one
   * tangent plane but not one curvature, so each
   * side's surface normals turn at their own rate and the ring shades as a line
   * under raking light: across the face at the 1543.2 mm ring under the nose
   * and at the 1595.5 mm ring beside the eyes, in clay as in colour, although
   * the normals there agree with the local surface to 1.7 degrees. Every vertex
   * within {@link BLEND} mm of station from one of its chain's event rings
   * therefore averages its normal with its mesh neighbours' over {@link PASSES}
   * passes, fully at the ring and fading to nothing at the band's edge, so the
   * turn spreads over the band on both sides. A neighbour whose normal differs
   * by more than {@link FOLD} degrees is left out: the contacts' real folds (the
   * axillae, the crotch, the webs, the auricle's rims) keep their shading.
   * Positions are not moved.
   */
  export function ringBlend(
    calibration: IAutoMovieHumanBodyCalibration,
    coordinates: readonly number[],
    indices: readonly number[],
    normals: number[],
  ): number[] {
    return humanBodySurfaceNormalsRingBlend(
      calibration,
      coordinates,
      indices,
      normals,
    );
  }

  /** Station half-width of the normal blend across an event ring, mm. */
  export const BLEND = HUMAN_BODY_SURFACE_NORMALS_BLEND;

  /** Averaging passes of the ring blend. */
  export const PASSES = HUMAN_BODY_SURFACE_NORMALS_PASSES;

  /** Largest normal difference a blended neighbour may have, degrees. */
  export const FOLD = HUMAN_BODY_SURFACE_NORMALS_FOLD;

  /** Station step of the surface normals' station derivative, mm. */
  export const STEP = HUMAN_BODY_SURFACE_NORMALS_STEP;

  /** Largest angle between the surface and mesh normals still replaced, degrees. */
  export const AGREE = HUMAN_BODY_SURFACE_NORMALS_AGREE;

  /** Sections at a station and STEP mm to either side, clamped into the chain. */
  export function stationJet(
    target: IAutoMovieLoftChain,
    s: number,
  ): IAutoMovieResult<IAutoMovieHumanBodySurfaceNormals.IStationJet, IAutoMovieGeometryError, null> {
    return humanBodySurfaceNormalsStationJet(target, s);
  }

  /** World point of a phase on a sampled station. */
  export function place(
    target: IAutoMovieLoftChain,
    sample: IAutoMovieHumanBodySurfaceNormals.IStationSample,
    t: number,
  ): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    return humanBodySurfaceNormalsPlace(target, sample, t);
  }
}
