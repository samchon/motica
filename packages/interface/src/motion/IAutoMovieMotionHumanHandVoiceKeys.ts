/** An instrument whose notes are pressed: piano, organ or accordion keys. */
export interface IAutoMovieMotionHumanHandVoiceKeys {
  /** The variant's tag. */
  type: "keys";

  /** The instrument's subject; each key is the site `key<MIDI number>`. */
  prop: string;

  /**
   * How far a key goes down, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  travel: number;
}
