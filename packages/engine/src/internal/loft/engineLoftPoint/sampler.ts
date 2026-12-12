import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { present } from "../engineLoftSection/present";
import { admitLayerStation } from "../loftChainSampling/admitLayerStation";
import { lazy } from "./lazy";
import { whole } from "./whole";

/**
 * Prepare a reader of a loft chain's world points at one station.
 *
 * A coefficient-only spline chain reads its controls lazily.
 */
export function sampler(
  chain: IAutoMovieLoftChain,
  s: number,
): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<AutoMovieVector3Tuple>, IAutoMovieGeometryError, null> {
  if (chain.solid !== undefined) {
    const admitted: ReturnType<typeof admitLayerStation> = admitLayerStation(chain, s);
    if (!admitted.success) return admitted;
    const surface: IAutoMovieSolidSurface = chain.solid.surface;
    return { success: true, value(t: number): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
      if (surface.point !== undefined) return surface.point(s, t);
      const at: ReturnType<typeof surface.jet> = surface.jet(s, t);
      return at.success ? { ...at, value: at.value.p } : at;
    } };
  }
  if (chain.basis !== "spline" || present(chain)) return whole(chain, s);
  return lazy(chain, s);
}
