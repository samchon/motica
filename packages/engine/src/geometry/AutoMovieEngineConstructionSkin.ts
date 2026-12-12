import type {
  IAutoMovieConstructionRealization,
  IAutoMovieConstructionState,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidBody,
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import { closeConstructionSkin } from "../internal/construction-skin/closeConstructionSkin";
import { meshConstructionSkin } from "../internal/construction-skin/meshConstructionSkin";

/**
 * A realized construction's skin: every face's open end that its chain closes
 * in a pole closed by a fan to the pole, and the body's mesh returned in the
 * tree's metres with its owners as face names. An end with neither a pole nor a
 * shared ring stays open.
 */
export namespace AutoMovieEngineConstructionSkin {
  /**
   * Close the pole ends.
   *
   * @param body The drawn body; its mesh receives the fans.
   * @param state The walk's chains and their surfaces.
   * @param open Each face's open ends, as `AutoMovieEngineSolidBody.draw` returns
   *   them.
   */
  export function close(
    body: IAutoMovieSolidBody.IBody,
    state: IAutoMovieConstructionState.IState,
    open: readonly (readonly IAutoMovieSolidMesh.IOpen[])[],
  ): IAutoMovieResult<IAutoMovieSolidBody.IBody, IAutoMovieGeometryError> {
    return closeConstructionSkin(body, state, open);
  }

  /**
   * The body's mesh in metres.
   *
   * @param body The drawn body.
   * @returns The skin: positions in metres, coordinates in the faces' charts,
   *   owners as face names.
   */
  export function mesh(
    body: IAutoMovieSolidBody.IBody,
  ): IAutoMovieConstructionRealization.IMesh {
    return meshConstructionSkin(body);
  }
}
