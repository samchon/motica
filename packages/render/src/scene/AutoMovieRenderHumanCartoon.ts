import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import type * as THREE from "three";

import { CARTOON_ACTION_UNITS } from "../internal/polygon-body/CARTOON_ACTION_UNITS";
import { buildHumanCartoonFace } from "../internal/polygon-body/buildHumanCartoonFace";
import { prepareCartoonFaceDriver } from "../internal/polygon-body/prepareCartoonFaceDriver";

/**
 * Generator-independent inputs consumed by the original cartoon face drawing.
 * These marks express selected action units; they are not anatomical skin.
 */
export namespace AutoMovieRenderHumanCartoon {
  /**
   * FACS names supported by the cartoon drawing.
   *
   * Brow and eye actions are `innerBrowRaiser` (AU1), `outerBrowRaiser` (AU2),
   * `browLowerer` (AU4), `upperLidRaiser` (AU5), `cheekRaiser` (AU6),
   * `lidTightener` (AU7), `lidDroop` (AU41) and `eyesClosed` (AU43).
   * Mouth actions are `lipCornerPuller` (AU12), `lipCornerDepressor` (AU15),
   * `lipStretcher` (AU20), `lipTightener` (AU23), `lipPressor` (AU24),
   * `lipsPart` (AU25), `jawDrop` (AU26) and `mouthStretch` (AU27).
   */
  export type ActionUnit =
    | "innerBrowRaiser"
    | "outerBrowRaiser"
    | "browLowerer"
    | "upperLidRaiser"
    | "cheekRaiser"
    | "lidTightener"
    | "lipCornerPuller"
    | "lipCornerDepressor"
    | "lipStretcher"
    | "lipTightener"
    | "lipPressor"
    | "lipsPart"
    | "jawDrop"
    | "mouthStretch"
    | "lidDroop"
    | "eyesClosed";

  /** The exact names accepted in {@link IUnitIntensity}. */
  export const SUPPORTED_UNITS: ActionUnit extends
    (typeof CARTOON_ACTION_UNITS)[number]
    ? typeof CARTOON_ACTION_UNITS
    : never = CARTOON_ACTION_UNITS;

  /** A timed expression with finite seconds and jaw displacements. */
  export interface IFaceCue {
    /** Second at which the cue begins its transition. */
    at: number;

    /** Transition time in seconds. Omission applies the cue at once. */
    ease?: number;

    /** Minimum time to hold the target after its transition, in seconds. */
    hold?: number;

    /** Target action units. Omitted actions ease toward neutral. */
    units?: readonly IUnitIntensity[];

    /** Target lip intensities, using the same channels as an expression. */
    lips?: Partial<Record<
      "lipCornerPuller" | "lipCornerDepressor" | "lipStretcher" | "lipTightener" | "lipPressor" | "lipsPart",
      number | IBilateralMouthIntensity
    >>;

    /** Target jaw displacements. Omission eases toward neutral. */
    jaw?: IHeadPoseJaw;
  }

  /** Inputs prepared once for an actor's face. */
  export interface IFaceDriverProps {
    /** Stable actor seed, independent of frame or sample order. */
    seed: string;

    /** Spontaneous blink cadence. Omission leaves blinking unscored. */
    blink?: "rest" | "focused" | "conversing" | "none";

    /**
     * Optional target sampled in world metres at the current film second.
     * The eyes track targets in their forward hemisphere within 30° horizontally
     * and 20° vertically. Targets behind the posed head or coincident with it
     * leave the pupils centered.
     */
    gazeAt?: (filmTime: number) => IAutoMovieVector3 | undefined;

    /** Cues in increasing time, with no overlapping transition intervals. */
    cues?: readonly IFaceCue[];
  }

  /** A resolved cartoon face pose for one film second. */
  export interface IFaceSample {
    head: IHeadPose;
    expression: IExpression;
  }

  /** Read any film second at the actual head transform, in any order. */
  export type FaceDriver = (filmTime: number, head: IAutoMovieRigidTransform) => IFaceSample;

  /**
   * Prepare time-based eye, jaw and face action channels.
   *
   * A refusal keeps the admitted cue prefix and independent gaze or blink.
   */
  export function prepareDriver(
    props: IFaceDriverProps,
  ): IAutoMovieResult<FaceDriver, IAutoMovieMotionError, FaceDriver | null> {
    return prepareCartoonFaceDriver(props);
  }

  /** Sided FACS intensities and optional named mouth actions. */
  export interface IExpression {
    /** Omitted units are neutral; overlapping unit/side activations refuse. */
    units: AutoMovieRenderHumanCartoon.IUnitIntensity[];

    /** Optional named lip actions; tongue/visemes are explicitly unsupported. */
    mouth?: IExpressionMouth;
  }

