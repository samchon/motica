import { AutoMovieEngineMotionSail } from "@automovie/engine";

/**
 * Prepare a tack through the wind or a jibe through the downwind heading.
 *
 * @see {@link https://github.com/samchon/automovie/blob/ef3713dcc0c6a54f1dff9d9ba1bf6167c6ca1929/packages/engine/src/motion/AutoMovieEngineMotionSail.ts | Sail turn and film-clock contract}
 * @see {@link https://www.sailing.org/inside-world-sailing/rules-regulations/racingrules | World Sailing Racing Rules 2025–2028, Appendix C rule 13}
 */
export function turn(
  props: AutoMovieEngineMotionSail.ITurn,
): ReturnType<typeof AutoMovieEngineMotionSail.turn> {
  return AutoMovieEngineMotionSail.turn(props);
}
