import type { IHumanTongueRig } from "./IHumanTongueRig";

/** The tongue's influences and the screening length of its driven surface. */
export interface IHumanTongueBinding {
  weigh: IHumanTongueRig["weigh"];
  radius: number;
}
