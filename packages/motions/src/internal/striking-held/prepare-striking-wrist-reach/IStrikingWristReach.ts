/** Where a decisive tool frame stands the wrist against the arm that holds it. */
export interface IStrikingWristReach {
  /** The wrist's distance from its shoulder, in metres. */
  distance: number;

  /** The arm's straight length, the upper arm plus the forearm, in metres. */
  limit: number;
}
