import type { IAutoMovieGeometryError, IAutoMovieLoftSectionJet, IAutoMovieResult } from "@automovie/interface";

import type { IControls } from "./IControls";
import type { ILift } from "./ILift";

/** A station's plane, section controls and optional lift controls. */
export interface IStation {
  /** Basis controls on the basis branch; null on a native station. */
  controls: IControls | null;
  /** Local section generator; null on the basis branch. */
  native: ((phi: number) => IAutoMovieResult<IAutoMovieLoftSectionJet, IAutoMovieGeometryError, null>) | null;
  /** Plane and its first and second station derivatives. */
  f: number[][];
  /** One byte per filled spline control; absent on the eager path. */
  filled?: Uint8Array;
  /** Lift preparation, independent of phase. */
  lift?: ILift;
}
