import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/**
 * Wheel a bicycle by hand: walk or run beside it while the scene rolls it along
 * its own trajectory, as a triathlete does between the rack and the mount line. The
 * athlete walks it as a bicycle is walked beside one: the hand nearer the
 * bicycle on the walking side's handlebar grip and the outer hand free, the
 * body beside the frame's middle, halfway between the saddle and the bars. The
 * bicycle's trajectory owns its path, speed, stops and wheel roll; the athlete
 * keeps that station beside it and steps with it.
 */
export interface IAutoMovieMotionHumanBikeGuide {
  /** Subject id of the bicycle. */
  on: string;

  /**
   * The side of the bicycle the athlete walks on, whose grip the hand nearer
   * the bicycle holds; left when absent.
   */
  side?: AutoMovieHumanSide;

  /**
   * Duration in seconds, positive: the span of the bicycle's trajectory to walk
   * beside.
   *
   * @exclusiveMinimum 0
   */
  duration: number;
}
