import type {
  IAutoMovieFilmBeautyComposition,
  IAutoMovieFilmBeautyLayer,
  IAutoMovieFilmOptics,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IFilmResponseStage } from "../internal/film-compositing/IFilmResponseStage";
import { accumulateFilmResponseSample } from "../internal/film-compositing/accumulateFilmResponseSample";
import { createFilmResponseStage } from "../internal/film-compositing/createFilmResponseStage";
import { disposeFilmResponseStage } from "../internal/film-compositing/disposeFilmResponseStage";
import { drawFilmResponseStage } from "../internal/film-compositing/drawFilmResponseStage";
import { planFilmGlareImplementation } from "../internal/film-compositing/planFilmGlareImplementation";
import { resolveFilmBeautyCompositionImplementation } from "../internal/film-compositing/resolveFilmBeautyCompositionImplementation";
import type { AutoMovieRenderFilmAlpha } from "./AutoMovieRenderFilmAlpha";
import type { IAutoMovieRenderFilmGlareKernel } from "./IAutoMovieRenderFilmGlareKernel";
import type { IAutoMovieRenderFilmResponseRenderer } from "./IAutoMovieRenderFilmResponseRenderer";

/**
 * The beauty stage of a directly rendered film: draw a scene's linear light
 * into a half-float target and give it a camera's response in one final pass.
 *
 * `draw` with optics:
 *
 * 1. Renders the scene into a linear half-float target at the drawn raster with
 *    the renderer's own curve at none and its exposure at one, whatever the
 *    host set, so `IAutoMovieFilmOptics` alone decides the response; the
 *    scene's background, fog, image lighting and shadows draw as they would to
 *    the canvas;
 * 2. With a glare strength above zero, box-filters a pyramid of the frame as
 *    deep
 *    as the widest kernel needs and blurs each kernel at the level
 *    `AutoMovieRenderFilmResponseStage.planGlare` gives it, rows then columns;
 * 3. Draws one full-frame quad into the target the host had set (the canvas for
 *    the draw host and the inspector) that applies the glare,
 *    `AutoMovieEngineFilmResponse.autoMovieFilmResponseMatrix`, the tone curve,
 *    the sRGB encoding and the grade, and writes the linear frame's depth;
 * 4. Draws the display overlays last over that picture, with the scene's depth
 *    occluding them: every drawn object whose materials all set `toneMapped:
 *    false`, the convention by which inspection colours, marks and witness
 *    boxes state display colours rather than scene light. They are left out of
 *    step 1, so under optics they cast no shadow.
 *
 * A sampled film's second replaces step 1 with `accumulate`, once per sub-frame
 * sample, and then `draw` with `accumulated: true`. A scene carrying a medium
 * (`applySceneMedium`) is marched by `applyFilmMediumPass` right after each
 * linear render; without optics such a scene is refused, since only the linear
 * target can carry it.
 *
 * With `alpha`, for a picture over a transparent clear, the linear target's
 * alpha is the scene's coverage and its colour is associated with it. Every
 * step carries it as `AutoMovieRenderFilmResponseShaders` states: the samples'
 * average, the glare and the medium act on associated colour and alpha, and the
 * final pass gives exposure, white balance, the tone curve, the encoding and
 * the grade to straight colour and writes it associated with the unchanged
 * alpha, the convention the renderer's own canvas draws use. Without `alpha`
 * the picture is opaque and drawn exactly as before.
 *
 * Without optics `draw` is one `renderer.render` into the current target,
 * exactly what the host drew before the stage existed. The renderer's target,
 * curve, exposure, clear policy and shadow-map updates, the scene's background,
 * and every object and camera layer mask it changes are restored before it
 * returns or throws.
 *
 * GPU targets and programs are made on the first draw with optics, resized when
 * the raster changes, and released by `dispose`. Every fragment reads only its
 * own pixel's texels and the uniforms of this draw, so a frame depends on
 * nothing drawn before it. A pyramid level whose parent has an odd side is
 * rounded up, so that level's box is misaligned by under one of its pixels;
 * frame edges repeat their border texels into the blur.
 */
