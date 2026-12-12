import { type IWalkFootEnd } from "../../walk-foot-contacts/IWalkFootEnd";
import type { IWalkFootRate } from "./IWalkFootRate";

/** One continuous piece of the foot path, on the walk's own clock. */
export interface IWalkFootSpan {
  start: number;
  end: number;
  hold?: IWalkFootEnd;
  read?: (u: number) => IWalkFootEnd;
  firstRate?: IWalkFootRate;
  lastRate?: IWalkFootRate;
}
