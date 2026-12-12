import type { IHumanMouthPiece } from "./IHumanMouthPiece";

/** The two dental arches and tongue of one registered mouth. */
export interface IHumanMouthAssembly {
  /** Enamel and gingiva separated at the material seam of a merged arch. */
  arch: (jaw: "upper" | "lower") => [IHumanMouthPiece, IHumanMouthPiece];
  /** All five material surfaces in skin binding order. */
  assemble: () => IHumanMouthPiece[];
}
