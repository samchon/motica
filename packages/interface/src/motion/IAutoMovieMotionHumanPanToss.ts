import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/**
 * Tossing food in a held sauté pan, standing at the stove: the pan is shaken
 * to free the food, pushed forward, its far lip flicked up so the food rides
 * the slope and turns over, and pulled back to catch it.
 */
export namespace IAutoMovieMotionHumanPanToss {
  /** Parameters. */
  export interface IParams {
    /** The held pan's scene subject id; the hand must hold it as the action enters. */
    prop: string;

    /** The hand holding the pan's handle; `right` when absent. */
    hand?: AutoMovieHumanSide;

    /**
     * How many tosses, a whole number of at least 1; 2 when absent.
     *
     * @minimum 1
     * @multipleOf 1
     */
    tosses?: number;
  }
}
