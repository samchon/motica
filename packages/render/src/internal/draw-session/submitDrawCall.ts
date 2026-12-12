import type {
  IAutoMovieConstraintError,
  IAutoMovieDrawCall,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionLegendEntry,
  IAutoMovieInspectionPick,
  IAutoMovieInspectionPickPoint,
  IAutoMovieInspectionTrail,
  IAutoMovieInspectionView,
} from "@automovie/interface";
import * as THREE from "three";

import type { AutoMovieRenderFilmAlpha } from "../../scene/AutoMovieRenderFilmAlpha";
import { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import type { IAutoMovieRenderInspectionHandle } from "../../scene/IAutoMovieRenderInspectionHandle";
import type { IAutoMovieRenderViewerSubjectBounds } from "../../scene/IAutoMovieRenderViewerSubjectBounds";
import { resolveInspectionCameraView } from "../camera-inspection/resolveInspectionCameraView";
import { appendInspectionMarkFindings } from "../diagnostic-overlays/appendInspectionMarkFindings";
import { renderWithInspectionDiagnostics } from "../diagnostic-overlays/renderWithInspectionDiagnostics";
import { drawBeautyOverlay } from "../film-compositing/drawBeautyOverlay";
import { parseInspectionView } from "../inspection-identity/parseInspectionView";
import { pickRenderInspection } from "../inspection-identity/pickRenderInspection";
import type { IDrawFilm } from "./IDrawFilm";
import type { ILoaded } from "./ILoaded";
import type { IReadDrawResultParts } from "./IReadDrawResultParts";
import type { ISubmittedDrawCall } from "./ISubmittedDrawCall";
import { SUPERSAMPLE } from "./SUPERSAMPLE";
import { configureDrawRaster } from "./configureDrawRaster";
import { createDrawFilm } from "./createDrawFilm";
import { frameDrawPlacement } from "./frameDrawPlacement";
import { inspectDrawPlacement } from "./inspectDrawPlacement";
import { isPlainBeautyRequest } from "./isPlainBeautyRequest";
import { prepareDrawFilm } from "./prepareDrawFilm";
import { readDrawPlacementMouths } from "./readDrawPlacementMouths";
import { readDrawResultParts } from "./readDrawResultParts";
import { restoreDrawPlacement } from "./restoreDrawPlacement";
import { updateInspectionTransforms } from "./updateInspectionTransforms";

/**
 * Place, inspect and draw one call on the loaded page and queue its readback,
 * resolving once the readback is queued. The submitted call's bytes and
 * metadata arrive through `parts`, into an output buffer taken from
 * `loaded.packedBuffers`. The page's scene and inspection belong to this call
 * until it resolves.
 */
export async function submitDrawCall(
  loaded: ILoaded,
  call: IAutoMovieDrawCall,
): Promise<ISubmittedDrawCall> {
  const { scene, renderer, placement, beauty, port }: ILoaded = loaded;
  const inspection = loaded.inspection.begin();
  const shade: IAutoMovieDrawCall["request"]["shade"] = call.request.shade;

  // 1. The background, admitted before anything is placed or drawn.
  if (call.background === "transparent" && shade !== "beauty")
    throw new Error(
      `A transparent background is drawn only in the beauty pass, not ${shade}`,
    );
  const transparent: boolean =
    call.background === "transparent" || shade === "graphics";
  const alpha: AutoMovieRenderFilmAlpha | undefined =
    call.background === "transparent" ? "transparent" : undefined;

  // The supersampled surface keeps marks at the requested output-pixel width.
  const factor: number = shade === "beauty" ? SUPERSAMPLE : 1;
  const width: number = call.width * factor;
  const height: number = call.height * factor;
  function configureRaster(hookCanReadCanvas: boolean): void {
    configureDrawRaster(
      renderer,
      width,
      height,
      loaded.rasterSize,
      transparent ? 0 : 1,
      hookCanReadCanvas ||
        scene.scene.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender,
    );
  }

  // 2. A fitted view's framing over the call's seconds.
  const view: IAutoMovieInspectionView = parseInspectionView(call.view);
  const fitted: boolean =
    view.type === "named" && scene.views?.[view.name] === undefined;
  const bounds: IAutoMovieRenderViewerSubjectBounds | null =
    fitted && view.type === "named"
      ? await frameDrawPlacement(placement, call, view)
      : null;
  if (scene.camera.aspect !== call.width / call.height) {
    scene.camera.aspect = call.width / call.height;
    scene.camera.updateProjectionMatrix();
  }
  function resolveAt(
    at: number,
    resolveView: typeof resolveInspectionCameraView = loaded.resolveView,
  ): AutoMovieRenderInspectionCamera.IResolveViewResult {
    return resolveView({
      view,
      text: call.view,
      bounds,
      camera: scene.camera,
      ...(scene.views === undefined ? {} : { views: scene.views }),
      seconds: at,
      width: call.width,
      height: call.height,
    });
  }
  function cameraAt(at: number): THREE.Camera {
    return resolveAt(at, loaded.resolvePreparedView).camera;
  }

  // 3. The picture's plan.
  const delivery: boolean = call.inspectionDiagnostics === "delivery";
  const picture: IDrawFilm = createDrawFilm({
    ...{ name: loaded.name, scene, renderer, shade, width, height },
    beauty: port,
    seconds: call.seconds,
    ...(alpha === undefined ? {} : { alpha }),
    transparent,
    film:
      (shade === "beauty" || shade === "graphics") &&
      (delivery || isPlainBeautyRequest({ ...call.request, shade: "beauty" })),
    camera: cameraAt,
    configureRaster: (): void =>
      configureRaster(scene.beforeDraw !== undefined),
    restore: (): void => restoreDrawPlacement(placement),
  });
  const composites: boolean = picture.layers !== null;
  const drawPicture: (camera: THREE.Camera) => void =
    await prepareDrawFilm(picture);

  // 4. Place and inspect the drawn second.
  let diagnostics: IAutoMovieInspectionDiagnostics | undefined;
  let picks: IAutoMovieInspectionPick[] | undefined;
  let motionTrails: readonly IAutoMovieInspectionTrail[] | undefined;
  let markFindings: readonly IAutoMovieConstraintError[] = [];
  const handle: IAutoMovieRenderInspectionHandle = await inspectDrawPlacement(
    placement,
    { ...call.request, stroke: call.request.stroke * factor },
    call.seconds,
    (placed, clearMouths): void => {
      if (call.omitInspectionDiagnostics !== true)
        diagnostics = inspection.observe(
          scene,
          call.seconds,
          delivery ? "delivery" : "capture",
          { renderer, factor: SUPERSAMPLE },
          picture.byShot,
          placed,
          clearMouths,
          call.witnessWindow,
        );
      else if (scene.inspectPlaced !== undefined)
        updateInspectionTransforms(scene);
      scene.beforeDraw?.(renderer, call.seconds);
      if (call.request.pick.length !== 0) {
        const camera: THREE.Camera = resolveAt(call.seconds).camera;
        picks = call.request.pick.map(
          (point: IAutoMovieInspectionPickPoint): IAutoMovieInspectionPick =>
            pickRenderInspection({
              scene: scene.scene,
              camera,
              point,
            }),
        );
      }
    },
    (trails): void => {
      const sourceTrails = trails.filter((trail) => trail.motion !== undefined);
      if (sourceTrails.length !== 0) motionTrails = sourceTrails;
    },
    picture.placed,
    (findings): void => { markFindings = findings; },
  );
  diagnostics = appendInspectionMarkFindings(
    diagnostics, placement.name, { filmTime: call.seconds }, markFindings,
  );

  // 5. Draw through the resolved camera at the drawn raster.
  const resolved: ReturnType<typeof resolveAt> = resolveAt(call.seconds);
  configureRaster(false);
  handle.resize(width, height);
  if (composites) drawPicture(resolved.camera);
  const diagnosticLegend: readonly IAutoMovieInspectionLegendEntry[] =
    renderWithInspectionDiagnostics({
      scene: composites ? beauty.displays.overlay : scene.scene,
      diagnostics:
        delivery || (shade !== "beauty" && call.drawInspectionDiagnostics !== true)
          ? undefined
          : diagnostics,
      render: (): void => {
        if (composites) drawBeautyOverlay(beauty, resolved.camera);
        else if (shade === "beauty" || shade === "graphics")
          drawPicture(resolved.camera);
        else {
          loaded.shadeDraw ??= AutoMovieRenderInspection.prepareShadeDraw();
          loaded.shadeDraw.draw({
            renderer,
            webgl: true,
            scene: scene.scene,
            camera: resolved.camera,
            shade,
            depth: call.request.depth,
            pose: call.request.pose,
            width,
            height,
          });
        }
      },
      width,
      height,
      stroke: call.request.stroke * factor,
    });

  // 6. Queue the readback before the task ends; the metadata reads the scene
  // now, while the transfer completes after the next call may have begun.
  const packedBuffer: Uint8Array | undefined = loaded.packedBuffers.pop();
  const parts: Promise<IReadDrawResultParts> = readDrawResultParts({
    ...{ renderer, call, width, height, factor, handle, diagnosticLegend },
    scene: scene.scene,
    resolved,
    shade,
    diagnostics,
    picks,
    motionTrails,
    mouths: readDrawPlacementMouths(placement),
    ...(loaded.readBuffer === undefined
      ? {}
      : { readBuffer: loaded.readBuffer }),
    ...(packedBuffer === undefined ? {} : { packedBuffer }),
    ...(loaded.downsampler === undefined
      ? {}
      : { downsampler: loaded.downsampler }),
  }).then((read: IReadDrawResultParts): IReadDrawResultParts => {
    if (read.readBuffer !== undefined) loaded.readBuffer = read.readBuffer;
    return read;
  });
  inspection.complete();
  return { parts };
}
