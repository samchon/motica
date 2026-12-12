import type { IAutoMovieResolveContactEvents } from "@automovie/interface";

import type { ContactImpactScanReader } from "./ContactImpactScanReader";
import type { ContactWeaponReader } from "./ContactWeaponReader";

/** A weapon admitted once, with its place in live order and its readers. */
export interface IContactStriking {
  weapon: IAutoMovieResolveContactEvents.IWeapon;
  /** Index in the order the weapons become live. */
  place: number;
  /** Index of its rigid part in first-placement order, or -1 without one. */
  group: number;
  /** Second it becomes live, or `-Infinity`. */
  start: number;
  sample: ContactWeaponReader | undefined;
  scan: ContactImpactScanReader;
}
