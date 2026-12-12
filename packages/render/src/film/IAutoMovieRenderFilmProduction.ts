import type {
  IAutoMovieActingRhythmError,
  IAutoMovieConstraintError,
  IAutoMovieCompiledEffect,
  IAutoMovieContactReceipt,
  IAutoMovieDeliveryContentAudit,
  IAutoMovieDialogueMouths,
  IAutoMovieFilmOptics,
  IAutoMovieFilmShading,
  IAutoMovieFilmSound,
  IAutoMovieFluidDomain,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMotionError,
  IAutoMovieLowerFilmSoundEvents,
  IAutoMovieMark,
  IAutoMoviePathLocomotion,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalOwnershipEvent,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSupportWrench,
  IAutoMovieRenderSoftPropFrame,
  IAutoMovieShot,
  IAutoMovieSoundPropagationProfile,
  IAutoMovieWaterFeature,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IAutoMovieRenderDrawScene } from "../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderDrawView } from "../draw/IAutoMovieRenderDrawView";
import type { AutoMovieRenderInspection } from "../scene/AutoMovieRenderInspection";
import type { AutoMovieRenderInspectionCamera } from "../scene/AutoMovieRenderInspectionCamera";
import type { IAutoMovieRenderMaterialLibrary } from "../scene/IAutoMovieRenderMaterialLibrary";
import type { IAutoMovieRenderObservePlacedSceneCheck } from "../scene/IAutoMovieRenderObservePlacedSceneCheck";
import type { IAutoMovieRenderSelectPlacedChecksContinuity } from "../scene/IAutoMovieRenderSelectPlacedChecksContinuity";

/**
 * A mounted film's scene, camera and exact-time performance.
 *
 * The hosts place the film by `seek`, or by `seekShot` for one shot of its
 * sequence, and read every other member right after a placement. Each reader,
 * from `optics` and `shading` to `softPropsAt`, `beforeDraw`, `marks`, `views`
 * and the inspection sources, describes the film as last placed, the placed
 * shot at its own shot-local time, and takes the film second only to name the
 * picture; only the dialogue mouths follow the film second.
 */
export interface IAutoMovieRenderFilmProduction<VerdictSource = never> {
  /** Scene the Viewer renders, owned by this mount. */
  scene: THREE.Scene;

  /** Camera the Viewer renders through; camera entities move it in `seek`. */
  camera: THREE.PerspectiveCamera;

  /** Supply soft prop surfaces after the placement, using its output second. */
  softPropsAt?: (seconds: number) => readonly IAutoMovieRenderSoftPropFrame[];

  /**
   * Declare each shot's particle effects and water features by shot id.
   *
   * The host builds every one once into `scene` and, after each placement,
   * samples the placed shot's at its shot-local second through `camera`,
   * hiding every other shot's. `seekShot` names the shot and its second;
   * `seek` takes them from the playback entry on screen, and without
   * `playback` it samples every declared shot at the film second.
   */
  shotEffects?: Readonly<
    Record<string, IAutoMovieRenderFilmProduction.IShotEffects>
  >;

  /** Supply diagnostics before inspection masks or review cameras are applied. */
  inspectPlaced?: IAutoMovieRenderDrawScene["inspectPlaced"];

  /**
   * Supply source layers, allowances and motion cells for the placed shot.
   *
   * A `seekShot` sample supplies no `place` for interval subdivision.
   */
  inspectionLayers?: (
    sample: IAutoMovieRenderDrawScene.IPlacedSample,
  ) => AutoMovieRenderInspection.IPlacedSceneCollisionProps["layers"];

  /**
   * Supply support, grip, custody and continuity expectations for the output placement.
   *
   * Return the array from `AutoMovieRenderInspection.selectPlacedChecks` to
   * reuse its declared contact windows during collision subdivision. The
   * subdivision reads the active part ownership without invoking these checks.
   */
  inspectionChecks?: (
    sample: IAutoMovieRenderDrawScene.IPlacedSample,
  ) => readonly IAutoMovieRenderObservePlacedSceneCheck[];

  /**
   * Supply delivery-camera requirements active for the placed shot.
   *
   * Omit subjects meant to be hidden. Pixel occlusion limits need a delivery
   * render. Side cuts warn. Without an authored near-surface limit, coverage
   * above half the frame within 1 metre warns. An authored limit makes a
   * breach an error.
   */
  inspectionCamera?: (
    sample: IAutoMovieRenderDrawScene.IPlacedSample,
  ) => IAutoMovieRenderFilmProduction.IInspectionCamera;

  /**
   * Supply the mounted performance once when its findings are requested.
   *
   * The interactive Viewer reads preparation findings through its reader.
   * Capture and delivery read full verdicts. A confirmed violation blocks delivery.
   */
  humanPerformance?: () => VerdictSource;

