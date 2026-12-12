import type {
  IAutoMovieResult,
  IAutoMovieSemanticMask,
  IAutoMovieSemanticMaskError,
} from "@automovie/interface";

import { SEMANTIC_MASK_PROTOCOL } from "./SEMANTIC_MASK_PROTOCOL";
import { SEMANTIC_MASK_VERSION } from "./SEMANTIC_MASK_VERSION";
import { canonicalSemanticMaskPayload } from "./canonicalSemanticMaskPayload";
import { digestCanonicalSemanticMaskPayload } from "./digestCanonicalSemanticMaskPayload";
import { invalidSemanticMask } from "./invalidSemanticMask";
import { verifySemanticMaskSchema } from "./verifySemanticMaskSchema";

/** Verify the current wire format and return its canonical mask. */
export function verifySemanticMask(
  input: unknown,
): IAutoMovieResult<IAutoMovieSemanticMask, IAutoMovieSemanticMaskError, null> {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input) ||
    !Object.hasOwn(input, "version") ||
    !Object.hasOwn(input, "protocol")
  )
    return {
      success: false,
      value: null,
      errors: [
        invalidSemanticMask(
          "$input",
          input,
          "A semantic mask with explicit version and protocol fields.",
        ),
      ],
    };
  const header: Record<string, unknown> = input as Record<string, unknown>;
  const version: unknown = header.version;
  const protocol: unknown = header.protocol;
  const currentVersion: boolean = version === SEMANTIC_MASK_VERSION;
  if (!currentVersion || protocol !== SEMANTIC_MASK_PROTOCOL)
    return {
      success: false,
      value: null,
      errors: [
        {
          domain: "semantic-mask",
          kind: "unsupported",
          severity: "error",
          path: currentVersion ? "$input.protocol" : "$input.version",
          value: currentVersion ? protocol : version,
          expected: `Version ${SEMANTIC_MASK_VERSION} with protocol ${SEMANTIC_MASK_PROTOCOL}.`,
          reason: "The semantic mask format is unsupported.",
          fix: "Regenerate the sidecar with the current mask protocol.",
        },
      ],
    };

  const error: IAutoMovieSemanticMaskError | null =
    verifySemanticMaskSchema(input);
  if (error !== null) return { success: false, value: null, errors: [error] };

  const mask: IAutoMovieSemanticMask = input as IAutoMovieSemanticMask;
  const payload: Omit<IAutoMovieSemanticMask, "digest"> =
    canonicalSemanticMaskPayload(mask);
  const expected: string = digestCanonicalSemanticMaskPayload(payload);
  if (mask.digest !== expected)
    return {
      success: false,
      value: null,
      errors: [
        {
          domain: "semantic-mask",
          kind: "digest-mismatch",
          severity: "error",
          path: "$input.digest",
          value: mask.digest,
          expected,
          reason: "The declared digest differs from the canonical mask digest.",
          fix: "Use the unmodified sidecar emitted for these mask frames.",
        },
      ],
    };
  return { success: true, value: { ...payload, digest: expected } };
}
