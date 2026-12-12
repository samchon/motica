import type {
  IAutoMovieBuildup,
  IAutoMovieCaptureInstant,
  IAutoMovieClassifyPlaybackBoundary,
  IAutoMovieConstraintError,
  IAutoMovieDeliveryContentAudit,
  IAutoMovieDialogueMouths,
  IAutoMovieFilmOptics,
  IAutoMovieFilmShading,
  IAutoMovieFilmSound,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMark,
  IAutoMovieMixFilmSound,
  IAutoMoviePlaybackEvent,
  IAutoMoviePlaybackTimeline,
  IAutoMovieSequence,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IAutoMovieRenderDrawView } from "./IAutoMovieRenderDrawView";
import type { IAutoMovieRenderMotionTrailSource } from "./IAutoMovieRenderMotionTrailSource";

/**
 * A subject made ready to draw: its scene, its delivery camera, its clock and
 * raster, and how to put it at a second.
 *
 * The draw function holds one for the life of the page. Before every picture it
 * places the subject by `seek`, or by `seekShot` for a transition's outgoing
 * shot, and waits for it, then asks `marks` for the same second, applies the
 * cell's inspection to `scene`, and draws through the camera the cell's view
 * resolves to. A production's film and a motion case both fit it; nothing in it
 * names what kind of subject it is.
 *
 * Every reader, `marks`, `views`, `optics`, `shading`, `inspectPlaced` and
 * `beforeDraw`, describes the subject as last placed, by `seek` or `seekShot`,
 * and is asked right after that placement; its `seconds` is the output second
 * drawn. After `seekShot` it describes the placed shot at its own shot-local
 * time, so a transition's outgoing tail takes its own exposure, white balance,
 * focus and feeds, not the live entry's. Only what the subject reads on the
 * output clock, such as the dialogue mouths, follows `seconds`.
 *
 * @template TRenderer The renderer `beforeDraw` receives: the one the picture
 *   is drawn with, the page's `THREE.WebGLRenderer` unless a caller draws with
 *   another. A consumer that never calls `beforeDraw` takes
 *   `IAutoMovieRenderDrawScene<never>`, which a scene for any renderer
 *   satisfies.
 */
export interface IAutoMovieRenderDrawScene<TRenderer = THREE.WebGLRenderer> {
  /** The scene drawn, owned by the subject until `dispose`. */
  scene: THREE.Scene;

  /** Delivery camera used by `film`; other views borrow its field of view and clips. */
  camera: THREE.PerspectiveCamera;

  /** Running time in seconds. */
  durationSeconds: number;

  /** Frames per second of the subject's own grid. */
  fps: number;

  /** Width in pixels of every picture drawn of the subject. */
  width: number;

  /** Height in pixels of every picture drawn of the subject. */
  height: number;

  /** Optional source intent for auditing the delivered file. */
  delivery?: IAutoMovieDeliveryContentAudit.IIntent;

  /** Supply authored sound for the delivered soundtrack. */
  sound?: IAutoMovieFilmSound;

  /**
   * Lower the events the subject's shots realize onto its frame grid, mixed
   * with `sound`, or alone without it; the description reads it once.
   */
  soundEvents?: () => IAutoMovieMixFilmSound.IEvents;

  /** Prepare the film's placed sounds and return findings with the admitted events. */
  prepareSoundEvents?: () => IAutoMovieMixFilmSound.IEventPreparation;

  /** Supply the sequence entries on the output clock for delivery records. */
  cut?: IAutoMoviePlaybackTimeline;

  /**
   * Supply the sequence behind the cut for transition drawing.
   *
   * Without a sequence or cut, draw the live placement. Beauty and graphics
   * compose the transition layers. Other inspection state follows the shown
   * layer, placed last. Draw diagnostics over the result at full strength.
   */
  sequence?: IAutoMovieSequence;

  /** Named review cameras place in world metres after the subject is placed. */
  views?: Readonly<
    Record<string, (seconds: number) => IAutoMovieRenderDrawView>
  >;

  /** Named times included in captions and capture records. */
  instants?: readonly IAutoMovieCaptureInstant[];

  /**
   * Supply one record per played source event occurrence.
   *
   * Capture uses the source id and sequence entry to resolve the output second.
   */
  playedCues?: readonly IAutoMoviePlaybackEvent[];

  /**
   * Supply build-up stages with part patterns matching drawn objects.
   *
   * Capture plans one cell per stage when requested.
   */
  buildup?: IAutoMovieBuildup;

  /**
   * Declare kinds even when their marks are absent at the current second.
   *
   * `marks` supplies geometry, styles and any additional kinds.
   */
  markKinds?: readonly string[];

  /**
   * Reference images loaded and disposed by the subject.
   *
   * An underlay request can place one on the stage floor.
   */
  references?: Readonly<Record<string, THREE.Texture>>;

