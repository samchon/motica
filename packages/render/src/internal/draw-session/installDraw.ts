import type {
  IAutoMovieDialogueMouthTrack,
  IAutoMovieDrawCall,
  IAutoMovieDrawDescription,
  IAutoMovieDrawResult,
} from "@automovie/interface";
import * as THREE from "three";

import type { AutoMovieRenderDrawSubjects } from "../../draw/AutoMovieRenderDrawSubjects";
import type { IAutoMovieRenderDrawFunction } from "../../draw/IAutoMovieRenderDrawFunction";
import type { IAutoMovieRenderDrawGlobal } from "../../draw/IAutoMovieRenderDrawGlobal";
import type { IAutoMovieRenderDrawProps } from "../../draw/IAutoMovieRenderDrawProps";
import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderDrawSubject } from "../../draw/IAutoMovieRenderDrawSubject";
import { prepareInspectionCameraViewResolver } from "../camera-inspection/prepareInspectionCameraViewResolver";
import { resolveInspectionCameraView } from "../camera-inspection/resolveInspectionCameraView";
import type { IDrawBeauty } from "../film-compositing/IDrawBeauty";
import { compositeBeautyLayers } from "../film-compositing/compositeBeautyLayers";
import { createDrawBeauty } from "../film-compositing/createDrawBeauty";
import { disposeDrawBeauty } from "../film-compositing/disposeDrawBeauty";
import { drawBeautyLayer } from "../film-compositing/drawBeautyLayer";
import { drawBeautyPlate } from "../film-compositing/drawBeautyPlate";
import { holdBeautyLayer } from "../film-compositing/holdBeautyLayer";
import { sampleDrawBeauty } from "../film-compositing/sampleDrawBeauty";
import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import { DRAW_GLOBALS } from "./DRAW_GLOBALS";
import type { IDrawPlacement } from "./IDrawPlacement";
import type { ILoaded } from "./ILoaded";
import { createDrawDownsampler } from "./createDrawDownsampler";
import { createDrawInspection } from "./createDrawInspection";
import { createDrawPlacement } from "./createDrawPlacement";
import { describeDrawScene } from "./describeDrawScene";
import { disposeDrawDownsampler } from "./disposeDrawDownsampler";
import { drawCall } from "./drawCall";
import { drawCallToEndpoint } from "./drawCallToEndpoint";
import { restoreDrawPlacement } from "./restoreDrawPlacement";
import { selectDrawSubject } from "./selectDrawSubject";
import { speakDrawPlacement } from "./speakDrawPlacement";

/**
 * Install the draw-only function on a page: read the props the host injected,
 * and answer `describe` and `draw` for the subject they name, drawing
 * offscreen with no interface.
 *
 * The page's script calls it once with its module's `subjects`. The subject
 * is created on the first call, with one WebGL renderer on a canvas that is
 * never attached to the document, without antialiasing. A draw then:
 *
 * 1. Admits the background: `transparent` only for `beauty`; the `graphics`
 *    plate is always drawn over a transparent background, so its alpha is the
 *    graphics' coverage. Before each layer is drawn the canvas is sized to
 *    the drawn raster, the call's raster or for the `beauty` shade twice each
 *    side, and cleared to alpha 0 for a transparent picture or 1 otherwise;
 * 2. For a fitted view, places and inspects each framing second through
 *    `AutoMovieRenderDrawPlacement`, as the shot that second's picture shows,
 *    and frames the union of what the inspection leaves drawn, or its focus,
 *    measured once per view and selection;
 * 3. Plans the second through `AutoMovieRenderDrawFilm`: the shot it shows,
 *    `playbackShownLayer` of the layers `AutoMovieRenderDraw.planLayers`
 *    gives, and, for the film picture, a delivered or plain `beauty` picture
 *    or `graphics` plate, a transition's layers. Every layer of positive
 *    weight but the shown one is placed on its own entry's clock, drawn and
 *    held, and a sampled film's shutter and lens samples of the shown layer
 *    are accumulated, each on that layer's own clock;
 * 4. Places the second itself through `AutoMovieRenderDrawPlacement.inspect`,
 *    which restores the previous inspection and places the shown layer on its
 *    own entry's clock, at each of the request's trail times and then at the
 *    call's second, by `seekShot` when it is a transition's outgoing shot, so
 *    marks, trails, diagnostics, mouths, the camera record and every
 *    structural pass follow the shot on screen. When the subject supplies
 *    diagnostics, the draw observes the settled scene on the requested
 *    diagnostic passes before applying the fresh inspection. Consecutive
 *    draws of the same settled stock film sample reuse that observation.
 *    Drawing uses each call's placement. The subject's `beforeDraw` runs
 *    after each placement, including transition layers and sub-frame samples,
 *    before the render mode applies;
 * 5. Draws through the camera `AutoMovieRenderInspectionCamera.resolveView`
 *    gives, mark lines at the supersampling factor's width: the `beauty`
 *    shade by `createDrawBeauty`'s picture, whose stages give a subject's optics and
 *    shading their response; the `graphics` plate by its `plate`; every other
 *    pass straight to the canvas. A film picture inside a transition holds
 *    the shown layer too and composites the held layers by their weights
 *    through `renderFilmFrame`, toward alpha 0 over a transparent background
 *    and for the plate, then draws the witness cubes of the shown shot's
 *    diagnostics over the composite at full strength;
 * 6. Reads the picture back and assembles the result by `readDrawResultParts`.
 *
 * It reads the renderer's own canvas back in the same task. Without optics
 * the scene is drawn straight to the canvas, so colour conversion and tone
 * mapping are the ones the interactive page applies to its canvas; with
 * optics the stage's final pass writes the canvas, so the response is the
 * film's whatever the renderer's own curve and exposure. The film camera's
 * aspect is set to the picture's, as the page sets it to its canvas. A
 * picture outside every transition is drawn exactly as a subject without a
 * sequence is, except that a shutter sample or a trail time outside the live
 * entry's span, the film's first frame included, places that entry rather
 * than another shot, its handle by `seekShot` or without `seekShot` its
 * nearest live second by `seek`, and that a fitted view's framing second
 * inside a transition is placed as that transition's picture shows it,
 * through `seekShot`. Without `seekShot`, such a framing second is refused
 * like any picture inside a transition, which refuses the fitted view's every
 * cell.
 *
 * `speak` hands a subject with `speak` the film's dialogue mouths; each
 * result's `mouths` are what the subject read for the drawn second.
 *
 * ```ts
 * import { AutoMovieRenderDraw } from "@automovie/render";
 *
 * import { subjects } from "./subjects";
 *
 * AutoMovieRenderDraw.installAutoMovieDraw(subjects);
 * ```
 */
