import type { IAutoMovieAcousticResponseProfile } from "./IAutoMovieAcousticResponseProfile";

/**
 * The `kind: "adopted-response"` variant of
 * `IAutoMovieAcousticResponseProfile`.
 */
export interface IAutoMovieAcousticResponseProfileAdoptedResponse {
  /** Use a response artifact the production adopted. */
  kind: "adopted-response";

  /** Stable profile identity within the production. */
  id: string;

  /** Manifest-owned response asset path. */
  asset: string;

  /** Digest of the exact adopted bytes. */
  digest: string;

  /**
   * Positive sample rate of an impulse-response asset.
   *
   * @exclusiveMinimum 0
   */
  sampleRate: number;

  /** Explicit source-room and listener-room mapping identities. */
  roomMappings: Array<IAutoMovieAcousticResponseProfile.IAdoptedResponseRoomMapping>;

  /** Optional provider metadata retained as provenance, never authority. */
  provider?: IAutoMovieAcousticResponseProfile.IAdoptedResponseProvider;
}
