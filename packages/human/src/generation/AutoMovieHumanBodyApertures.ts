import type {
  IAutoMovieHumanBodyApertures,
  IAutoMovieHumanEyeSeat,
  IAutoMovieHumanLoftAperture,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanBodyAperturesDetail } from "../internal/root-attachment/body-apertures/humanBodyAperturesDetail";
import { humanBodyAperturesPrepare } from "../internal/root-attachment/body-apertures/humanBodyAperturesPrepare";
import { humanBodyAperturesRefine } from "../internal/root-attachment/body-apertures/humanBodyAperturesRefine";

/**
 * Openings prepared once: their margins, cut outlines and lids, and the rows
 * refined near them.
 */
export namespace AutoMovieHumanBodyApertures {
  /**
   * Evaluate each aperture's margin once and find the globe behind it.
   *
   * @param apertures Calibrated openings.
   * @param eyes Calibrated eye spheres.
   */
  export function prepare(
    apertures: readonly IAutoMovieHumanLoftAperture[],
    eyes: readonly IAutoMovieHumanEyeSeat[],
  ): IAutoMovieHumanBodyApertures.IPrepared[] {
    return humanBodyAperturesPrepare(apertures, eyes);
  }

  /**
   * Stations refined wherever a chain's rings pass through a detail box, at the
   * same SPACING as around openings: a colour boundary drawn per vertex, such
   * as the lips', is otherwise sampled on triangles several millimetres tall
   * and shows as steps.
   *
   * @param boxes World boxes `[min, max]` in mm.
   * @param target Chain being lofted.
   * @param heights Increasing stations.
   * @param phases Probe phases, the chain's own ring phases.
   */
  export function detail(
    boxes: IAutoMovieHumanBodyApertures.DetailBoxes,
    target: IAutoMovieLoftChain,
    heights: readonly number[],
    phases: readonly number[],
  ): ReturnType<typeof humanBodyAperturesDetail> {
    return humanBodyAperturesDetail(boxes, target, heights, phases);
  }

  /**
   * Stations refined wherever a chain's rings pass near an opening.
   *
   * An interval between consecutive stations is split into SPACING mm steps
   * when its end or middle ring has a point within REACH of an opening's cut
   * outline, so the cut is traced finely whatever the bisection chose and
   * whatever the orientation of the chain's sections.
   *
   * @param apertures Prepared openings.
   * @param target Chain being lofted.
   * @param heights Increasing stations from the bisection.
   * @param phases Probe phases, the chain's own ring phases.
   */
  export function refine(
    apertures: readonly IAutoMovieHumanBodyApertures.IPrepared[],
    target: IAutoMovieLoftChain,
    heights: readonly number[],
    phases: readonly number[],
  ): ReturnType<typeof humanBodyAperturesRefine> {
    return humanBodyAperturesRefine(apertures, target, heights, phases);
  }
}
