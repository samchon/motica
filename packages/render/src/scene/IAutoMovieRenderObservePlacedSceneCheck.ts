import type {
  IAutoMovieConstraintViolation,
  IAutoMoviePlacedContact,
  IAutoMoviePlacedContinuity,
} from "@automovie/interface";

import type { IAutoMovieRenderObservePlacedSceneNativeGrip } from "./IAutoMovieRenderObservePlacedSceneNativeGrip";
import type { IAutoMovieRenderObservePlacedSceneNativeSupport } from "./IAutoMovieRenderObservePlacedSceneNativeSupport";
import type { IAutoMovieRenderContactParts } from "./IAutoMovieRenderContactParts";

/** One source-selected obligation and its stable report identity. */
export interface IAutoMovieRenderObservePlacedSceneCheck {
  /**
   * Stable identity of the same rule and entity occurrence across frames. Use a
   * unique key per check kind in each sample.
   */
  readonly key: string;
  /** Whether this declared obligation is required for delivery. */
  readonly required: boolean;
  /** Ordered entity paths, in addition to the failed field when applicable. */
  readonly paths?: readonly string[];
  /** Exact role contact and its permission window on the film clock. */
  readonly contactAllowance?: IAutoMovieRenderObservePlacedSceneCheck.IContactAllowance;
  /**
   * The obligation's observations and limits: a canonical contact or continuity
   * input, a contact bound to displayed native nodes, or the raw clip findings
   * of an authored track.
   */
  readonly input:
    | IAutoMoviePlacedContact.IProps
    | IAutoMoviePlacedContinuity.IProps
    | IAutoMovieRenderObservePlacedSceneNativeSupport
    | IAutoMovieRenderObservePlacedSceneNativeGrip
    | IAutoMovieRenderObservePlacedSceneCheck.IResolvedViolations;
  /**
   * Actual touching evidence for the same declared pair at one film second, in
   * one of three classes. `measured` carries one exact geometric or completed
   * solver separation in metres, with a null impulse when no solver evidence
   * exists. `absent` states that the pair was completely observed at that
   * second and did not touch. `unobservable` states that the producer could not
   * observe the pair and why. The evidence supplements the measured relation
   * and its coverage. It never becomes the expected target, and it never
   * decides intended support or grip ownership on its own.
   */
  readonly observedContact?:
    | IAutoMovieRenderObservePlacedSceneCheck.IObservedContact
    | IAutoMovieRenderObservePlacedSceneCheck.IAbsentContact
    | IAutoMovieRenderObservePlacedSceneCheck.IUnavailableContact;
}

/** The clip findings and contact observations a check reads. */
export namespace IAutoMovieRenderObservePlacedSceneCheck {
  /** A shallow contact admitted by the selected support or grip. */
  export interface IContactAllowance extends IAutoMovieRenderContactParts {
    /** Included start second on the film clock. */
    readonly startSeconds: number;
    /** Excluded end second on the film clock. */
    readonly endSeconds: number;
    /** Maximum expected penetration in metres. */
    readonly maxPenetration: number;
  }

  /** An authored track's raw clip findings, prepared by its source owner. */
  export interface IResolvedViolations {
    /** Selects the authored track admission result. */
    readonly kind: "track";
    /** Source path of the authored track. */
    readonly path: string;
    /** Canonical raw clip findings prepared once by the source owner. */
    readonly violations?: readonly IAutoMovieConstraintViolation[];
  }

  /** Measured touching evidence for the declared pair at one film second. */
  export interface IObservedContact {
    /** The pair was observed. */
    readonly success: true;
    /** Discriminator of a measured pair. */
    readonly type: "measured";
    /** The film second the evidence describes. */
    readonly seconds: number;
    /** The exact geometric or completed solver separation, metres. */
    readonly separation: number;
    /** The solver's normal impulse, N s; null without solver evidence. */
    readonly impulse: number | null;
  }

  /** Evidence that the pair was completely observed and did not touch. */
  export interface IAbsentContact {
    /** The pair was observed. */
    readonly success: true;
    /** Discriminator of a pair confirmed apart. */
    readonly type: "absent";
    /** The film second the evidence describes. */
    readonly seconds: number;
  }

  /** The producer could not observe the pair at one film second. */
  export interface IUnavailableContact {
    /** The pair was not observed. */
    readonly success: false;
    /** The film second the evidence describes. */
    readonly seconds: number;
    /** Why the producer could not observe the pair. */
    readonly reason: string;
  }
}
