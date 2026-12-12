import type { IAutoMovieResolveContactEvents } from "@automovie/interface";

import type { ContactImpactScanDistance } from "./ContactImpactScanDistance";

/**
 * A body the weapon does not belong to, its place among the input's bodies and
 * the weapon's measure of it.
 */
export interface IContactImpactScanOther {
  body: IAutoMovieResolveContactEvents.IBody;
  place: number;
  distance: ContactImpactScanDistance;
}
