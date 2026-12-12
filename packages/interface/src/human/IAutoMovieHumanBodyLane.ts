import type { IAutoMovieGeometryError } from "../errors/IAutoMovieGeometryError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieConstructionNode } from "../construction/IAutoMovieConstructionNode";
import type { IAutoMovieLoftChain } from "../construction/IAutoMovieLoftChain";
import type { IAutoMovieLoftContract } from "../construction/IAutoMovieLoftContract";
import type { IAutoMovieSolidBody } from "../construction/IAutoMovieSolidBody";
import type { IAutoMovieViewPart } from "../construction/IAutoMovieViewPart";
import type { AutoMovieVector3Tuple } from "../geometry/AutoMovieVector3Tuple";
import type { IAutoMovieHumanArmBones } from "./IAutoMovieHumanArmBones";
import type { IAutoMovieHumanArmWalk } from "./IAutoMovieHumanArmWalk";
import type { IAutoMovieHumanBodyTree } from "./IAutoMovieHumanBodyTree";
import type { IAutoMovieHumanDigitWalk } from "./IAutoMovieHumanDigitWalk";
import type { IAutoMovieHumanFootPart } from "./IAutoMovieHumanFootPart";
import type { IAutoMovieHumanHandAttachment } from "./IAutoMovieHumanHandAttachment";
import type { IAutoMovieHumanHeadLane } from "./IAutoMovieHumanHeadLane";
import type { IAutoMovieHumanLegBones } from "./IAutoMovieHumanLegBones";
import type { IAutoMovieHumanLegWalk } from "./IAutoMovieHumanLegWalk";
import type { IAutoMovieHumanNamedSource } from "./IAutoMovieHumanNamedSource";
import type { IAutoMovieHumanSourceDefinition } from "./IAutoMovieHumanSourceDefinition";
import type { IAutoMovieHumanSourceRealization } from "./IAutoMovieHumanSourceRealization";
import type { IAutoMovieHumanToePart } from "./IAutoMovieHumanToePart";
import type { IAutoMovieHumanTrunkBuild } from "./IAutoMovieHumanTrunkBuild";

/**
 * Original limb/head inputs, attachment folds and production-tree results,
 * retaining source failures before realization.
 *
 * The interface package owns these declarations; AutoMovieHumanBodyLane in
 * Human supplies their runtime values.
 */
export namespace IAutoMovieHumanBodyLane {
  /** A join's seed search and fold, calibration mm. */
  export interface IFold {
    /**
     * Where the seed is searched: the part's phase and the shares of its
     * station range from inside the host to outside it.
     */
    search: IFoldSearch;

    /** The fold's radius, mm. */
    radius: number;

    /**
     * The widest chord either side, mm; absent, the lane's own cap for that
     * join.
     */
    cap?: number;
  }

  /** The search object of {@link IFold}. */
  export interface IFoldSearch {
    /**
     * Section phase in radians, increasing according to the source curve's
     * orientation.
     */
    phi: number;
    /**
     * Start of the seed-search interval as a dimensionless share of the
     * part's station span.
     */
    from: number;
    /**
     * End of the seed-search interval as a dimensionless share of the part's
     * station span.
     */
    to: number;
  }

  /** One side's limbs and extremities. */
  export interface ISide {
    /** The leg's bones and its sites' laws. */
    leg: ISideLeg;

    /**
     * The arm's bones, the palm's last centre and reach, its sites' laws and
     * joints, its fold onto the trunk.
     */
    arm: IAutoMovieResult<ISideArm, IAutoMovieGeometryError, null>;

    /** The foot. */
    foot: IAutoMovieHumanFootPart.IInput;
    /** Same final foot original consumed by its loft and toe contact readers. */
    footDefinition: IAutoMovieHumanSourceDefinition;

    /** The fingers and the thumb, each with its web's fold onto the palm. */
    fingers: IAutoMovieResult<IDigit[], IAutoMovieGeometryError, null>;
    /** Actual digit factory keys; enumeration does not evaluate their geometry. */
    digitNames: readonly string[];
    /** Prepare just this actual digit original; other digits are not evaluated. */
    digit(name: string): IAutoMovieResult<IDigit | undefined, IAutoMovieGeometryError, null>;

    /** The toes, each with its web's fold onto the forefoot. */
    toes: IToe[];
    /** Names from the same foot-placement rows consumed by the toe producer. */
    toeNames: readonly string[];
  }

  /** The arm object of {@link ISide}. */
  export interface ISideArm {
    /** Identical normalized original shared by this loft and hand attachments. */
    definition: IAutoMovieHumanSourceDefinition;
    /**
     * Resolved joint centres for this limb in the registered body frame,
     * millimetres.
     */
    bones: Pick<
      IAutoMovieHumanArmBones.IBones,
      "shoulder" | "elbow" | "wrist"
    >;
    /** Third metacarpal head in the registered body frame, millimetres. */
    knuckle: AutoMovieVector3Tuple;
    /** Palmar base-crease locus from the person's independent palm length. */
    crease?: AutoMovieVector3Tuple;
    /**
     * Actual radial hand-across direction for the WJC-to-MCP3 material
     * transition.
     */
    radial: AutoMovieVector3Tuple;
    /** Distal palm-cap reach beyond the final centre, millimetres. */
    reach: number;
    /** Downward upper-arm measuring convention and proximal source domain. */
    measuring: IAutoMovieHumanArmWalk.IMeasuring;
    /** Arm site laws in proximal-to-distal order. */
    sites: IAutoMovieHumanArmWalk.ISiteLaw[];
    /** Elbow and wrist physical turn-window lengths, millimetres. */
    joints: ISideArmJoints;
    /**
     * Physical station and phase interval of this limb's shared fold with the
     * trunk.
     */
    trunk: IFold;
  }

