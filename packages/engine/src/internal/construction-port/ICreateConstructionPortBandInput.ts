import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortBand,
} from "@automovie/interface";

/** The exact band's input, with the rims a creased collar recesses its start to. */
export interface ICreateConstructionPortBandInput
  extends IAutoMovieConstructionPortBand.IInput {
  /**
   * Per column, the rim's offset from the host on the curve, mm, where the band
   * leaves as a crease (`collarConstructionPortRings`). The crease side is then
   * `A(t, c) = H(x(c)) + e(c) + t g(c) D`, `e` the periodic cubic of these
   * offsets by clock. Omission starts the band on the host.
   */
  recess?: readonly AutoMovieVector3Tuple[];
}
