import type {
  IAutoMovieHumanOralAnatomy,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { humanMouthVestibuleWall } from "../mouth/humanMouthVestibuleWall";

/**
 * Where the mouth's band meets the sac, at even phases round the sac: the
 * station at which the sac reaches back to the vestibule's front wall
 * (`humanMouthVestibuleWall`), found by bisection between the frontmost
 * cavity section and the front pole.
 *
 * @param surface The sac's surface, station mm and phase radians.
 * @param mouth The mouth.
 * @param back The frontmost cavity section's station, mm.
 * @param front The front pole's station, mm.
 * @param count Rails round the sac.
 * @returns Each rail's distance back from the front pole, metres.
 */
export function humanOralSacRails(
  surface: IAutoMovieSolidSurface,
  mouth: IAutoMovieHumanOralAnatomy,
  back: number,
  front: number,
  count: number,
): number[] {
  return Array.from({ length: count }, (_: unknown, k: number): number => {
    const phase: number = (2 * Math.PI * k) / count;
    function ahead(station: number): number {
      const p = surface.jet(station, phase).p;
      return p[0] - humanMouthVestibuleWall(mouth, p[2]);
    }
    let low: number = back;
    let high: number = front - 1e-6;
    while (high - low > 1e-9) {
      const mid: number = (low + high) / 2;
      if (ahead(mid) > 0) high = mid;
      else low = mid;
    }
    return (front - (low + high) / 2) / 1000;
  });
}
