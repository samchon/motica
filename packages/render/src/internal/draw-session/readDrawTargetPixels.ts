import type { IDrawDownsampler } from "./IDrawDownsampler";
import type { IDrawPixelPackContext } from "./IDrawPixelPackContext";
import { waitDrawFence } from "./waitDrawFence";

/**
 * Start reading the bound framebuffer's top `width` x `height` RGBA8 pixels
 * into `out` through a pooled `PIXEL_PACK_BUFFER`.
 *
 * The `readPixels` copy and its fence are queued before this returns, so the
 * caller may change the framebuffer binding and keep working while the GPU
 * finishes. A pack buffer is taken from the downsampler's pool, or allocated
 * when every one is lent, and returned once its bytes are copied out. A
 * refused submission retires its buffer instead of returning it to the pool.
 *
 * @returns The bytes, once the GPU has written them.
 * @see https://registry.khronos.org/webgl/specs/latest/2.0/
 */
export function readDrawTargetPixels(
  downsampler: IDrawDownsampler,
  context: IDrawPixelPackContext,
  width: number,
  height: number,
  out: Uint8Array,
): Promise<Uint8Array> {
  const bytes: number = out.byteLength;
  if (downsampler.packBytes !== bytes) {
    for (const pack of downsampler.packs.splice(0)) context.deleteBuffer(pack);
    downsampler.packBytes = bytes;
  }
  const reused: WebGLBuffer | undefined = downsampler.packs.pop();
  const pack: WebGLBuffer = reused ?? context.createBuffer();
  let sync: WebGLSync | null = null;
  try {
    context.bindBuffer(context.PIXEL_PACK_BUFFER, pack);
    if (reused === undefined)
      context.bufferData(context.PIXEL_PACK_BUFFER, bytes, context.STREAM_READ);
    context.readPixels(
      0,
      0,
      width,
      height,
      context.RGBA,
      context.UNSIGNED_BYTE,
      0,
    );
    sync = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync === null)
      throw new Error("The GPU refused a fence for a draw readback");
    context.flush();
  } catch (error) {
    if (sync !== null) context.deleteSync(sync);
    context.deleteBuffer(pack);
    throw error;
  } finally {
    context.bindBuffer(context.PIXEL_PACK_BUFFER, null);
  }
  const fence: WebGLSync = sync;
  return waitDrawFence(context, fence)
    .then((): Uint8Array => {
      try {
        context.bindBuffer(context.PIXEL_PACK_BUFFER, pack);
        context.getBufferSubData(context.PIXEL_PACK_BUFFER, 0, out);
        return out;
      } finally {
        context.bindBuffer(context.PIXEL_PACK_BUFFER, null);
      }
    })
    .finally((): void => {
      context.deleteSync(fence);
      release(downsampler, context, pack, bytes);
    });
}

function release(
  downsampler: IDrawDownsampler,
  context: IDrawPixelPackContext,
  pack: WebGLBuffer,
  bytes: number,
): void {
  if (downsampler.disposed || downsampler.packBytes !== bytes)
    context.deleteBuffer(pack);
  else downsampler.packs.push(pack);
}
