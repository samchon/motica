import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieSolidBody } from "@automovie/interface";

import { solidBodyMergeAtlas } from "../internal/solid-body/solidBodyMergeAtlas";
import { solidBodyMergeKept } from "../internal/solid-body/solidBodyMergeKept";
import { solidBodyMergeMerge } from "../internal/solid-body/solidBodyMergeMerge";

/** Existing transactional body assembly and frozen host snapshots. */
export namespace AutoMovieEngineSolidBodyMerge {
  /**
   * The body as an atlas of its faces, leaving one out (the part of a merge
   * that is already a face).
   *
   * @param body The body.
   * @param without A face index to leave out, or -1.
   * @returns The atlas and the body index of each atlas face.
   */
  export function atlas(
    body: IAutoMovieSolidBody.IBody,
    without: number = -1,
  ): IAutoMovieSolidBody.IAtlasResult {
    return solidBodyMergeAtlas(body, without);
  }

  /**
   * Merge or cut a part into the body.
   *
   * @param body The body; its faces, cycles and mesh grow in place.
   * @param input The merge.
   * @returns The blend or null with observed diagnostics. Returned rail/trim
   *   failures restore face count, copied cycles and mesh populations; thrown
   *   callbacks are not caught or rolled back.
   */
  export function merge(
    body: IAutoMovieSolidBody.IBody,
    input: IAutoMovieSolidBody.IMerge,
  ): IAutoMovieResult<IAutoMovieSolidBody.IMerged, IAutoMovieGeometryError> {
    return solidBodyMergeMerge(body, input);
  }

  /**
   * Whether a chart point lies in a face's kept region: on the kept side of
   * every cycle.
   *
   * @param face The face.
   * @param u Its `u`.
   * @param v Its `v`.
   * @returns True when kept.
   */
  export function kept(
    face: IAutoMovieSolidBody.IFace,
    u: number,
    v: number,
  ): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
    return solidBodyMergeKept(face, u, v);
  }
}
