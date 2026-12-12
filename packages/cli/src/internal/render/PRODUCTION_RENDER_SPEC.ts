import type { IAutoMovieRenderSpec } from "@automovie/interface";

/** Encoding defaults shared by delivery and draft production cameras. */
export const PRODUCTION_RENDER_SPEC: Omit<IAutoMovieRenderSpec, "frameFormat"> = {
  target: "production",
  toneMapping: "none",
  codec: "h264",
  pixelFormat: "yuv420p",
  crf: 18,
};
