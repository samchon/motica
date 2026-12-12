import type {
  IAutoMovieResult,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidHost,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { solidIntersectionTraceAtlas } from "../internal/solid-trace/solidIntersectionTraceAtlas";
import { solidIntersectionTraceBeyond } from "../internal/solid-trace/solidIntersectionTraceBeyond";
import { solidIntersectionTraceCreate } from "../internal/solid-trace/solidIntersectionTraceCreate";

/**
 * Existing trace orchestration and public host/domain adapters behind the
 * original API.
 */
export namespace AutoMovieEngineSolidIntersectionTrace {
  /**
   * Trace the closed curve from its seed.
   *
   * @param input The two surfaces, the seed, the parameter and the trace's
   *   limits.
   * @param walkSteps Original public first-walk step multiplier, unchanged at
   *   64.
   * @param walkPoints Original public reference-point multiplier, unchanged at
   *   4.
   * @param closingSteps Original public secant trial limit, unchanged at 6.
   * @returns The curve and its diagnostics.
   */
  export function create(
    input: IAutoMovieSolidIntersection.IInput,
    walkSteps: number,
    walkPoints: number,
    closingSteps: number,
  ): IAutoMovieSolidIntersection.IResult {
    return solidIntersectionTraceCreate(
      input,
      walkSteps,
      walkPoints,
      closingSteps,
    );
  }

  /**
   * Where a surface's `u` lies past its declared domain, if it does.
   *
   * @param surface The surface.
   * @param u Its first chart parameter.
   * @returns A description with the numbers, or null inside the domain or
   *   without one.
   */
  export function beyond(
    surface: IAutoMovieSolidSurface,
    u: number,
  ): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
    return solidIntersectionTraceBeyond(surface, u);
  }

  /**
   * A host as an atlas: itself, or a single surface as the atlas of one face
   * whose region is all of its chart.
   *
   * @param host The host.
   * @returns The atlas.
   */
  export function atlas(
    host: IAutoMovieSolidHost.IInput,
  ): IAutoMovieSolidAtlas {
    return solidIntersectionTraceAtlas(host);
  }
}