  /**
   * Supply camera response after each placement for beauty and graphics.
   *
   * An outgoing transition shot supplies its own response. Omission uses the
   * renderer defaults, so the scene light must already suit the display.
   */
  optics?: (seconds: number) => IAutoMovieFilmOptics;

  /**
   * Supply indirect shading with optics for each beauty sample.
   *
   * Provide both together. Omission leaves the scene's image lighting.
   */
  shading?: (seconds: number) => IAutoMovieFilmShading;

  /**
   * Draw surface feeds after each placement and before the render pass.
   *
   * Include transition layers and sub-frame samples. Use the placed shot's
   * camera and optics. Restore the host's render target before returning.
   */
  beforeDraw?: (renderer: THREE.WebGLRenderer, seconds: number) => void;

  /** Optional source intent for the delivered media, including any soundtrack. */
  delivery?: IAutoMovieDeliveryContentAudit.IIntent;

  /**
   * Supply authored sound for delivery mixing.
   *
   * Leave `delivery.audio.path` unset when providing this list.
   */
  sound?: IAutoMovieFilmSound;

  /**
   * Declare the shots whose realized events and footfalls the delivery mixes.
   *
   * Each entry of `playback` plays its shot's events on the film's frames,
   * heard from the shot camera; without `playback`, every declared shot plays
   * from second zero for the whole film. A film may declare this without
   * `sound`, and then mixes only its events. Leave `delivery.audio.path` unset
   * when providing it.
   */
  eventSound?: IAutoMovieRenderFilmProduction.IEventSound;

  /**
   * Accept rendered dialogue mouths once before capture or delivery.
   *
   * Read jaw or visemes at the film second during each placement. Layer them
   * over the authored expression. The interactive inspector supplies no track.
   */
  speak?: (mouths: IAutoMovieDialogueMouths) => void;

  /**
   * Supply the cut, layout and motion breaks.
   *
   * Provide approved shots to enable played cues. Without playback, the film
   * is one continuous shot. Transitions require `seekShot`.
   */
  playback?: Pick<
    IAutoMovieRenderSelectPlacedChecksContinuity,
    "sequence" | "timeline" | "discontinuities"
  > & {
    /** The shots used to approve the cut and place cues on its output clock. */
    readonly shots?: readonly IAutoMovieShot[];
  };

  /**
   * Inspection mark kinds that may first appear after second zero; `marks`
   * still supplies their actual geometry at the drawn second.
   */
  markKinds?: readonly string[];

  /**
   * Optional physical review source: the film mark draws its bodies'
   * skeleton, its contact forces and, when supplied, its support allocation as
   * `joint`, `bone`, `contact`, `support/allocated` and `support/shortfall`
   * marks.
   */
  performance?: {
    /** Scene ids and profiles for the displayed bodies. */
    bodies: { id: string; profile: IAutoMoviePhysicalProfile }[];
    /** Exact world state used by the current displayed frame. */
    frame: () => IAutoMoviePhysicalFrame;
    /**
     * Actual geometric or solved contact episodes. A supplied history and all
     * its records stay immutable for the mount. A reader supplies the episodes
     * of the current placement and may update or reuse its records.
     */
    contacts:
      | readonly IAutoMovieContactReceipt[]
      | (() => readonly IAutoMovieContactReceipt[]);
    /**
     * Optional ownership history of the same physics cache or playback, which
     * tells the dynamic bodies a contact must reach from static and kinematic
     * ones. A supplied history and its records stay immutable for the mount,
     * while a reader supplies the current placement's history. Absent, no
     * contact is flagged as unfelt.
     */
    ownership?:
      | readonly IAutoMoviePhysicalOwnershipEvent[]
      | (() => readonly IAutoMoviePhysicalOwnershipEvent[]);
    /**
     * Optional support wrenches of the same physics cache or playback, with the
     * cache step each governs in seconds (the reciprocal of its rate). A
     * supplied history, including its interval and records, stays immutable for
     * the mount. A reader supplies the current placement's wrenches and step.
     * Absent, no support marks exist.
     */
    supports?:
      | IAutoMovieRenderFilmProduction.ISupportHistory
      | (() => IAutoMovieRenderFilmProduction.ISupportHistory);
    /**
     * Inspection vector length per newton of contact step-mean force or support
     * force.
     */
    metresPerNewton: number;
    /**
     * Optional longest contact arrow, metres, such as the height the camera
     * frames around a body; a longer one, as an impact's, is drawn at this
     * length as a `contact/clamped` mark whose label states the clamp. Absent,
     * contact arrows keep their scaled length.
     */
    maximumArrowLength?: number;
  };

