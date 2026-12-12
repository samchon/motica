/**
 * Units used by archetype bands, catalogue figures and derived dimensions:
 * `kg/m2` is a sheet's mass per square metre and `kg/m` a line's mass per
 * metre. Use the empty string for counts and ratios.
 */
export type AutoMovieArchetypeBandUnit =
  | "m"
  | "kg"
  | "kg/m2"
  | "kg/m"
  | "degrees"
  | "N"
  | "m/s"
  | "s"
  | "";
