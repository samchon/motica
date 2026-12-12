/** Portable identities the production host rederives before replaying a take. */
export interface IAutoMovieMotionTakeProvenance {
  /**
   * Source and data inputs, keyed by unique production-relative POSIX path with
   * lowercase SHA-256 digests.
   */
  files: readonly IAutoMovieMotionTakeProvenance.IFile[];

  /**
   * Runtime bindings, including package versions for replay owners and any
   * backends used.
   */
  providers: readonly IAutoMovieMotionTakeProvenance.IProvider[];

  /** Exact authored seeds with unique owner or entity ids. */
  seeds: readonly IAutoMovieMotionTakeProvenance.ISeed[];
}

/** Named shapes of `IAutoMovieMotionTakeProvenance`. */
export namespace IAutoMovieMotionTakeProvenance {
  /** One element of `files` of `IAutoMovieMotionTakeProvenance`. */
  export interface IFile {
    /** Portable path rooted in the production. */
    path: string;

    /**
     * Lowercase hexadecimal SHA-256 of the file bytes.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    sha256: string;
  }

  /** One element of `providers` of `IAutoMovieMotionTakeProvenance`. */
  export interface IProvider {
    /** Unique stable binding id. */
    id: string;

    /** Exact version of the provider or backend used. */
    version: string;
  }

  /** One element of `seeds` of `IAutoMovieMotionTakeProvenance`. */
  export interface ISeed {
    /** Stable id of the seed's owner or entity. */
    id: string;

    /** Exact seed string supplied to the owner. */
    value: string;
  }
}
