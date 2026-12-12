/**
 * One lateral place of the lips' contact valley: the height at which the
 * host's skin lies furthest back, with its world point and host chart point.
 */
export interface IHumanMouthValleyRow {
  /** Lateral place, +Z, mm. */
  readonly z: number;

  /** Height of the valley, mm. */
  readonly y: number;

  /** Forward place of the skin there, mm. */
  readonly x: number;

  /** Host station, mm. */
  readonly station: number;

  /** Host phase, radians. */
  readonly phase: number;
}
