import type {
  IAutoMovieResult,
  IAutoMovieConstructionComposedEnd,
  IAutoMovieConstructionSkinCut,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { createConstructionComposedEnd } from "../internal/construction-split/createConstructionComposedEnd";
import { sectionConstructionComposedEnd } from "../internal/construction-split/sectionConstructionComposedEnd";

/**
 * An end composed of its children's sections in one plane
 * (`IAutoMovieConstructionSplit.ICompose`): the closed curves the children's
 * skins cut in the plane, laid side by side, with the forks where neighbours
 * cross, the lobes each child keeps on the outline and the seam plane between
 * each pair.
 *
 * In the plane each section is a closed curve read by its child's phase with
 * its tangent. Two neighbours' curves cross in two points, the pair's forks:
 * the composed outline is each curve's arcs outside its neighbours, so a lobe's
 * extremes are the child's own and the valley between two lobes ends in the
 * forks. The pair's seam plane passes through both forks and holds the unit
 * bisector of the two children's axes, so it is a function of both children's
 * frames; its normal points from the lower child toward the upper one.
 */
export namespace AutoMovieEngineConstructionComposedEnd {
  /**
   * Build a composition, or the reason it cannot be built.
   *
   * Each section is sampled into a polygon in the plane's coordinates; polygon
   * edges that cross bracket the two curves' crossings, and each crossing is
   * then solved on the curves themselves by Newton's iteration in both phases.
   * Neighbours must cross exactly twice; sections that are not neighbours must
   * neither cross nor hold one another's centre.
   *
   * @param input The plane and the sections.
   * @returns The composition, or the refusal naming the sections.
   */
  export function create(
    input: IAutoMovieConstructionComposedEnd.IInput,
  ): IAutoMovieResult<IAutoMovieConstructionComposedEnd.IComposition, IAutoMovieGeometryError, null> {
    return createConstructionComposedEnd(input);
  }

  /**
   * A child's section in the end plane from its skin and the end plane's cut of
   * it (`AutoMovieEngineConstructionSkinCut`).
   *
   * @param name The child's name.
   * @param surface The child's skin.
   * @param cut The skin cut by the end plane.
   * @param into The station's sign into the child.
   * @param samples Phases over which the axis is averaged.
   * @returns The section, or the refusal when the stations have no mean
   *   direction.
   */
  export function section(
    name: string,
    surface: IAutoMovieSolidSurface,
    cut: IAutoMovieConstructionSkinCut.ICut,
    into: 1 | -1,
    samples: number,
  ): IAutoMovieResult<IAutoMovieConstructionComposedEnd.ISection, IAutoMovieGeometryError, null> {
    return sectionConstructionComposedEnd(name, surface, cut, into, samples);
  }
}
