/**
 * The first presentation for one commissioned output and its review.
 *
 * Store one record at `docs/acceptance/<output>.candidate.json`. Later
 * presentations keep the first candidate's outcome.
 */
export interface IAutoMovieCliCandidateRecord {
  /** Commissioned output name; a film or motion hint uses its subject name. */
  output: string;

  /**
   * What the commission delivers. Rates are computed per commission, so a
   * motion hint never shares a sample with a finished video.
   */
  commission: IAutoMovieCliCandidateRecord.Commission;

  /**
   * Whether the production ran as an independent benchmark or with assistance.
   * Rates are computed per production kind.
   */
  production: IAutoMovieCliCandidateRecord.Production;

  /**
   * ISO 8601 UTC instant at which the commission was recorded at intake.
   *
   * @format date-time
   */
  openedAt: string;

  /** The first presented candidate; null until one is presented. */
  candidate: IAutoMovieCliCandidateRecord.ICandidate | null;

  /** The user's requests against the first candidate, in recorded order. */
  requests: IAutoMovieCliCandidateRecord.IRequest[];

  /**
   * ISO 8601 UTC instant at which the user's review of the first candidate
   * ended; null while it is pending.
   *
   * @format date-time
   */
  reviewedAt: string | null;
}

/** Companion types of the first-candidate record. */
export namespace IAutoMovieCliCandidateRecord {
  /** The commissioned deliverable. */
  export type Commission =
    | "screenplay"
    | "motion-hint"
    | "direct-film"
    | "generated-film"
    | "asset";

  /** An independent benchmark run or a production that received assistance. */
  export type Production = "independent" | "assisted";

  /**
   * Outcome of the first candidate after accounting for its review requests.
   */
  export type Outcome =
    | "no-candidate"
    | "pending"
    | "corrected"
    | "revised"
    | "accepted";

  /**
   * The class of a user request: an actionable correction within the agreed
   * scope, or any other revision such as a changed preference or scope.
   */
  export type RequestType = "correction" | "revision";

  /** How the director observed the candidate before presenting it. */
  export type ObservationMode = "still" | "playback" | "listening" | "reading";

  /** The exact presented file and the director's decision on it. */
  export interface ICandidate {
    /** Delivered subject; a render report's subject or the output name. */
    subject: string;

    /** Project-relative POSIX path of the presented file. */
    file: string;

    /**
     * Lowercase hexadecimal SHA-256 of the presented bytes.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    sha256: string;

    /** The render report's source revision; null for a file without one. */
    revision: string | null;

    /**
     * ISO 8601 UTC instant at which the candidate was presented.
     *
     * @format date-time
     */
    presentedAt: string;

    /** The director's own observation of the candidate. */
    observed: IObservation;

    /** The director's recorded decision on the presented candidate. */
    decision: string;

    /** Evidence still unresolved when the candidate was presented. */
    unresolved: string[];

    /** Recorded cost of producing the candidate; null when unrecorded. */
    cost: ICost | null;
  }

  /** The observed mode and the scope it covered. */
  export interface IObservation {
    /** How the director observed the candidate. */
    mode: ObservationMode;

    /** The frames, interval or sections the observation covered. */
    scope: string;
  }

  /** An amount in a named unit, such as `USD` or `tokens`. */
  export interface ICost {
    /**
     * Nonnegative amount in `unit`.
     *
     * @minimum 0
     */
    amount: number;

    /** Unit of the amount; totals are kept per unit. */
    unit: string;
  }

  /** One user request against the first candidate. */
  export interface IRequest {
    /** The request's class. */
    type: RequestType;

    /** The user's request as recorded. */
    note: string;

    /**
     * ISO 8601 UTC instant at which the request was recorded.
     *
     * @format date-time
     */
    at: string;

    /**
     * Project-relative review mark that anchors the request to the presented
     * file; null when none was made.
     */
    mark: string | null;
  }
}
