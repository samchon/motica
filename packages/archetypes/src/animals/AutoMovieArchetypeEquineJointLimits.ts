import { compareEquineJointLimitsArchetype } from "../internal/equine-body-placement/compareEquineJointLimitsArchetype";
import { readEquineJointLimits } from "../internal/equine-body-placement/readEquineJointLimits";
import type { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";

/** Clinical reference types and comparison of measured included angles. */
export namespace AutoMovieArchetypeEquineJointLimits {
  /**
   * Look up source observations for the bone's proximal joint.
   *
   * @param bone The bone whose proximal joint is being inspected.
   * @returns Read-only source observations and the joint's included-angle
   *   bounds; null for a bone whose joint no retained table measures.
   */
  export function lookup(
    bone: AutoMovieArchetypeQuadrupedBody.Bone,
  ): IReference {
    return readEquineJointLimits(bone);
  }

  /** Proximal joints for which the retained primary tables provide observations. */
  export type Joint =
    | "foreElbow"
    | "foreCarpus"
    | "foreFetlock"
    | "hindStifle"
    | "hindTarsus"
    | "hindFetlock";

  /** A reported mean and standard deviation, both in degrees, not endpoints. */
  export type Statistic = readonly [
    meanDegrees: number,
    standardDeviationDegrees: number,
  ];

  /** Acquisition conditions shared by one primary table's observation rows. */
  export interface IStudy {
    /** Persistent primary publication identifier. */
    readonly doi:
      | "10.3389/fvets.2021.752375"
      | "10.3389/fvets.2021.761500"
      | "10.3415/VCOT-15-11-0182";

    /** The table transcribed, not an inferred or secondary table. */
    readonly table: string;

    /** Enrolled population; each observation separately states its table sample. */
    readonly cohort: string;

    /** Sampled limbs; lookup of the opposite side does not change this. */
    readonly side: string;

    /** Reported sedation, with absence of reporting stated explicitly. */
    readonly sedation: string;

    /** Measurement technique and operator/repetition conditions. */
    readonly acquisition: string;

    /** Limits on what these reported observations establish. */
    readonly limitation: string;
  }

  /** One cohort's flexion and extension included-angle statistics. */
  export interface IObservation {
    /** The retained primary table and its acquisition conditions. */
    readonly study: IStudy;

    /** Number of horses stated for this joint by the table/caption. */
    readonly n: number;

    /** Included-angle side and rays/landmarks; smaller means more flexion. */
    readonly angleDefinition: string;

    /** Handler-produced maximal passive flexion, mean and SD in degrees. */
    readonly flexion: Statistic;

    /** Extension mean and SD in degrees under the explicit loading protocol. */
    readonly extension: Statistic;

    /** Whether extension was a standing observation or handler mobilization. */
    readonly extensionProtocol: "full-weight-standing" | "handler-passive";

    /** Separately reported ROM mean and SD in degrees, or null if not reported. */
    readonly reportedRom: Statistic | null;
  }

  /** A bone's available clinical references and its joint's flexion bounds. */
  export type IReference = IUnsupportedReference | IObservedReference;

  /** A bone with no supported proximal joint and no observation. */
  export interface IUnsupportedReference {
    /** An unsupported proximal joint. */
    readonly joint: null;

    /** No retained observation for this joint. */
    readonly observations: null;

    /** Unknown bounds; never an immobile box. */
    readonly limits: null;
  }

  /** A bone whose proximal joint has retained clinical observations. */
  export interface IObservedReference {
    /** The measured proximal joint. */
    readonly joint: Joint;

    /** Read-only rows in their individual landmark conventions. */
    readonly observations: readonly IObservation[];

    /** The joint's included-angle bounds on its flexion side. */
    readonly limits: ILimits;
  }

  /**
   * A joint's included-angle bounds on the side its flexion closes, degrees:
   * the envelope of every retained cohort two standard deviations past its
   * means, the least flexion mean less two standard deviations and the
   * greatest extension mean plus two. They bound the joint's sagittal turn
   * only; a rig converts them to its rest by the included angle its own bars
   * make on that side.
   */
  export interface ILimits {
    /**
     * The side the joint's flexion closes: the front of the limb for the
     * elbow and the tarsus, the back for the carpus, the fetlocks and the
     * stifle.
     */
    readonly side: "cranial" | "caudal";

    /** The least included angle, full flexion. */
    readonly flexion: number;

    /**
     * The greatest included angle the rows observe extended. A handler's
     * passive extension (`IObservation.extensionProtocol`) is the joint's
     * full extension. A full-weight standing extension is only the standing
     * angle: a loaded joint extends past it in gait, and no retained table
     * measures how far, so it bounds no extension.
     */
    readonly extension: number;
  }

  /** Position of one supplied included angle relative to one study's means. */
  export interface IComparison {
    /** Source row whose angle convention the caller must reproduce. */
    readonly observation: IObservation;

    /**
     * Caller-measured included angle, degrees within [0, 360].
     *
     * @minimum 0
     * @maximum 360
     */
    readonly includedAngle: number;

    /** Pure ordering against the reported endpoint means, inclusive inside. */
    readonly position:
      | "below-flexion-mean"
      | "between-endpoint-means"
      | "above-extension-mean";

    /** (Included angle - flexion mean) / flexion SD; not a probability. */
    readonly flexionStandardDeviations: number;

    /** (Included angle - extension mean) / extension SD; not a probability. */
    readonly extensionStandardDeviations: number;
  }

  /**
   * Compare an independently measured angle in one selected study's convention.
   *
   * Callers must reproduce the selected row's landmark rays and included-angle
   * side. Model-local Euler offsets cannot be passed as included angles. This
   * reports observed differences; it neither admits nor rejects an anatomical
   * pose.
   *
   * @param bone Distal bone identifying the joint.
   * @param studyDoi The source whose angle convention the caller reproduced.
   * @param includedAngle Included landmark angle in degrees within [0, 360].
   * @returns That source's diagnostic, or null for an unmeasured joint.
   * @throws {RangeError} For an invalid angle or a source that did not measure
   *   this joint.
   */
  export function compare(
    bone: AutoMovieArchetypeQuadrupedBody.Bone,
    studyDoi: IStudy["doi"],
    includedAngle: number,
  ): IComparison | null {
    return compareEquineJointLimitsArchetype(bone, studyDoi, includedAngle);
  }
}
