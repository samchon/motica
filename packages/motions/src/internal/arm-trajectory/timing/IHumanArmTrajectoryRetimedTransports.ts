export interface IHumanArmTrajectoryRetimedTransports {
  success: true;
  /** The largest ratio of a failing transport's least duration to its span. */
  ratio: number;
  /** Each arm's coordinates at each instant with fitting transports retimed. */
  x: number[][][];
}
