import type { IAutoMovieSemanticMask } from "@automovie/interface";

import { canonicalSemanticMaskPayload } from "./canonicalSemanticMaskPayload";
import { digestCanonicalSemanticMaskPayload } from "./digestCanonicalSemanticMaskPayload";

export function digestSemanticMask(
  mask: Omit<IAutoMovieSemanticMask, "digest">,
): string {
  return digestCanonicalSemanticMaskPayload(canonicalSemanticMaskPayload(mask));
}