  /** The leg object of {@link ISide}. */
  export interface ISideLeg {
    /**
     * Resolved joint centres for this limb in the registered body frame,
     * millimetres.
     */
    bones: Pick<IAutoMovieHumanLegBones.IBones, "hip" | "knee" | "ankle">;
    /**
     * Prepared leg-axis and section law shared by publication and
     * attachments.
     */
    law: IAutoMovieHumanLegWalk.ILaw;
    /**
     * Prepared leg original, including its admitted view and diagnostics
     * before raw lofting.
     */
    definition: IAutoMovieHumanLegWalk.IDefinition;
    /**
     * Publish the actual leg consuming this final/trial parent's named hip
     * source.
     */
    bind(
      parent: IAutoMovieHumanSourceDefinition,
      station: number,
    ): IAutoMovieHumanLegWalk.IDefinition;
    /**
     * Physical station and phase interval of this limb's shared fold with the
     * trunk.
     */
    trunk: IFold;
    /** Physical station and phase interval of the shared leg-to-foot fold. */
    foot: IFold;
  }

  /** A digit's input and its web's fold. */
  export interface IDigit {
    /** Discriminator of a finger or thumb lane. */
    type: "digit";

    /** Absent: a digit lane carries no toe input. */
    toe?: never;

    /**
     * Same prepared original consumed by both the selected reader and
     * production raw loft.
     */
    definition: IAutoMovieHumanSourceDefinition;
    /** The digit. */
    digit: IAutoMovieHumanDigitWalk.IInput;

    /** Its web's fold onto the host. */
    fold: IFold;
  }

  /**
   * A toe's foot-axis skin source and its declared fold onto the forefoot.
   *
   * Keeps the fixed foot-observation source separate from a finger's
   * joint-normal input. One toe input and fold are sufficient for the existing
   * branch assembly. No final join success, skeletal registration or
   * missing-source substitute is encoded. States source-plane ownership and
   * distinguishes the pending fold from a realized attachment. This declaration
   * owns no algorithm. The branch builder owns source construction and sharing.
   * The definition caller owns the record and its source input.
   */
  export interface IToe {
    /** Discriminator of a toe lane. */
    type: "toe";

    /** Absent: a toe lane carries no digit input. */
    digit?: never;

    /**
     * Same final fixed-chart original consumed by production and selected
     * readers.
     */
    definition: IAutoMovieHumanSourceDefinition;
    /** Fixed observation-plane input, distinct from a finger's bone-normal walk. */
    toe: IAutoMovieHumanToePart.IInput;

    /**
     * The source attachment's fold declaration; final realization remains
     * separate.
     */
    fold: IFold;
  }

  /** What the lane is built from. */
  export interface IInput {
    /**
     * Earlier anatomical source failures, retained verbatim before any tree or
     * join operation.
     */
    diagnostics?: readonly IAutoMovieLoftContract.IDiagnostic[];

    /** The trunk's build. */
    trunk: IAutoMovieHumanTrunkBuild.IInput;
    /**
     * Same already prepared trunk/tape-pass result, when an original reader
     * evaluated it first.
     */
    preparedTrunk?: IAutoMovieHumanTrunkBuild.IOutput;
    /** Actually requested raw originals from this same preparation context. */
    preparedSources?: ReadonlyMap<string, IAutoMovieHumanSourceRealization>;

    /** Both sides. */
    sides: Record<"left" | "right", ISide>;

    /** Widest spacing between layers of the limbs, mm. */
    gap: number;

    /**
     * The head's subtree and its fold onto the trunk
     * (`AutoMovieHumanHeadLane`); absent, no head.
     */
    head?: IAutoMovieHumanHeadLane.IOutput;
  }

  /** The assembled subtree. */
  export interface IOutput {
    /** Every part's chain and every blend's. */
    chains: IAutoMovieLoftChain[];

    /** The realized body of trimmed faces, every face a chain of `chains`. */
    bodies: IAutoMovieSolidBody.IPublished[];

    /** Every broken premise. */
    diagnostics: IAutoMovieLoftContract.IDiagnostic[];
  }

  /**
   * The actual production tree and source diagnostics, before any solid
   * realization.
   */
  export interface IDefinition {
    /**
     * Actual immutable millimetre originals resolved by source leaves during
     * this realization.
     */
    sourceParts: ReadonlyMap<string, IAutoMovieViewPart>;
    /**
     * Actual consumed hand contact records, retaining the same parent original
     * and anatomical joint separately.
     */
    handAttachments: IAutoMovieHumanHandAttachment.IConnection[];
    /** The assembled production tree; null when its trunk definition failed. */
    root: IAutoMovieConstructionNode | null;
    /** The exact limits the production realization consumes. */
    limits: IAutoMovieHumanBodyTree.ILimits;
    /**
     * Source-builder and tree-assembly premises; final join diagnostics do not
     * exist yet.
     */
    diagnostics: IAutoMovieLoftContract.IDiagnostic[];
    /**
     * Actual named builder results, including null admissions and views absent
     * from the final tree.
     */
    sources: IAutoMovieHumanNamedSource[];
  }

  /** The `joints` of `ISideArm`. */
  export interface ISideArmJoints {
    /** Full elbow depth defining its C2 turn-window length, millimetres. */
    elbow: number;
    /** Full wrist depth defining its C2 turn-window length, millimetres. */
    wrist: number;
  }
}
