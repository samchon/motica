/**
 * How a ball joint's ceiling on one axis rises with flexion: from that axis's
 * interval `max` at neutral flexion to `max` at `flexion` degrees, linearly,
 * then held. Extension keeps the neutral ceiling.
 *
 * Norms: a hip abducts 0-45° straight and 45-60° flexed 90° (AAOS 1965, as
 * tabulated by Cejudo, Sainz de Baranda, Santonja and Ayala 2016, SporTK
 * 5(1):35-46, Table 1); it rotates externally 48.3° extended and 58.9° flexed
 * 90°, its internal rotation unchanged (Ore, Nasic and Riad 2020, Heliyon
 * 6(8):e04713, Table 2, goniometry).
 */
export interface IAutoMovieFlexedCeiling {
  /** The flexion at which the ceiling reaches `max`, degrees, above zero. */
  flexion: number;

  /**
   * The ceiling at and beyond that flexion, in degrees, at least the
   * interval's own `max`.
   */
  max: number;
}
