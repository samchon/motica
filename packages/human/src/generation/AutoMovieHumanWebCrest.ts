import type {
  IAutoMovieHumanWebInput,
} from "@automovie/interface";

import { humanWebCrestOf } from "../internal/body-anatomy/web-crest/humanWebCrestOf";

/**
 * The first stage of a web's build: every web the parent's ring parts at. A
 * web is the saddle where two children part at a pair of pinches (the ring
 * vertices where their arcs meet); its crest stands half the pinches' chord
 * past their middle along the parent's own surface, so the margin is round
 * across the hand. The stage also reads the parent's surface at its end ring:
 * its outward direction and its station jet, which every later stage copies.
 */
export namespace AutoMovieHumanWebCrest {
  /** Find the webs of a parent's ring and read the parent's surface at its end ring.
   *
   * @param input What the web needs from the surface being built. */
  export function of(input: IAutoMovieHumanWebInput): ReturnType<typeof humanWebCrestOf> {
    return humanWebCrestOf(input);
  }
}
