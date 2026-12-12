import type { IAutoMovieRigidTransform } from "@automovie/interface";

/** One place a form's hand reaches and holds, at the form's seconds. */
export interface IMartialArtArmKey {
  /** The second the hand arrives. */
  start: number;

  /**
   * The second the hand leaves; it leaves as it arrives when absent or equal
   * to `start`.
   */
  end?: number;

  /** The hand effector's world frame (`handEffectorFrame`). */
  transform: IAutoMovieRigidTransform;

  /** Whether the arm reaches out to its whole length there, as a punch does. */
  extended: boolean;
}
