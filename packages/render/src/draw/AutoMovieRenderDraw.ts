import type {
  IAutoMovieCaptureCell,
  IAutoMovieCaptureLayout,
  IAutoMovieCaptureSubject,
  IAutoMovieCaptureTime,
  IAutoMovieConstraintError,
  IAutoMovieDrawCall,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieInspectionRequest,
  IAutoMoviePlaybackLayer,
  IAutoMovieRenderSoftPropFrame,
} from "@automovie/interface";

import type { IPlanDrawCallPlan } from "../internal/draw-session/IPlanDrawCallPlan";
import { appendInspectionMarkFindings } from "../internal/diagnostic-overlays/appendInspectionMarkFindings";
import type { IPlanDrawPictureResult } from "../internal/draw-session/IPlanDrawPictureResult";
import { admitDrawControlPasses } from "../internal/draw-session/admitDrawControlPasses";
import { bindDrawSceneSoftProps } from "../internal/draw-session/bindDrawSceneSoftProps";
import { composeDrawLayers } from "../internal/draw-session/composeDrawLayers";
import { installDraw } from "../internal/draw-session/installDraw";
import { isPlainBeautyRequest } from "../internal/draw-session/isPlainBeautyRequest";
import { observePlacedInspection } from "../internal/draw-session/observePlacedInspection";
import { placeDrawLayer } from "../internal/draw-session/placeDrawLayer";
import { planDrawCall } from "../internal/draw-session/planDrawCall";
import { planDrawLayers } from "../internal/draw-session/planDrawLayers";
import { planDrawPicture } from "../internal/draw-session/planDrawPicture";
import { prepareDrawInspectionMarks } from "../internal/draw-session/prepareDrawInspectionMarks";
import { samplePlayedTrails as samplePlayedTrailsInternal } from "../internal/draw-session/samplePlayedTrails";
import { selectDrawSubject } from "../internal/draw-session/selectDrawSubject";
import type { IAutoMovieRenderDrawScene } from "./IAutoMovieRenderDrawScene";

/** Public capture and picture planning operations owned by Render's draw topic. */
export namespace AutoMovieRenderDraw {
  /** Add the original refusal of a requested inspection mark to a sample. */
  export const reportMarkFindings: typeof appendInspectionMarkFindings = appendInspectionMarkFindings;
  /**
   * Bind a subject's marks to the request before sampling.
   *
   * Read supplied marks only when marks or colour assignments require them.
   */
  export function prepareInspectionMarks(
    subject: IAutoMovieRenderDrawScene,
    request: IAutoMovieInspectionRequest,
    report?: (findings: readonly IAutoMovieConstraintError[]) => void,
  ): IAutoMovieRenderDrawScene["marks"] {
    return prepareDrawInspectionMarks(subject, request, report);
  }

  /** The capture-plan fields needed to plan one draw page call. */
  export interface IPlanCallProps {
    /** The width and height of the capture subject. */
    subject: Pick<IAutoMovieCaptureSubject, "width" | "height">;
    /** The times covered by the capture plan, in seconds. */
    times: readonly Pick<IAutoMovieCaptureTime, "seconds">[];
    /** The planned raster layout of the capture cell. */
    layout: Pick<IAutoMovieCaptureLayout, "cell">;
  }

  /** Admit control passes in requested order. */
  export function admitControlPasses(
    passes: readonly string[],
  ): ReturnType<typeof admitDrawControlPasses> {
    return admitDrawControlPasses(passes);
  }

  /**
   * Build the host draw call for one capture cell.
   *
   * A fitted view uses the full framing span. With `@follow`, fit only to the
   * cell's second.
   *
   * @param cell The capture cell's time, view and request.
   * @param plan The subject raster, plan times and cell layout.
   * @returns The draw call for the cell.
   */
  export function planCall(
    cell: Pick<IAutoMovieCaptureCell, "time" | "view" | "request">,
    plan: IPlanDrawCallPlan,
  ): IAutoMovieDrawCall {
    return planDrawCall(cell, plan);
  }

