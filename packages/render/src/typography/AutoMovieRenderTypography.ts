import { decodeFontSources as decodeFontSourcesInternal } from "../internal/font-decoding/decodeFontSources";
import type { IAutoMovieRenderTypographyDecodeFontSourcesProps } from "./IAutoMovieRenderTypographyDecodeFontSourcesProps";

/** Render-owned typography preparation. */
export namespace AutoMovieRenderTypography {
  /**
   * Decode fonts by source id before drawing the shot.
   *
   * Verify embedded SHA-256 digests with Web Crypto in a secure context.
   * Project assets require a host reader that verifies their ledger digest.
   * A refusal keeps the fonts decoded from independent valid sources.
   *
   * @param props The shot's font sources and optional project asset reader.
   * @returns A new map from source id to decoded font; each record shares
   *   nothing with the input or another record.
   * @throws When the host cannot provide the required cryptography implementation.
   */
  export function decodeFontSources(
    props: IAutoMovieRenderTypographyDecodeFontSourcesProps,
  ): ReturnType<typeof decodeFontSourcesInternal> {
    return decodeFontSourcesInternal(props);
  }
}
