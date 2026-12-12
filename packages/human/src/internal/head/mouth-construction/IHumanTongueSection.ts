/**
 * One section of the resting tongue square to its length, millimetres in the
 * registered figure frame.
 */
export interface IHumanTongueSection {
  /** Share of the length from the back (0) to the tip (1). */
  share: number;

  /** Height of the level where the section is widest. */
  centre: number;

  /** The dorsum's rise above `centre` at the midline. */
  up: number;

  /** The underside's drop below `centre` at the midline. */
  down: number;

  /** Half width at `centre`. */
  half: number;

  /** Conic shoulder of the two upper quarters. */
  shoulderUp: number;

  /** Conic shoulder of the two lower quarters. */
  shoulderDown: number;
}
