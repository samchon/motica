import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IReuseDrawInspection } from "./IReuseDrawInspection";
import type { IStoredDrawInspection } from "./IStoredDrawInspection";
import { inspectionKey } from "./inspectionKey";
import { stockDrawInspectors } from "./stockDrawInspectors";
import { updateInspectionTransforms } from "./updateInspectionTransforms";

/** Read and validate the settled inspection, optionally reusing a stock draw. */
export function observePlacedInspection(
  subject: IAutoMovieRenderDrawScene,
  seconds: number,
  mode: IAutoMovieRenderDrawScene.IPlacedSample["mode"],
  auditRaster: IAutoMovieRenderDrawScene.IPlacedSample["auditRaster"],
  byShot: boolean,
  reuse?: IReuseDrawInspection,
  witnessWindow?: IAutoMovieInspectionDiagnostics.IInterval,
): IAutoMovieInspectionDiagnostics | undefined {
  if (subject.inspectPlaced === undefined) return undefined;
  const { scene, camera, width, height, fps, durationSeconds } = subject;
  updateInspectionTransforms(subject);

  const index: number = Math.round(seconds * fps);
  const outputFrame: number | undefined =
    index >= 0 && index / fps === seconds && seconds < durationSeconds
      ? index
      : undefined;
  const time: IAutoMovieInspectionDiagnostics.ITime = {
    filmTime: seconds,
    ...(outputFrame === undefined ? {} : { outputFrame }),
  };
  let key: IStoredDrawInspection["key"] | undefined;
  if (
    reuse !== undefined &&
    mode !== "viewer" &&
    stockDrawInspectors.get(subject) === subject.inspectPlaced
  ) {
    key = inspectionKey(subject, seconds, mode, auditRaster, byShot, reuse.placed, witnessWindow);
    const previous: IStoredDrawInspection | undefined = reuse.previous;
    if (
      previous !== undefined &&
      key.every((value, index): boolean => Object.is(value, previous.key[index]))
    ) {
      reuse.remember(previous);
      return structuredClone(previous.diagnostics);
    }
  }

  const place: IAutoMovieRenderDrawScene["place"] =
    subject.place?.bind(subject);
  const packet: IAutoMovieInspectionDiagnostics = subject.inspectPlaced({
    time,
    scene,
    camera,
    width,
    height,
    mode,
    ...(witnessWindow === undefined ? {} : { witnessWindow }),
    ...(place === undefined || byShot
      ? {}
      : {
          place: (at: number): void => {
            // The final placement supplies the picture's real mouth reads.
            if (key !== undefined && at === seconds) reuse?.beforeRestore();
            place(at);
            scene.updateMatrixWorld();
            camera.updateWorldMatrix(true, false);
          },
        }),
    ...(mode === "viewer" || auditRaster === undefined ? {} : { auditRaster }),
  });
  if (
    packet.time.filmTime !== time.filmTime ||
    (packet.time.outputFrame !== undefined &&
      packet.time.outputFrame !== outputFrame)
  )
    throw new Error(
      `Inspection diagnostics do not match the placed sample at ${seconds} s.`,
    );
  const diagnostics: IAutoMovieInspectionDiagnostics =
    outputFrame === undefined
      ? packet
      : { ...packet, time: { ...packet.time, outputFrame } };
  // Keep the packet private even if an authored source recycles its records or
  // a page client mutates a result.
  if (reuse !== undefined && key !== undefined)
    reuse.remember({ key, diagnostics: structuredClone(diagnostics) });
  return diagnostics;
}