  /**
   * Plan transition layers in outgoing-to-live order.
   *
   * Return null for live-only placement. Refuse a transition that needs an
   * outgoing placement if the subject has no `seekShot`.
   *
   * @param name The subject's name, included in placement errors.
   * @param scene The subject's sequence, cut and optional seekShot.
   * @param seconds The second drawn on the playback clock.
   * @returns Transition layers, or null for a single live placement.
   */
  export function planLayers(
    name: string,
    scene: Pick<IAutoMovieRenderDrawScene, "sequence" | "cut" | "seekShot">,
    seconds: number,
  ): IAutoMoviePlaybackLayer[] | null {
    return planDrawLayers(name, scene, seconds);
  }

  /** The transition layers and placement selected for a picture. */
  export interface IPlanPicture {
    /** Transition layers, or null outside a transition. */
    layers: IAutoMoviePlaybackLayer[] | null;
    /** The layer shown most, or null outside a transition. */
    shown: IAutoMoviePlaybackLayer | null;
    /** The entry and shot placed, or null without a cut. */
    placed: Pick<IAutoMoviePlaybackLayer, "entry" | "shot"> | null;
  }

  /**
   * Choose the displayed layer and placement entry for a picture.
   *
   * Use the greater transition weight, preferring the live layer on ties.
   * Outside a transition, place the live entry and leave the shown layer null.
   *
   * @param name The subject's name, included in placement errors.
   * @param scene The subject's sequence, cut and optional seekShot.
   * @param seconds The second drawn on the playback clock.
   * @returns The transition layers, shown layer and placed entry.
   */
  export function planPicture(
    name: string,
    scene: Pick<IAutoMovieRenderDrawScene, "sequence" | "cut" | "seekShot">,
    seconds: number,
  ): IPlanDrawPictureResult {
    return planDrawPicture(name, scene, seconds);
  }

  /** One drawn transition layer with its display slot and blend weight. */
  export interface ICompositeLayer {
    /** The planned playback layer. */
    layer: IAutoMoviePlaybackLayer;
    /** Held display slot: 1 for the live layer, 0 for the outgoing one. */
    slot: 0 | 1;
    /**
     * Blend weight in (0, 1].
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    weight: number;
  }

  /** The layers a transition picture draws, in plan order. */
  export interface ILayerComposition {
    /** Every layer of positive weight; empty at a fade's cleared midpoint. */
    layers: readonly ICompositeLayer[];
    /** The drawn layers other than the shown one, placed before it. */
    beforeShown: readonly ICompositeLayer[];
    /** The shown layer when it has positive weight, otherwise null. */
    shown: ICompositeLayer | null;
  }

  /**
   * Compose positive-weight transition layers in plan order.
   *
   * Use slot 0 for the outgoing layer and 1 for live. Place the shown layer last.
   * Return null outside a transition.
   */
  export function composeLayers(
    layers: readonly IAutoMoviePlaybackLayer[] | null,
    shown: IAutoMoviePlaybackLayer | null,
  ): AutoMovieRenderDraw.ILayerComposition | null {
    return composeDrawLayers(layers, shown);
  }

  /**
   * Sample bounded world-origin trails for the paths matching the drawn pose.
   * Each time uses the entry the film picture actually shows. Entry changes,
   * declared playback breaks and missing samples separate segments. An object
   * or ancestor change also starts a segment unless the producer authorizes the
   * same supported origin within that occurrence. Positions are sampled world
   * metres. Stationary segments describe only sampled positions. With
   * `inspectMotionTrail`, each sample can also carry the source route, exact
   * shot clock, placed forward, delivery-camera projection and selected support
   * observation. Changes in route or support identity split segments.
   *
   * An empty trail request takes no placements. Invalid time or more than 16
   * patterns rejects before placement, and more than 64 selected paths rejects
   * before sampling. Selection first places the drawn second; sampling then
   * shares one awaited placement across paths at each planned second. The
   * caller must place the drawn second again before observing or painting it.
   * An optional current check stops obsolete work between placements and
   * discards its results.
   */
  export const samplePlayedTrails: typeof samplePlayedTrailsInternal = samplePlayedTrailsInternal;