  /**
   * Optional named review cameras that the Viewer's `view` parameter selects,
   * such as a side-on view, one behind each subject or a high 45° view; each
   * places the inspection camera for the film as last placed at the drawn
   * second and leaves the film camera untouched.
   */
  views?: Readonly<
    Record<string, (seconds: number) => IAutoMovieRenderDrawView>
  >;

  /**
   * Supply authored marks for the last placed second.
   *
   * Read them immediately after placement. A request selects their kinds.
   */
  marks?: (seconds: number) => readonly IAutoMovieMark[];

  /**
   * Supply played path walks and the clocks of the nodes they move.
   *
   * Inspection trails can then compare authored routes and pace with placement.
   */
  pathWalks?: readonly IAutoMovieRenderFilmProduction.IPathWalk[];

  /** Places every displayed object and the camera for an exact film second. */
  seek(seconds: number): void;

  /**
   * Place the named shot at its own clock during the given film second.
   *
   * Read dialogue mouths on the film clock and other state on the shot clock.
   * Allow shutter and trail samples in the handles. Clamp beyond shot bounds.
   * Transitions require this path and place the shown shot last.
   */
  seekShot?(shot: string, seconds: number, filmSeconds: number): void;

  /** Releases the scene's resources when the Viewer page closes. */
  dispose(): void;
}

/** The support, verdict, camera and path-walk records a film reports. */
export namespace IAutoMovieRenderFilmProduction {
  /**
   * One shot's compiled effects and water features, with the field names of
   * `IAutoMovieCompiledShotSource`.
   */
  export interface IShotEffects {
    /** Effect streams on the shot clock from `materializeCompiledEffects`. */
    readonly effects?: readonly IAutoMovieCompiledEffect[];

    /** The admitted fluid domains that `waterFeatures` bind. */
    readonly fluidDomains?: readonly IAutoMovieFluidDomain[];

    /**
     * Admitted water features, each drawn as its domain's free surface and
     * spray at the shot second.
     */
    readonly waterFeatures?: readonly IAutoMovieWaterFeature[];

    /**
     * The shot's material library, which resolves every material a water
     * feature names; a feature naming none uses the default water material.
     */
    readonly materials?: Pick<IAutoMovieRenderMaterialLibrary, "resolve">;
  }

  /** The shots a film's event sound is lowered from, and how it propagates. */
  export interface IEventSound {
    /** Every shot the film plays, by shot id: its contract and compiled source. */
    readonly shots: Readonly<
      Record<string, IAutoMovieLowerFilmSoundEvents.IShot>
    >;

    /**
     * The direct-path propagation every event is derived with; absent, the
     * events carry none.
     */
    readonly propagationProfile?: IAutoMovieSoundPropagationProfile;
  }

  /** Support records and the duration in seconds each measurement governs. */
  export interface ISupportHistory {
    /** The support wrenches in the film's world and clock. */
    readonly wrenches: readonly IAutoMoviePhysicalSupportWrench[];

    /** The duration covered by each cache step, in seconds. */
    readonly interval: number;
  }

  /** The whole-performance findings and coverage shared by inspection samples. */
  export interface IVerdicts extends Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage"> {
    /** Recoverable motion refusals and acting warnings on the film clock. */
    motionDiagnostics?: readonly (IAutoMovieMotionError | IAutoMovieActingRhythmError | IAutoMovieConstraintError)[];
  }

  /** The camera requirements of one placed sample. */
  export interface IInspectionCamera {
    /** Subjects the delivery camera must show at the sample's time. */
    readonly targets: AutoMovieRenderInspectionCamera.IObservePlacedProps["targets"];

    /**
     * Authored limit on near surfaces that belong to no required subject: a
     * `distance` in metres and a `maxCoverage` fraction of the frame. Absent,
     * the frame is checked at 1 m and half the frame as a warning.
     */
    readonly nearSurface?: AutoMovieRenderInspectionCamera.INearSurfaceLimit;
  }

  /** One baked path walk whose route and baseline inspection trails read. */
  export interface IPathWalk {
    /** Stable route identity within its played occurrence. */
    readonly id: string;

    /** Inspection path of the node the locomotion moves, such as an actor root. */
    readonly path: string;

    /** Shot id whose local clock the clip runs on; absent for the film clock. */
    readonly shot?: string;

    /** Second on that clock at which the clip's time zero plays. */
    readonly startSeconds: number;

    /** Pace requested from `followPathMotion`, metres per second. */
    readonly requestedSpeed: number;

    /** The baked walk `followPathMotion` returned. */
    readonly locomotion: IAutoMoviePathLocomotion;
  }
}
