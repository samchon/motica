import type {
  IAutoMovieBeatCaption,
  IAutoMovieCaptionLanguageIdentity,
  IAutoMovieCaptionSidecar,
  IAutoMoviePlanCaptionSidecarProps,
  IAutoMovieScript,
} from "@automovie/interface";

import { buildBeatCaptions } from "../internal/caption-text/buildBeatCaptions";
import { isWebVttIdentifier as isWebVttIdentifierImplementation } from "../internal/caption-text/isWebVttIdentifier";
import { parseCaptionLanguage } from "../internal/caption-text/parseCaptionLanguage";
import { planCaptionSidecar } from "../internal/caption-text/planCaptionSidecar";
import { renderCaptionSidecar } from "../internal/caption-text/renderCaptionSidecar";
import { serializeWebVttIdentifier as serializeWebVttIdentifierImplementation } from "../internal/caption-text/serializeWebVttIdentifier";
import { sliceCaptionSidecar } from "../internal/caption-text/sliceCaptionSidecar";

/** Caption planning, validation, measurement and serialization for Render. */
export namespace AutoMovieRenderCaption {
  /**
   * Index beat captions and their scene slugs by beat id.
   *
   * A script without a tree yields an empty map.
   *
   * @param script The screenplay whose beat captions should be indexed.
   * @returns A map from beat id to its caption and scene slug.
   */
  export function beatCaptions(
    script: IAutoMovieScript,
  ): Map<string, IAutoMovieBeatCaption> {
    return buildBeatCaptions(script);
  }

  /**
   * Accept nonempty WebVTT identifiers without line breaks or `-->`.
   *
   * @param value Candidate header text or cue identifier.
   * @returns `true` when nonempty and free of line breaks and `-->`.
   */
  export function isWebVttIdentifier(value: string): boolean {
    return isWebVttIdentifierImplementation(value);
  }

  /**
   * Parse RFC 5646 syntax without registry lookup.
   *
   * Return null for malformed tags.
   *
   * @param value The authored language tag.
   * @returns Its display and comparison identity, or `null` when malformed.
   */
  export function parseLanguage(
    value: string,
  ): IAutoMovieCaptionLanguageIdentity | null {
    return parseCaptionLanguage(value);
  }

  /**
   * Return header text or a cue identifier verbatim. Throw if invalid.
   *
   * @param value The authored identifier.
   * @returns The unchanged identifier.
   * @throws {Error} When the identifier is empty, holds a line break or holds
   *   `-->`.
   */
  export function serializeWebVttIdentifier(value: string): string {
    return serializeWebVttIdentifierImplementation(value);
  }

  /**
   * Plan one caption entry per continuous beat span on the output frame grid.
   *
   * Give transition frames to the dominant shot. Keep missing captions null.
   *
   * @param props The script, sequence, shots and output frame rate.
   * @returns One caption entry per continuous beat span.
   * @throws {Error} When the rate is not positive or the cut yields no frame.
   */
  export function planSidecar(
    props: IAutoMoviePlanCaptionSidecarProps,
  ): IAutoMovieCaptionSidecar {
    return planCaptionSidecar(props);
  }

  /**
   * Write indented JSON with one terminal newline.
   *
   * @param sidecar The planned caption sidecar.
   * @returns Its stable JSON representation.
   */
  export function renderSidecar(
    sidecar: IAutoMovieCaptionSidecar,
  ): string {
    return renderCaptionSidecar(sidecar);
  }

  /**
   * Clip the sidecar to a half-open frame interval and rebase to frame zero.
   *
   * Refuse empty intervals or starts outside coverage. Clamp the end to coverage.
   *
   * @param sidecar The whole-render caption sidecar.
   * @param frameStart The inclusive start frame.
   * @param frameEnd The exclusive end frame.
   * @returns The clipped sidecar for that chunk.
   */
  export function sliceSidecar(
    sidecar: IAutoMovieCaptionSidecar,
    frameStart: number,
    frameEnd: number,
  ): IAutoMovieCaptionSidecar {
    return sliceCaptionSidecar(sidecar, frameStart, frameEnd);
  }
}
