import type { IState } from "../../human-reaction/fall/prepare-human-fall/IState";
import type { ILift } from "./ILift";

/** The descent and authored lift at a fitted Hermite knot. */
export interface IFallKey {
  state: IState;
  lift: ILift;
}
