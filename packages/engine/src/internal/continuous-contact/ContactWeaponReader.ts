import type { IAutoMovieResolveContactEvents } from "@automovie/interface";

/**
 * One weapon's geometry at a time under the stops so far.
 */
export type ContactWeaponReader = (
  t: number,
  stops: IAutoMovieResolveContactEvents.IStops,
) => IAutoMovieResolveContactEvents.IWeaponFrame;
