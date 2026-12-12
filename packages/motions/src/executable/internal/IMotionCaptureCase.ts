import type {
  IAutoMovieError,
  IAutoMovieHumanCanonicalBody,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

/*
 * One capture of the motion harness: who is drawn, at which instants, with
 * which overlays, and which numeric verdicts the run reports.
 *
 * Every pose is a canonical pose of its performer's body, and every overlay
 * point is in world metres of the canonical frame (+Y up). A case is a plain
 * value built by a pure function of its options, so a capture reproduces
 * exactly from its name, options and source.
 */
export interface IMotionCaptureCase {
  /*
   * Output folder name under `media/capture/`.
   */
  name: string;

  /*
   * Instants drawn, in order, each with its cell caption.
   */
  times: IMotionCaptureCase.ITime[];

  /*
   * Solid figures.
   */
  performers: IMotionCaptureCase.IPerformer[];

  /** Spherical props placed from their displayed centre at each instant. */
  spheres?: readonly IMotionCaptureCase.ISphere[];

  /*
   * Moving rigid props drawn from their own shapes: a bottle handed over, a
   * racket swung. Each is placed by its frame at every drawn second.
   */
  solids?: readonly IMotionCaptureCase.ISolid[];

  /*
   * Translucent figures, such as the uninterrupted source or a seed fan.
   */
  ghosts?: IMotionCaptureCase.IGhost[];

  /*
   * Polylines in world metres.
   */
  trails?: IMotionCaptureCaseTrailsItem[];

  /*
   * Marked world points.
   */
  targets?: IMotionCaptureCaseTargetsItem[];

  /*
   * Points coloured by drift, metres, against a limit, metres.
   */
  drift?: IMotionCaptureCaseDriftItem[];

  /*
   * Static boxes, such as a bag, a seat or a step: centre and half extents,
   * metres.
   */
  boxes?: IMotionCaptureCaseBoxesItem[];

  /*
   * Numeric checks the run reports; a failed one fails the process.
   */
  verdicts?: IMotionCaptureCase.IVerdict[];

  /** Native findings from preparing or reading this case. */
  diagnostics?: readonly IAutoMovieError[];

  /*
   * Extra per-case data written to the manifest.
   */
  metrics?: Record<string, unknown>;
}

/*
 * Companion types of IMotionCaptureCase.
 */
export namespace IMotionCaptureCase {
  /** A displayed spherical prop. */
  export interface ISphere {
    id: string;
    radius: number;
    color: number;
    centre(t: number): IAutoMovieVector3;
  }

  /** A displayed rigid prop: its sphere, capsule and box shapes in its frame. */
  export interface ISolid {
    id: string;
    color: number;
    shapes: readonly IAutoMoviePhysicalShape[];
    frame(t: number): IAutoMovieRigidTransform;
  }

  /*
   * One drawn instant.
   */
  export interface ITime {
    /*
     * Film seconds.
     */
    time: number;

    /*
     * Cell caption.
     */
    label: string;
  }

  /*
   * One solid figure.
   */
  export interface IPerformer {
    /*
     * Stable id.
     */
    id: string;

    /*
     * The canonical body drawn.
     */
    body: IAutoMovieHumanCanonicalBody.IBody;

    /*
     * The canonical pose at a film second.
     */
    pose(t: number): IAutoMoviePose;

    /*
     * SRGB hex colour of the body; clay when absent.
     */
    color?: number;
  }

  /*
   * One translucent figure.
   */
  export interface IGhost extends IPerformer {
    /*
     * Opacity in (0, 1].
     */
    opacity: number;
  }

  /*
   * One reported check.
   */
  export interface IVerdict {
    /*
     * Check name.
     */
    name: string;

    /*
     * Whether it passed.
     */
    passed: boolean;

    /*
     * Measured values behind it.
     */
    detail: string;
  }
}

/*
 * The record of `IMotionCaptureCaseBoxesItem`'s site.
 */
type IMotionCaptureCaseBoxesItem = {
  centre: IAutoMovieVector3;
  half: IAutoMovieVector3;
  color: number;
};

/*
 * The record of `IMotionCaptureCaseDriftItem`'s site.
 */
type IMotionCaptureCaseDriftItem = {
  samples: ISamplesItemItem[];
  limit: number;
};

/*
 * The record of `ISamplesItemItem`'s site.
 */
type ISamplesItemItem = { at: IAutoMovieVector3; drift: number };

/*
 * The record of `IMotionCaptureCaseTargetsItem`'s site.
 */
type IMotionCaptureCaseTargetsItem = {
  at: IAutoMovieVector3;
  radius: number;
  color: number;
};
/*
 * The record of `IMotionCaptureCaseTrailsItem`'s site.
 */
type IMotionCaptureCaseTrailsItem = {
  color: number;
  points: IAutoMovieVector3[];
};
