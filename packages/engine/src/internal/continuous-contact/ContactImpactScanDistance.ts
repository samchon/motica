import type { IAutoMovieResolveContactEvents } from "@automovie/interface";

/**
 * The actual pair measurement, before any departure eligibility gate.
 */
export type ContactImpactScanDistance = (
  t: number,
  frame: IAutoMovieResolveContactEvents.IWeaponFrame,
  stops: IAutoMovieResolveContactEvents.IStops,
  posed?: IAutoMovieResolveContactEvents.IBodyFrame,
) => number;