  /** The mouth object of {@link IExpression}. */
  export type IExpressionMouth = {
    /**
     * Named scalar or bilateral [0,1] mouth actions. The supported lip names
     * are `lipCornerPuller`, `lipCornerDepressor`, `lipStretcher`,
     * `lipTightener`, `lipPressor` and `lipsPart`. Nonzero `upperLipRaiser`,
     * `lowerLipDepressor`, `chinRaiser`, `lipPucker`, `lipFunneler`, `lipSuck`
     * and `cheekPuff` appear in the face's `unsupported` list.
     */
    lips?: Partial<
      Record<
        | "upperLipRaiser"
        | "lipCornerPuller"
        | "lipCornerDepressor"
        | "lipStretcher"
        | "lowerLipDepressor"
        | "chinRaiser"
        | "lipPucker"
        | "lipFunneler"
        | "lipTightener"
        | "lipPressor"
        | "lipsPart"
        | "lipSuck"
        | "cheekPuff",
        number | AutoMovieRenderHumanCartoon.IBilateralMouthIntensity
      >
    >;

    /** Presence is reported as unsupported; contents are not interpreted. */
    tongue?: unknown;

    /** Presence is reported as unsupported; contents are not interpreted. */
    visemes?: unknown;
  };

  /** Already admitted eye and jaw articulation for face marks. */
  export interface IHeadPose {
    /** Gaze of each eye; omitted coordinates are zero degrees. */
    eyes?: IHeadPoseEyes;

    /** Jaw displacement at the incisors; omitted coordinates are zero mm. */
    jaw?: IHeadPoseJaw;
  }

  /** The jaw object of {@link IHeadPose}. */
  export type IHeadPoseJaw = {
    /** Opening in millimetres. */
    opening?: number;

    /** Forward protrusion in millimetres. */
    protrusion?: number;

    /** Lateral millimetres, positive toward anatomical left. */
    lateralExcursion?: number;
  };

  /** The eyes object of {@link IHeadPose}. */
  export type IHeadPoseEyes = {
    /** Anatomical left-eye gaze. */
    left?: AutoMovieRenderHumanCartoon.IEyeGaze;

    /** Anatomical right-eye gaze. */
    right?: IEyeGaze;
  };

  /** Actual local polygon head bounds and front-silhouette query. */
  export interface IHeadBounds {
    /** Actual head-local minimum in metres. */
    min: [number, number, number];
    /** Actual head-local maximum in metres. */
    max: [number, number, number];
    /** Most anterior local triangle X at Y/Z; undefined outside its silhouette. */
    frontAt: (y: number, z: number) => number | undefined;
    /** Stock sites in head-local metres. Omission uses bounds-based placement. */
    anchors?: IHeadAnchors;
  }

  /** Head-local Y/Z projections of the visible face sites, in metres. */
  export interface IHeadAnchors {
    /** Left rest eye joint, projected onto the head front when mounting. */
    leftEye: readonly [y: number, z: number];
    /** Right rest eye joint, projected onto the head front when mounting. */
    rightEye: readonly [y: number, z: number];
    /** Front shell exit in the nose contact direction. */
    nose: readonly [y: number, z: number];
    /** Front shell exit in the mouth contact direction. */
    mouth: readonly [y: number, z: number];
  }

  /** Owned cartoon face drawing and unsupported expression fields. */
  export interface IFace {
    /** Add once to the polygon head's already posed group. */
    object: THREE.Group;
    /** Requested fields outside this cartoon's supported subset. */
    unsupported: readonly string[];
    /** Release every created geometry and material. */
    dispose: () => void;
  }

  /**
   * Build an owned cartoon face for a polygon head attachment.
   *
   * Add the result to the posed head group once. The group uses head-local
   * metres with +X forward, +Y up and +Z left. Marks follow the shell front and
   * stay inside its projected silhouette. By default the bounds determine their
   * positions. A supplied stock anchor replaces its mark's default site. The
   * marks form closed solids with fitted collision exclusions on a figure.
   *
   * Use the FACS names in {@link ActionUnit} and {@link SUPPORTED_UNITS}.
   * Gaze moves the pupils, and jaw displacement moves the mouth marks.
   *
   * @param head Local polygon bounds and front query, with optional anchors.
   * @param expression Sided action units; omission means neutral.
   * @param pose Finite eye angles in degrees and jaw displacements in
   *   millimetres.
   * @returns Owned face geometry, explicit unsupported fields and its disposer.
   * @throws {Error} On invalid bounds, duplicate or invalid activations, or a
   *   mark whose front cannot be resolved.
   */
  export function buildFace(
    head: AutoMovieRenderHumanCartoon.IHeadBounds,
    expression?: AutoMovieRenderHumanCartoon.IExpression,
    pose?: AutoMovieRenderHumanCartoon.IHeadPose,
  ): IFace {
    return buildHumanCartoonFace(head, expression, pose);
  }

  /** One FACS action unit's drawing intensity on one side or both. */
  export interface IUnitIntensity {
    /** FACS action name, such as `browLowerer` (AU4). */
    unit: ActionUnit;
    /** Drawing intensity from zero to one. */
    intensity: number;
    /** Anatomical side, or the same value on both sides. */
    side: "left" | "right" | "both";
  }

  /** A mouth action's separate left and right intensities in [0, 1]. */
  export interface IBilateralMouthIntensity {
    /** Left intensity. */
    left: number;
    /** Right intensity. */
    right: number;
  }

  /** One eye's gaze; omitted coordinates are zero degrees. */
  export interface IEyeGaze {
    /** Degrees, positive upward. */
    vertical?: number;
    /** Degrees, positive toward anatomical left. */
    horizontal?: number;
  }
}
