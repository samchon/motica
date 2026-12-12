/**
 * A strike's run along its line, about the contact: how long before the
 * contact it leaves the wind-up, how long after it stops, and where it is at
 * a time from the contact, metres along the line from the contact point.
 */
export interface IStrikeProfile {
  before: number;
  after: number;
  degree: 5 | 6;
  /** Along-line acceleration at the contact, metres per second squared. */
  acceleration: number;
  along(fromContact: number): number;
}
