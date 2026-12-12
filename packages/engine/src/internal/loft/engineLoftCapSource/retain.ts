import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
  IAutoMovieViewPart,
} from "@automovie/interface";

import type { Pole } from "./Pole";
import { binding } from "./binding";
import { check } from "./check";

/**
 * Copy a chain with a retained cap source on each pole.
 *
 * A chain without a native source is returned unchanged. The retained sources
 * are checked once here, and later readers trust them.
 */
export function retain(
  chain: IAutoMovieLoftChain,
  axis: IAutoMovieViewPart["axis"],
): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> {
  if (chain.nativeSource === undefined) return { success: true, value: chain };
  const copy: IAutoMovieLoftChain = { ...chain };
  for (const key of ["pole", "opposite"] as const) {
    const pole: Pole | undefined = chain[key];
    if (pole === undefined) continue;
    const index: number = pole.end === "bottom" ? 0 : chain.layers.length - 1;
    const layer: IAutoMovieLoftChain.ILayer = chain.layers[index]!;
    const station: number =
      chain.nativeSource.data.domain[pole.end === "bottom" ? 0 : 1];
    copy[key] = {
      ...pole,
      source: {
        station,
        adjacent: layer.y,
        axis,
        point: [...pole.point],
        boundary: binding(layer),
        scalar: JSON.stringify(chain.nativeSource.data),
      },
    };
  }
  // The one full check: every reader after this trusts the retained source.
  for (const key of ["pole", "opposite"] as const) {
    const pole: Pole | undefined = copy[key];
    if (pole?.source !== undefined) {
      const admitted = check(copy, pole);
      if (!admitted.success) return admitted;
    }
  }
  return { success: true, value: copy };
}
