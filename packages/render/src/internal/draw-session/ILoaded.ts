import * as THREE from "three";

import type { AutoMovieRenderDrawFilm } from "../../draw/AutoMovieRenderDrawFilm";
import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { AutoMovieRenderInspection } from "../../scene/AutoMovieRenderInspection";
import { resolveInspectionCameraView } from "../camera-inspection/resolveInspectionCameraView";
import type { IDrawBeauty } from "../film-compositing/IDrawBeauty";
import type { IDrawDownsampler } from "./IDrawDownsampler";
import type { IDrawPlacement } from "./IDrawPlacement";
import { createDrawInspection } from "./createDrawInspection";

/**
 * The created subject and the page's renderer.
 */
export interface ILoaded {
  /**
   * The subject's name.
   */
  name: string;

  /**
   * The created subject.
   */
  scene: IAutoMovieRenderDrawScene;

  /**
   * The renderer, on a canvas never attached to the document.
   */
  renderer: THREE.WebGLRenderer;

  /** Logical renderer size read before each raster configuration. */
  rasterSize: THREE.Vector2;

  /**
   * The subject's placement, inspection and dialogue mouths.
   */
  placement: IDrawPlacement;

  /** Stock inspection reuse for consecutive draws on this page. */
  inspection: ReturnType<typeof createDrawInspection>;

  /**
   * The beauty pass's stages and a transition's held layers; they allocate
   * nothing for a subject that never asks for them.
   */
  beauty: IDrawBeauty;

  /** The beauty stages as a picture draws through them, bound once. */
  port: AutoMovieRenderDrawFilm.IBeauty;

  /** The shown picture, including its picks and camera record. */
  resolveView: typeof resolveInspectionCameraView;

  /** Preparation draws a held transition layer or shutter samples. */
  resolvePreparedView: typeof resolveInspectionCameraView;

  /** Reusable `gl.readPixels` buffer sized to the drawn supersampled raster. */
  readBuffer?: Uint8Array;

  /**
   * Downsampled top-down RGBA buffers sized to the output raster that no call
   * in flight holds: a call takes one for its readback and returns it once its
   * bytes are encoded or sent.
   */
  packedBuffers: Uint8Array[];

  /**
   * Settles when the latest call has queued its readback. Calls place and draw
   * one at a time in arrival order and overlap only while reading back, so a
   * host that sends the next call early overlaps this readback with that
   * placement.
   */
  queue: Promise<undefined>;

  /** Lazy WebGL2 GPU 1x / 2x2 filter and async PBO readback helper. */
  downsampler?: IDrawDownsampler;

  /** Lazy pipeline the structural passes draw through. */
  shadeDraw?: AutoMovieRenderInspection.IPreparedShadeDraw;
}
