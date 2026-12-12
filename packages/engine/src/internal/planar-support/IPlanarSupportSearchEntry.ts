import type { PlanarSupportBox } from "./PlanarSupportBox";

/** An unresolved cell ordered by distance from the nominal pose. */
export interface IPlanarSupportSearchEntry {
  readonly box: PlanarSupportBox;
  readonly rank: number;
  readonly visit: number;
}
