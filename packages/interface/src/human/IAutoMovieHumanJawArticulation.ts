/**
 * What a jaw pose asks of a prepared realistic Human: the jaw joint's
 * flexion and the weights of the ARKit jaw channels that move it aside and
 * forward, as MetaHuman's jaw controls do.
 */
export interface IAutoMovieHumanJawArticulation {
  /** The jaw joint's flexion, degrees, from the pose's opening. */
  flexion: number;

  /** `jawForward` weight in `[0, 1]`, from the pose's protrusion. */
  jawForward: number;

  /** `jawLeft` weight in `[0, 1]`, from a lateral excursion to the left. */
  jawLeft: number;

  /** `jawRight` weight in `[0, 1]`, from a lateral excursion to the right. */
  jawRight: number;
}
