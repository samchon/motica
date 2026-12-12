/** Placement of one performer occurrence on the authored chain. */
export interface IHumanMotionAbortPlace {
  /** The performer. */
  performer: string;

  /** The action. */
  act: string;

  /**
   * The occurrence of the action in the performer's chain, from 1.
   *
   * @minimum 1
   * @multipleOf 1
   */
  instance: number;
}