  /**
   * Read producer-owned soft props after each placement.
   *
   * Pass the output second. After `seekShot`, the producer describes the placed
   * shot at its shot-local time.
   */
  export function bindAutoMovieDrawSceneSoftProps(
    subject: IAutoMovieRenderDrawScene,
    read: (seconds: number) => readonly IAutoMovieRenderSoftPropFrame[],
  ): IAutoMovieRenderDrawScene {
    return bindDrawSceneSoftProps(subject, read);
  }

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
   *    shade by `AutoMovieDrawBeauty`, whose stages give a subject's optics and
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
  export const installAutoMovieDraw: typeof installDraw = installDraw;

  /**
   * Recognize beauty requests without inspection changes.
   *
   * Plain beauty uses the delivery frame's draw path.
   */
  export function isAutoMoviePlainBeautyRequest(
    request: IAutoMovieInspectionRequest,
  ): boolean {
    return isPlainBeautyRequest(request);
  }

  /**
   * Observe diagnostics on the original settled scene and delivery camera.
   *
   * Call after seek and before inspection. Capture and delivery may supply a
   * raster audit context. Outgoing `seekShot` samples have no film-clock `place`.
   * Refuse diagnostics whose time or frame does not match the sample.
   *
   * @param subject Subject whose placement has completed.
   * @param seconds Film second at which the subject was placed.
   * @param mode Host that requested this observation.
   * @param auditRaster Optional offscreen renderer and sample factor for a
   *   capture or delivery.
   * @param byShot Whether the subject was placed by `seekShot`; absent or false
   *   for `seek`.
   * @returns The producer's findings and coverage at the subject clock, or
   *   undefined when diagnostics are absent.
   * @throws {Error} If the producer returns another sample's time or frame.
   */
  export function observeAutoMoviePlacedInspection(
    subject: IAutoMovieRenderDrawScene,
    seconds: number,
    mode: IAutoMovieRenderDrawScene.IPlacedSample["mode"],
    auditRaster?: IAutoMovieRenderDrawScene.IPlacedSample["auditRaster"],
    byShot: boolean = false,
  ): IAutoMovieInspectionDiagnostics | undefined {
    return observePlacedInspection(subject, seconds, mode, auditRaster, byShot);
  }

  /**
   * Place a draw subject as one layer of its film picture shows it at an output
   * second: on that layer's own entry clock, never on another entry's.
   *
   * Without a layer or a `cut` the subject is placed by `seek`, the only clock
   * it has. Otherwise, at an output second inside the entry's live span, from
   * its start to the next entry's, where `playbackEntryAt` resolves it, `seek`
   * places that entry on its own clock. At any other second, a transition's
   * outgoing tail, a shutter sample or trail time before the in-point, the
   * film's first frame included, or a trail time after the out-point,
   * `seekShot` places the layer's shot at `playbackEntryTime` of its entry,
   * with the output second for the film-clock readings. Outside the trimmed
   * span that time runs into the entry's handles, the shot's own source before
   * the trim's start or after its end, as an editor's handle frames supply a
   * shot's edge; beyond the shot's own ends the shot answers as its clips
   * clamp, holding their end states. So a frame or a trail at a hard cut shows
   * only the entry's own shot.
   *
   * A subject without `seekShot`, which only a transition requires and whose
   * transitions `AutoMovieRenderDraw.planLayers` refuses, has no clock but
   * `seek`: a second outside the entry's live span is held at the nearest
   * second the entry is live at, its in-point or the last representable second
   * before the next entry's start, so a cut's first frame shows nothing of the
   * previous shot and only its shutter trail is shorter.
   *
   * @param name The subject's name, which an error names.
   * @param scene The created subject.
   * @param layer The layer's entry and shot, or null for a subject placed on
   *   the film clock alone.
   * @param seconds The output second placed: the drawn one, a sample's or a
   *   trail's.
   * @returns The subject's placement promise.
   */
  export const placeAutoMovieDrawLayer: typeof placeDrawLayer = placeDrawLayer;

  /**
   * Select the named subject, or the only subject when no name is supplied.
   *
   * Refuse an empty set, an unknown name or an omitted ambiguous name.
   */
  export function selectAutoMovieDrawSubject(
    offered: readonly string[],
    name: string | null,
  ): string {
    return selectDrawSubject(offered, name);
  }
}
