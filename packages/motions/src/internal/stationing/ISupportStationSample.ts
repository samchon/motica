import type { IAutoMoviePose } from "@automovie/interface";
import type { ISupportStationKey } from "./ISupportStationKey";

/** A nominal station sample with the observed error before projection. */
export interface ISupportStationSample extends ISupportStationKey {
  /** The displayed body used to measure retained contact points. */
  pose: IAutoMoviePose;

  /** Greatest distance between a material contact and its station, metres. */
  miss: number;
}
