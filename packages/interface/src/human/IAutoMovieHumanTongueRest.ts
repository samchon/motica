/**
 * The tongue at rest. All values are millimetres in the registered figure
 * frame: forward positions use +X, heights use +Y, and width is a lateral
 * half-extent rather than a coordinate or angle.
 */
export interface IAutoMovieHumanTongueRest {
  /** Forward place of the tip, behind the lower incisors' lingual faces. */
  tip: number;

  /** Forward place of the back, inside the pharynx. */
  back: number;

  /** Height of the tip's upper face. */
  tipTop: number;

  /** Height of the dorsum's top, over the molars. */
  dorsum: number;

  /** Height of the floor it rests on. */
  floor: number;

  /**
   * The margins' half width along the lower arch, `[forward place, half
   * width]` by increasing forward place, from the last molar to the central
   * incisors: the lower crowns' lingual faces, which the margins rest against.
   */
  margin: [number, number][];

  /** Forward place of the molars, where the dorsum is highest. */
  molars: number;
}
