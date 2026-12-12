import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";

/** Bounded room-path result consumed by the production mix. */
export type IAutoMovieProductionAcousticResponse = IAutoMovieResult<
  IAutoMovieProductionAcousticResponse.IAvailable,
  IAutoMovieConstraintError,
  IAutoMovieProductionAcousticResponse.IUnavailable
>;

/** Response and room-path status retained when no response could be derived. */
export namespace IAutoMovieProductionAcousticResponse {
  /** The acoustic relation between the source and listener. */
  export type Path = "outdoor" | "same-room" | "different-room";

  /** A bounded room-path response the mix can consume. */
  export interface IAvailable {
    /** The bounded response can be consumed. */
    type: "available";
    /** Outdoor direct path, room response or cross-room transmission. */
    path: Path;
    /** Selected production acoustic profile id. */
    profile: string;
    /** Digest of geometry, materials, openings, emitter and listener input. */
    inputRevision: string;
    /** Same-room reverberation time in seconds, otherwise null. */
    reverberationTimeSeconds: number | null;
    /** Same-room direct-to-diffuse energy ratio, otherwise null. */
    directToDiffuseRatio: number | null;
    /** Different-room linear transmission gain, otherwise null. */
    transmissionGain: number | null;
  }

  /** No response was consumed. */
  export interface IUnavailable {
    /** Whether the attempted response was unsupported or was not evaluated. */
    type: "unsupported" | "not-run";
    /** The room path when both endpoints could be bound. */
    path: Path | null;
  }
}