export function installDraw<Props = unknown>(
  subjects: AutoMovieRenderDrawSubjects<Props | null>,
  target: IAutoMovieRenderDrawGlobal<Props | null> = globalThis,
): void {
  // The host injects the props its own subjects take, by the page contract.
  const injected: IAutoMovieRenderDrawProps<Props | null> = target[
    DRAW_GLOBALS.props
  ] ?? {
    subject: null,
    props: null,
  };
  // Publish one preparation promise when the first call needs a scene.
  let loading: Promise<ILoaded> | undefined;
  function load(): Promise<ILoaded> {
    return (loading ??= Promise.resolve().then(async (): Promise<ILoaded> => {
      const offered: Readonly<Record<string, IAutoMovieRenderDrawSubject>> =
        subjects(injected.props);
      const name: string = selectDrawSubject(
        Object.keys(offered),
        injected.subject,
      );
      const scene: IAutoMovieRenderDrawScene = await offered[name]!.create();
      const renderer: THREE.WebGLRenderer = new THREE.WebGLRenderer({
        antialias: false,
        // The drawing buffer carries alpha for transparent output.
        alpha: true,
        preserveDrawingBuffer: false,
      });
      renderer.setPixelRatio(1);
      const beauty: IDrawBeauty = createDrawBeauty(renderer);
      // Every reader places through the placement's counting subject, so a
      // later pass at a standing second and shot can keep that placement.
      const placement: IDrawPlacement = createDrawPlacement(
        name,
        scene,
        renderer,
        true,
      );
      return {
        name,
        scene: placement.scene,
        renderer,
        rasterSize: new THREE.Vector2(),
        placement,
        inspection: createDrawInspection(),
        beauty,
        port: {
          sample: (layer) => sampleDrawBeauty(beauty, layer),
          draw: (props): void => drawBeautyLayer(beauty, props),
          plate: (props): void => drawBeautyPlate(beauty, props),
          hold: (slot: number): void => holdBeautyLayer(beauty, slot),
          composite: (layers, transparent: boolean): void =>
            compositeBeautyLayers(beauty, layers, transparent),
        },
        resolveView: prepareInspectionCameraViewResolver(),
        resolvePreparedView: prepareInspectionCameraViewResolver(),
        downsampler: createDrawDownsampler(renderer),
        packedBuffers: [],
        queue: Promise.resolve(undefined),
      };
    }));
  }

  const draw: IAutoMovieRenderDrawFunction = {
    describe: async (): Promise<IAutoMovieDrawDescription> => {
      const loaded: ILoaded = await load();
      const context: WebGLRenderingContext | WebGL2RenderingContext =
        loaded.renderer.getContext();
      const debug: WEBGL_debug_renderer_info | null = context.getExtension(
        "WEBGL_debug_renderer_info",
      );
      return {
        subject: describeDrawScene(loaded.name, loaded.scene),
        renderer: String(
          context.getParameter(
            debug === null ? context.RENDERER : debug.UNMASKED_RENDERER_WEBGL,
          ),
        ),
      };
    },
    speak: async (track: IAutoMovieDialogueMouthTrack): Promise<void> => {
      const loaded: ILoaded = await load();
      loaded.inspection.clear();
      speakDrawPlacement(loaded.placement, track);
    },
    draw: async (call: IAutoMovieDrawCall): Promise<IAutoMovieDrawResult> =>
      drawCall(await load(), call),
    drawToEndpoint: async (
      call: IAutoMovieDrawCall,
      endpoint: string,
    ): Promise<IAutoMovieDrawResult> =>
      drawCallToEndpoint(await load(), call, endpoint),
  };
  target[DRAW_GLOBALS.draw] = draw;

  // Leaving the page releases what it holds.
  target.addEventListener?.(
    "pagehide",
    (): void => {
      void loading
        ?.catch((): undefined => undefined)
        .then((loaded: ILoaded | undefined): void => {
          if (loaded === undefined) return;

          loaded.resolveView = resolveInspectionCameraView;
          loaded.resolvePreparedView = resolveInspectionCameraView;
          restoreRenderModeState([
            (): void => restoreDrawPlacement(loaded.placement),
            (): void => loaded.scene.dispose(),
            (): void => disposeDrawBeauty(loaded.beauty),
            (): void => {
              if (loaded.downsampler !== undefined)
                disposeDrawDownsampler(loaded.downsampler);
            },
            (): void => {
              loaded.shadeDraw?.dispose();
            },
            // The renderer owns the scene's transmission targets.
            (): void => loaded.renderer.dispose(),
          ]);
        });
    },
    { once: true },
  );
}
