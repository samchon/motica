import type { IAutoMovieSemanticMask } from "@automovie/interface";

import { digestRenderText } from "../render-id-encoding/digestRenderText";

/** Hash a semantic mask payload in its canonical field and collection order. */
export function digestCanonicalSemanticMaskPayload(
  payload: Omit<IAutoMovieSemanticMask, "digest">,
): string {
  return digestRenderText(JSON.stringify(payload));
}
