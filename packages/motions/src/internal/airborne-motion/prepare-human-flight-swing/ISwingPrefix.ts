import type { IHumanSwingFlight } from "./IHumanSwingFlight";

/** The incoming pendulum span that exists without an admitted release. */
export interface ISwingPrefix extends Pick<IHumanSwingFlight, "trajectory" | "entry" | "hips" | "anchor" | "direction"> {
  /** Last measured second of the prepared pendulum, elapsed from its start. */
  readonly through: number;
}
