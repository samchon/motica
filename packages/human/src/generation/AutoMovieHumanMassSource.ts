import type {
  IAutoMovieHumanMassSource,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanMassSourceRebase } from "../internal/body-anatomy/mass-source/humanMassSourceRebase";
import { humanMassSourceSeed } from "../internal/body-anatomy/mass-source/humanMassSourceSeed";

/**
 * Preserve an actual supported mass source, or prepend only an inward extension
 * while retaining all its old scalar functions and both jets.
 */
export namespace AutoMovieHumanMassSource {
  /**
   * Locate the lower guide's actual exit from the same composite parent.
   *
   * @evidence contracts/common.md#principled-implementation Reads the actual signed guide and axis, then the consumed whole-parent chord at each point; the exiting boundary supplies the host face.
   * @evidence contracts/common.md#clear-and-simple-design Returns one source-owned seed datum or a named unsupported premise, before final solid construction.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not assume the central wall or root-contact owner is the crossing owner, substitute a support maximum, or fabricate a kept face.
   * @evidence contracts/common.md#meaningful-documentation Bounded discovery checks one declared lower guide and cannot certify all phases, global loop count or the final trimmed atlas.
   * @evidence contracts/performance.md#efficient-algorithms Named/critical partitions have eight discovery subdivisions each and one bounded existing Illinois solve; no raw loft is built.
   * @evidence contracts/performance.md#reuse-equivalent-work Reuses the mass original and its retained parent reader; final construction consumes the resulting owner.
   * @evidence contracts/performance.md#bound-retention-and-release-resources The result holds one point/name/station and the synchronous discovery retains no cache or surface.
   */
  export function seed(
    part: IAutoMovieViewPart,
    connection: IAutoMovieHumanMassSource.IConnection,
  ): IAutoMovieResult<IAutoMovieHumanMassSource.ISeed, IAutoMovieGeometryError, null> {
    return humanMassSourceSeed(part, connection);
  }

  /**
   * Keep an original root supported by the same actual parent. Otherwise
   * translate every old knot, including the old start, and prepend only an
   * inward extension. No old inner span is stretched. Values, whole old
   * polynomials, both jets and world placement survive that translation. The
   * added prefix and numerical root support do not certify a final join.
   */
  export function rebase(
    definition: IAutoMovieHumanSourceDefinition,
    connection: IAutoMovieHumanMassSource.IConnection,
  ): IAutoMovieResult<IAutoMovieHumanSourceDefinition, IAutoMovieGeometryError, null> {
    return humanMassSourceRebase(definition, connection);
  }
}
