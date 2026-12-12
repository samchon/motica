import type { AutoMovieExternalModelIngestProfile } from "@automovie/interface";

import { EXTERNAL_MODEL_PROFILES } from "./EXTERNAL_MODEL_PROFILES";

/**
 * Whether an untyped selection, such as a command-line or manifest value, names
 * one supported ingest profile exactly.
 *
 * Only an exact element of the frozen profile list passes, so `toString` and
 * other inherited names are refused.
 *
 * @param value Candidate selection of any type.
 * @returns `true` when `value` is one of the profile literals.
 */
export function isExternalModelProfile(
  value: unknown,
): value is AutoMovieExternalModelIngestProfile {
  return (
    typeof value === "string" &&
    EXTERNAL_MODEL_PROFILES.includes(
      value as AutoMovieExternalModelIngestProfile,
    )
  );
}
