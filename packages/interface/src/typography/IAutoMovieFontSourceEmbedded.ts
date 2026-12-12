/**
 * A font the production synthesizes in its own code, with provenance fixed by
 * the digest of the bytes produced, as `IAutoMovieImage` carries code-generated
 * PNG bytes.
 */
export interface IAutoMovieFontSourceEmbedded {
  /** Discriminator. */
  kind: "embedded";

  /** Id a text layer's `font` cites, unique among the shot's fonts. */
  id: string;

  /**
   * Standard-alphabet padded base64 (RFC 4648 section 4) of the TrueType bytes,
   * without a `data:` prefix.
   */
  data: string;

  /**
   * `sha256:` and 64 lowercase hex digits of the SHA-256 of the decoded bytes;
   * `render` refuses bytes that do not hash to it.
   *
   * @pattern ^sha256:[0-9a-f]{64}$
   */
  digest: string;

  /**
   * Nonblank record of the production source file and function building the
   * bytes, such as `src/fonts/blockFont.ts#blockFont`.
   */
  origin: string;
}
