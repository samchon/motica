import type { IAutoMovieMotionHumanCustodyJuggledBeat } from "./IAutoMovieMotionHumanCustodyJuggledBeat";

/** A juggling schedule (`AutoMovieMotionHumanCustody.measureJuggle`). */
export interface IAutoMovieMotionHumanCustodyJuggled {
  /** How many props the pattern keeps in the air and the hands. */
  props: number;

  /** Seconds between two throws of alternate hands. */
  beat: number;

  /** Seconds of the whole run, from the first throw to the last catch. */
  duration: number;

  /** Each throw in time order. */
  beats: readonly IAutoMovieMotionHumanCustodyJuggledBeat[];
}