export class AutoMovieRenderFilmResponseStage {
  /**
   * Plan the pyramid level and separable Gaussian taps used to blur glare for a
   * linear frame of the given height. The taps are sampled at whole level-pixel
   * offsets and normalized so the centre plus twice the remaining weights sums
   * to one. The pyramid blur and bilinear readback variance are subtracted from
   * the requested deviation, preserving its second moment.
   *
   * Throws when `height` is not a positive safe integer.
   */
  public static planGlare(height: number): IAutoMovieRenderFilmGlareKernel[] {
    return planFilmGlareImplementation(height);
  }

  /**
   * Resolve a builder-sampled beauty layer list into one explicit compositor.
   *
   * One fractional layer means color over black, while two complementary layers
   * retain the existing cross-dissolve. Invalid weights and cardinalities are
   * refused by name instead of being clamped or rendered as an opaque shot.
   */
  public static resolveBeautyComposition<
    Layer extends IAutoMovieFilmBeautyLayer,
  >(layers: readonly Layer[]): IAutoMovieFilmBeautyComposition<Layer> {
    return resolveFilmBeautyCompositionImplementation(layers);
  }

  /** The stage's targets, programs and shared uniform values. */
  private readonly stage_: IFilmResponseStage;

  /**
   * Make the stage's programs; no GPU resource is allocated until the first
   * draw with optics.
   */
  public constructor() {
    this.stage_ = createFilmResponseStage();
  }

  /**
   * The final pass's program, whose uniforms carry the response of the last
   * draw with optics.
   */
  public get final(): THREE.RawShaderMaterial {
    return this.stage_.final;
  }

  /**
   * Draw `scene` through `camera` into the renderer's current target at `width`
   * by `height` pixels, with the response of `optics`, or plainly when it is
   * absent.
   */
  public draw(props: AutoMovieRenderFilmResponseStage.IDrawProps): void {
    drawFilmResponseStage(this.stage_, props);
  }

  /**
   * Render sample `index` of `count` sub-frame samples of one second, placed by
   * the caller in sample order, and add it to the running average that `draw`
   * with `accumulated: true` then responds to. The sum itself is
   * `addFilmSample`'s.
   */
  public accumulate(
    props: Omit<
      Parameters<AutoMovieRenderFilmResponseStage["draw"]>[0],
      "optics" | "accumulated"
    > &
      AutoMovieRenderFilmResponseStage.IAccumulationSample,
  ): void {
    accumulateFilmResponseSample(this.stage_, props);
  }

  /** Release the stage's targets, programs and quad. */
  public dispose(): void {
    disposeFilmResponseStage(this.stage_);
  }
}
export namespace AutoMovieRenderFilmResponseStage {
  /** Inputs for drawing a scene with the film's response. */
  export interface IDrawProps {
    /** The renderer, whose current target receives the picture. */
    renderer: IAutoMovieRenderFilmResponseRenderer;
    /** The scene drawn. */
    scene: THREE.Scene;
    /** The camera drawn through. */
    camera: THREE.Camera;
    /** The film's response at the drawn second; absent draws plainly. */
    optics: IAutoMovieFilmOptics | undefined;
    /** The drawn second, which a refusal of `optics` names. */
    seconds: number;
    /** Drawn raster width in pixels. */
    width: number;
    /** Drawn raster height in pixels. */
    height: number;
    /**
     * True when `accumulate` has just averaged this second's sub-frame samples
     * into the linear target: step 1 is skipped and the response is given to
     * that average, whose depth is the last sample's. Absent or false renders
     * the scene once.
     */
    accumulated?: boolean;
    /**
     * How the picture's alpha is kept, for a picture drawn over a transparent
     * clear; absent writes an opaque picture, alpha 1, as before alpha was
     * carried.
     */
    alpha?: AutoMovieRenderFilmAlpha;
  }

  /** Which sub-frame sample of one second `accumulate` renders. */
  export interface IAccumulationSample {
    /** The film's response at the frame's second. */
    optics: IAutoMovieFilmOptics;
    /**
     * This sample's index, from 0.
     *
     * @minimum 0
     * @multipleOf 1
     */
    index: number;
    /**
     * The number of samples of the second, at least 2.
     *
     * @minimum 2
     * @multipleOf 1
     */
    count: number;
  }
}
