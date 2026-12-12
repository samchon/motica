/**
 * The WebGL2 calls a draw downsampler needs to read a target through pooled
 * `PIXEL_PACK_BUFFER`s and a fence.
 */
export type IDrawPixelPackContext = Pick<
  WebGL2RenderingContext,
  | "PIXEL_PACK_BUFFER"
  | "STREAM_READ"
  | "RGBA"
  | "UNSIGNED_BYTE"
  | "SYNC_GPU_COMMANDS_COMPLETE"
  | "SYNC_FLUSH_COMMANDS_BIT"
  | "TIMEOUT_EXPIRED"
  | "WAIT_FAILED"
  | "createBuffer"
  | "deleteBuffer"
  | "bindBuffer"
  | "bufferData"
  | "readPixels"
  | "getBufferSubData"
  | "fenceSync"
  | "clientWaitSync"
  | "deleteSync"
  | "flush"
>;
