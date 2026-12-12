/** A declared flight of a keyed support, in film seconds. */
export interface IPrepareHumanKeyedSupportFlight {
  /** Its place in `ISupport.flights`. */
  index: number;
  /** The take-off second. */
  start: number;
  /** The landing second. */
  end: number;
}
