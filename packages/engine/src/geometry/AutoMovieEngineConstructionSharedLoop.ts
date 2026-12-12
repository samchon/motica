import type {
  IAutoMovieConstructionJoin,
  IAutoMovieConstructionSharedLoop,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { createConstructionSharedLoop } from "../internal/solid-construction/createConstructionSharedLoop";

/**
 * A mixed join's record as the kernel's join input: the declared loop of
 * `IAutoMovieConstructionJoin.loop` turned into the shared contact, its width
 * laws and its sides, in millimetres.
 *
 * The loop is read through the port curve's one owner
 * (`AutoMovieEngineConstructionPortCurve.curve`): the ellipse on the host
 * face's chart with its per-column shares joined by the periodic cubic, with
 * two exact clock derivatives. `AutoMovieEngineSolidSharedCurve` maps it
 * through the host and drops its foot on the part;
 * `AutoMovieEngineConstructionWidths` reads each width at the curve's points,
 * the fold's turn among them; the result is what
 * `AutoMovieEngineSolidBody.merge` takes as a join whose curve is supplied, so
 * the rails, the blend, the trims and the faces are the traced join's own.
 */
export namespace AutoMovieEngineConstructionSharedLoop {
  /**
   * Prepare a mixed join's kernel input.
   *
   * @param node The join, with its `loop`.
   * @param part The part's face.
   * @param host The host's atlas.
   * @param face The atlas face the loop lies on, `seed.hostFace`'s.
   * @returns The input, or the refusal.
   */
  export function create(
    node: IAutoMovieConstructionJoin,
    part: IAutoMovieSolidSurface,
    host: IAutoMovieSolidAtlas,
    face: number,
  ): IAutoMovieConstructionSharedLoop.IResult {
    return createConstructionSharedLoop(node, part, host, face);
  }
}
