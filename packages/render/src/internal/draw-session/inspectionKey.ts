import { AutoMovieEnginePlayback } from "@automovie/engine";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IReuseDrawInspection } from "./IReuseDrawInspection";
import type { IStoredDrawInspection } from "./IStoredDrawInspection";

/** Read the delivery state before the observer can make temporary placements. */
export function inspectionKey(
  subject: IAutoMovieRenderDrawScene,
  seconds: number,
  mode: IAutoMovieRenderDrawScene.IPlacedSample["mode"],
  raster: IAutoMovieRenderDrawScene.IPlacedSample["auditRaster"],
  byShot: boolean,
  placed: IReuseDrawInspection["placed"],
  witnessWindow?: IAutoMovieRenderDrawScene.IPlacedSample["witnessWindow"],
): IStoredDrawInspection["key"] {
  const { scene, camera, cut, sequence, trailDiscontinuities } = subject;
  const entry = placed === null ? undefined : cut?.entries[placed.entry];
  return [
    scene,
    camera,
    cut,
    sequence,
    trailDiscontinuities,
    subject.inspectPlaced,
    subject.place,
    raster?.renderer,
    raster?.factor,
    seconds,
    witnessWindow?.start,
    witnessWindow?.end,
    mode,
    subject.width,
    subject.height,
    subject.fps,
    subject.durationSeconds,
    byShot,
    placed?.entry,
    placed?.shot,
    entry === undefined
      ? undefined
      : AutoMovieEnginePlayback.playbackEntryTime(entry, seconds),
    camera.near,
    camera.far,
    camera.layers.mask,
    scene.layers.mask,
    ...camera.matrixWorld.elements,
    ...camera.projectionMatrix.elements,
  ];
}
