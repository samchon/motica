import type { IAutoMovieDrawCall } from "@automovie/interface";

import type { ILoaded } from "./ILoaded";
import type { IReadDrawResultParts } from "./IReadDrawResultParts";
import { queueDrawSubmission } from "./queueDrawSubmission";
import { submitDrawCall } from "./submitDrawCall";

/**
 * Execute one draw call on the loaded page and return its unencoded top-down
 * RGBA bytes and metadata, reusing the loaded page's scratch raster buffers.
 *
 * Calls take turns through `loaded.queue`: a call places, inspects, draws and
 * queues its readback only after the previous call queued its own, then lets
 * the next call in before awaiting its bytes. WebGL runs a context's commands
 * in submission order, so the queued transfer copies this call's picture
 * before the next call draws over it, and calls a host sends together read
 * the pictures it would read one call at a time. The caller returns
 * `rawPixels` to `loaded.packedBuffers` once it has encoded or sent them.
 */
export function drawCallParts(
  loaded: ILoaded,
  call: IAutoMovieDrawCall,
): Promise<IReadDrawResultParts> {
  return queueDrawSubmission(
    loaded,
    (): ReturnType<typeof submitDrawCall> => submitDrawCall(loaded, call),
  );
}
