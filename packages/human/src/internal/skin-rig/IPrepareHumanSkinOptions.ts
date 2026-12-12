import type {
  IAutoMovieHumanFaceLandmarks,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanSkinPreparationStage,
} from "@automovie/interface";

/** Inputs when preparing a realistic Human skin for posing. */
export interface IPrepareHumanSkinOptions {
  /** Revision key identifying the shape input (default `"default"`). */
  revision?: string;

  /** Skeleton id published in `skeleton.id` (default `"human-realistic"`). */
  skeletonId?: string;

  /** Skinning blend method (`"dual-quaternion"` default, or `"linear"`). */
  method?: "linear" | "dual-quaternion";

  /** Include shape-scaled joint-driven corrective morph targets (default `true`). */
  correctives?: boolean;

  /**
   * Transfer MPFB2 body weights from HM08 and distribute them among driven
   * helpers in place of roll joints and bump shapes. Reconstruct the driven
   * surface before contact using the measured joint cross sections. The skin
   * must enclose the joints and supply trusted matches for inpainting.
   * Default false.
   */
  bodyRig?: boolean;

  /** Bake and resolve skin contact by default. Setting false keeps strain correction. */
  contact?: boolean;

  /**
   * Receive elapsed milliseconds after each cold stage. Observer work is
   * excluded from the next stage. Errors propagate. Cache hits run no stages.
   */
  onStage?: (stage: IAutoMovieHumanSkinPreparationStage) => void;

  /**
   * Report each operation as cold contact preparation enters it. Joint
   * operations include the bone name. Observer time is excluded from the
   * contact stage. Disabled contact and cache hits emit nothing.
   */
  onContactProgress?: (part: string) => void;

  /**
   * Independent globes in metres. A name ending in `.mirror` binds to
   * `leftEye`, the other to `rightEye`. Either side may be omitted. Only
   * a supplied globe with lid bindings replaces that side's carried shapes.
   */
  eyePieces?: readonly {
    name: string;
    positions: readonly number[];
    indices: readonly number[];
  }[];

  /**
   * Optional mouth pieces (metres): `mouth.teeth.upper` and `mouth.gum.upper`
   * follow `head`. The lower teeth and gum follow `jaw`. The tongue blends
   * the jaw with tongue helpers. Its rest thickness sets the half-amplitude
   * wavelength of the strain correction and the reach of consonant contact.
   */
  mouthPieces?: readonly {
    name: string;
    positions: readonly number[];
    indices: readonly number[];
  }[];

  /**
   * The mouth whose fissure the skin opens (millimetres): its teeth place the
   * jaw joint, and its lining's binding splits the lining's `head` and `jaw`
   * shares.
   */
  mouth: IAutoMovieHumanOralAnatomy;

  /**
   * The face's landmarks (millimetres), which register MakeHuman's HM08 face
   * onto the skin: its targets and its `head` and `jaw` weights.
   */
  faceLandmarks: IAutoMovieHumanFaceLandmarks;
}