  /** Supply marks for the last placed second. */
  marks?: (seconds: number) => readonly IAutoMovieMark[];

  /**
   * Bind the mark reader to requested kinds.
   *
   * Declared kinds may be skipped when unselected. Keep undeclared kinds for
   * colour admission. Use `marks` for full subject discovery.
   */
  prepareMarks?: (
    asks: (kind: string) => boolean,
    report?: (findings: readonly IAutoMovieConstraintError[]) => void,
  ) => NonNullable<IAutoMovieRenderDrawScene["marks"]>;

  /**
   * Read source observations after a trail seek.
   *
   * Read once per object and second. With no trail paths, skip these reads.
   */
  inspectMotionTrail?: IAutoMovieRenderMotionTrailSource;

  /** Split trails at shot-local breaks in the subject's sequence. */
  trailDiscontinuities?: IAutoMovieClassifyPlaybackBoundary.IProps["discontinuities"];

  /**
   * Supply the placed shot's camera response for beauty and graphics.
   *
   * Read immediately after seek. Omission uses the renderer's default curve.
   * Refuse out-of-range fields at the sampled second.
   */
  optics?: (seconds: number) => IAutoMovieFilmOptics;

  /**
   * Supply indirect shading for beauty draws and their sub-frame samples.
   *
   * Require optics at the same second. Omission leaves scene lighting.
   */
  shading?: (seconds: number) => IAutoMovieFilmShading;

  /**
   * Observe the settled scene before inspection changes it.
   *
   * Read synchronously after the shown shot is ready.
   */
  inspectPlaced?: (
    sample: IAutoMovieRenderDrawScene.IPlacedSample,
  ) => IAutoMovieInspectionDiagnostics;

  /**
   * Run host-renderer work after placing each frame, layer or sub-frame sample.
   *
   * Run against original materials before applying the pass. Restore the host's
   * render target before returning.
   */
  beforeDraw?: (renderer: TRenderer, seconds: number) => void;

  /**
   * Accept a dialogue track once before capture or delivery.
   *
   * Read it on the output clock during placement. Omission leaves mouths
   * untracked for delivery. The interactive inspector supplies no track.
   */
  speak?(mouths: IAutoMovieDialogueMouths): void;

  /**
   * Place the delivery camera and every object at the requested second.
   *
   * Resolve when the updated scene and textures are ready. Inspection then
   * binds against the replacement objects.
   */
  seek(seconds: number): Promise<void>;

  /**
   * Place the shot and camera on the shot clock and resolve when ready.
   *
   * Read dialogue on the output clock. Allow samples in the shot handles,
   * clamped beyond the source bounds. Transitions require this path and place
   * the shown shot last.
   */
  seekShot?(shot: string, time: number, seconds: number): Promise<void>;

  /**
   * Match an awaited `seek` without asynchronous work.
   *
   * Inspection uses this to sample motion and restore the drawn second.
   */
  place?(seconds: number): void;

  /** Release the scene's resources when the page is done with it. */
  dispose(): void;
}

/** Types shared by the draw and review hosts of a placed subject. */
export namespace IAutoMovieRenderDrawScene {
  /**
   * The same settled delivery scene for any host, before the view or overlays
   * select what the audience sees.
   */
  export interface IPlacedSample {
    /** Film time with an exact delivery frame when available. */
    readonly time: IAutoMovieInspectionDiagnostics.ITime;

    /** Source time window represented by this diagnostic review frame. */
    readonly witnessWindow?: IAutoMovieInspectionDiagnostics.IInterval;

    /** The subject's settled world scene. Borrowed for this sample. */
    readonly scene: THREE.Scene;

    /** The delivery camera and its projection at the subject's raster. */
    readonly camera: THREE.PerspectiveCamera;

    /** Delivery raster width in pixels before supersampling. */
    readonly width: number;

    /** Delivery raster height in pixels before supersampling. */
    readonly height: number;

    /** Which host placed this scene. The Viewer samples actual painted frames. */
    readonly mode: "viewer" | "capture" | "delivery";

    /**
     * The subject's synchronous placement, when it offers one and this sample
     * was placed by `seek`; absent for a shot placed by `seekShot`, whose clock
     * it cannot reach. A caller that places another second must place this
     * sample's second again before returning.
     */
    readonly place?: (seconds: number) => void;

    /**
     * Scratch render access for the offscreen capture and delivery audits,
     * absent in the Viewer. Restore renderer and scene state before returning.
     */
    readonly auditRaster?: IPlacedSampleAuditRaster;
  }

  /** The auditRaster object of {@link IPlacedSample}. */
  export type IPlacedSampleAuditRaster = {
    /** The renderer used for the actual offscreen delivery. */
    readonly renderer: THREE.WebGLRenderer;

    /** Native samples along each side of an output pixel. */
    readonly factor: 1 | 2;
  };
}
