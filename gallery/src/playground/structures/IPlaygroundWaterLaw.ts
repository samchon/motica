import type {
  IAutoMovieFluidSpray,
  IAutoMovieWaterSurfaceGerstner,
  IAutoMovieWaterSurfaceSea,
} from "@automovie/interface";

/** A named water law applied to the footprint of a placed pool surface. */
export type IPlaygroundWaterLaw =
  | IPlaygroundOcean
  | IPlaygroundSpray
  | IPlaygroundWake;

/** A continuous water field shared by a hull and the displayed surface. */
export interface IPlaygroundOcean {
  name: "AutoMovieMotionWave.ocean";
  subject: string;
  params: IAutoMovieWaterSurfaceGerstner | IAutoMovieWaterSurfaceSea;
}

interface IPlaygroundSpray {
  name: "AutoMovieMotionWave.spray";
  subject: string;
  params: Omit<IAutoMovieFluidSpray, "column" | "row">;
}

interface IWakeInputs {
  hull: string;
  speed: number;
  height: number;
}

interface IPlaygroundWake {
  name: "AutoMovieMotionSail.prepareWake";
  subject: string;
  params: IWakeInputs;
}
