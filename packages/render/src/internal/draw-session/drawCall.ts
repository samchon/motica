import type {
  IAutoMovieDrawCall,
  IAutoMovieDrawResult,
} from "@automovie/interface";

import { encodeDrawBase64 } from "../raster-processing/encodeDrawBase64";
import type { ILoaded } from "./ILoaded";
import type { IReadDrawResultParts } from "./IReadDrawResultParts";
import { drawCallParts } from "./drawCallParts";

/**
 * Draw one call on the loaded page, as `installDraw` states.
 */
export async function drawCall(
  loaded: ILoaded,
  call: IAutoMovieDrawCall,
): Promise<IAutoMovieDrawResult> {
  const parts: IReadDrawResultParts = await drawCallParts(loaded, call);
  const pixels: string = encodeDrawBase64(parts.rawPixels);
  loaded.packedBuffers.push(parts.rawPixels);
  return { ...parts.metadata, pixels };
}
