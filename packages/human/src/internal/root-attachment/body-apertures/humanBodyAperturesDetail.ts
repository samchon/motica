import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanBodyApertures,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanBodyAperturesSplit } from "./humanBodyAperturesSplit";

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
export function humanBodyAperturesDetail(
  boxes: IAutoMovieHumanBodyApertures.DetailBoxes,
  target: IAutoMovieLoftChain,
  heights: readonly number[],
  phases: readonly number[],
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  if (!boxes.length) return { success: true, value: [...heights] };
  function near(s: number): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
    const ring: ReturnType<typeof AutoMovieEngineLoftChain.ring> = AutoMovieEngineLoftChain.ring(target, s, phases);
    if (!ring.success) return ring;
    const value: boolean = ring.value.some(
      (p: [number, number, number]): boolean =>
        boxes.some(
          ([lo, hi]: [
            [number, number, number],
            [number, number, number],
          ]): boolean =>
            p[0] >= lo[0] &&
            p[0] <= hi[0] &&
            p[1] >= lo[1] &&
            p[1] <= hi[1] &&
            p[2] >= lo[2] &&
            p[2] <= hi[2],
        ),
    );
    return { ...ring, value };
  }
  return humanBodyAperturesSplit(heights, near);
}
