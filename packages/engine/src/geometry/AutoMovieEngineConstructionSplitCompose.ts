import type {
  IAutoMovieResult,
  IAutoMovieConstructionSkinCut,
  IAutoMovieConstructionSplit,
  IAutoMovieConstructionSplitCompose,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { basisConstructionSplitCompose } from "../internal/construction-split/basisConstructionSplitCompose";
import { cutConstructionSplitCompose } from "../internal/construction-split/cutConstructionSplitCompose";
import { deriveConstructionSplitCompose } from "../internal/construction-split/deriveConstructionSplitCompose";
import { planeConstructionSplitCompose } from "../internal/construction-split/planeConstructionSplitCompose";

/**
 * What a split derives from its declared planes
 * (`IAutoMovieConstructionSplit.ICut`, `ICompose`): a child's rail as its skin
 * cut by planes written in a named frame, and from a composed end the forks on
 * the host's ring, the seam planes and every child's rail.
 */
export namespace AutoMovieEngineConstructionSplitCompose {
  /**
   * A section's frame as a basis: its planar origin and axes, the third axis `v
   * x u` signed out of the host or into the child.
   *
   * @param frame The section's frame, mm.
   * @param sign The sign that turns `v x u` to the third axis.
   * @returns The basis, or null when the frame's axes span no plane.
   */
  export function basis(
    frame: IAutoMovieConstructionSplitCompose.IBasisFrame,
    sign: 1 | -1,
  ): IAutoMovieConstructionSplitCompose.IBasis | null {
    return basisConstructionSplitCompose(frame, sign);
  }

  /**
   * A declared plane in kernel coordinates: metres in its frame to mm, its
   * normal made unit; null for a zero normal.
   */
  export function plane(
    declared: IAutoMovieConstructionSplit.IPlane,
    frame: IAutoMovieConstructionSplitCompose.IBasis | null,
  ): IAutoMovieConstructionSkinCut.IPlane | null {
    return planeConstructionSplitCompose(declared, frame);
  }

  /**
   * A child's declared rail (`IAutoMovieConstructionSplit.ICut`), or the
   * refusal.
   *
   * @param declared The cut.
   * @param host The host end section's frame.
   * @param child The child.
   * @param samples Phases at which the cut is admitted, the band's columns.
   * @returns The cut, or the refusal naming the child.
   */
  export function cut(
    declared: IAutoMovieConstructionSplit.ICut,
    host: IAutoMovieConstructionSplitCompose.IBasis,
    child: IAutoMovieConstructionSplitCompose.IChild,
    samples: number,
  ): IAutoMovieResult<IAutoMovieConstructionSkinCut.ICut, IAutoMovieGeometryError, null> {
    return cutConstructionSplitCompose(declared, host, child, samples);
  }

  /**
   * Derive a composed end (`IAutoMovieConstructionSplit.ICompose`), or the
   * refusal.
   *
   * Each child's section is its skin cut by the end plane; the composition
   * gives each pair's forks and seam plane
   * (`AutoMovieEngineConstructionComposedEnd`). Seam `j`'s host phases are the
   * two crossings of its plane with the host's end ring, `a` where the ring
   * passes to the lower children's side and `b` where it returns, moved by
   * whole turns so that each seam encloses the one before. Each child's rail is
   * its skin cut by the end plane and its seam planes, each moved along the
   * child's axis by its rail distance.
   *
   * @param input The declaration, the host's ring and frame, the children and
   *   the band's columns.
   * @returns The derived members, or the refusal.
   */
  export function derive(
    input: IAutoMovieConstructionSplitCompose.IDeriveInput,
  ): IAutoMovieResult<IAutoMovieConstructionSplitCompose.IDerived, IAutoMovieGeometryError, null> {
    return deriveConstructionSplitCompose(input);
  }
}
