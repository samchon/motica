import type { IAutoMovieSolidBlendChain, IAutoMovieSolidSurface } from "@automovie/interface";

import type { ISolidBlendCarriedRail } from "../solid-blending/ISolidBlendCarriedRail";

/** Admitted original and guided surfaces for a body's merge band. */
export interface IPreparedSolidBodyBand {
  blend: IAutoMovieSolidBlendChain.IBlend;
  blendSurface: IAutoMovieSolidSurface;
  carried: ISolidBlendCarriedRail | null;
  guidedSurface: IAutoMovieSolidSurface;
  rows: number;
}
