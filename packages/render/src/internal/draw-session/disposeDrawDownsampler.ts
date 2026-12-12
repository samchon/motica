import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import type { IDrawDownsampler } from "./IDrawDownsampler";

/**
 * Release GPU textures, target, shader and idle pack buffers owned by a draw
 * downsampler. A pack buffer still lent to a readback is deleted when that
 * readback returns it.
 */
export function disposeDrawDownsampler(downsampler: IDrawDownsampler): void {
  if (downsampler.disposed) return;
  downsampler.disposed = true;
  const { source, target, geometry, material, context } = downsampler;
  const packs: WebGLBuffer[] = downsampler.packs.splice(0);
  downsampler.source = undefined;
  downsampler.target = undefined;
  downsampler.geometry = undefined;
  downsampler.material = undefined;
  downsampler.scene = undefined;
  downsampler.camera = undefined;
  downsampler.sourceWidth = 0;
  downsampler.sourceHeight = 0;
  downsampler.targetWidth = 0;
  downsampler.targetHeight = 0;
  downsampler.packBytes = 0;
  restoreRenderModeState([
    (): void => source?.dispose(),
    (): void => target?.dispose(),
    (): void => geometry?.dispose(),
    (): void => material?.dispose(),
    ...packs.map(
      (pack: WebGLBuffer): (() => void) =>
        (): void => context?.deleteBuffer(pack),
    ),
  ]);
}
