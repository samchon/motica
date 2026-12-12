import type { AutoMovieViolationKind } from "@automovie/interface";

/**
 * A known clip-shape refusal at the playback boundary. Readers reporting
 * authored findings may catch this class while letting other errors propagate.
 */
export class ClipPlaybackInputError extends Error {
  public constructor(
    public readonly kind: AutoMovieViolationKind,
    public readonly path: string,
    public readonly value: unknown,
    reason: string,
  ) {
    super(reason);
  }
}
