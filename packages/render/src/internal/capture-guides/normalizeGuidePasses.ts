import type { AutoMovieGuidePass } from "@automovie/interface";

import { isGuidePass } from "./isGuidePass";

/**
 * Validate a requested pass list and fold repeats, keeping each pass at its
 * first position.
 *
 * Throws `unknown guide pass "<name>"` for a name outside
 * `GUIDE_PASSES`. `planGuidePassOutputs` and the chunked sequence
 * planner both normalize through it, so a request means the same pass order
 * everywhere.
 */
export function normalizeGuidePasses(
  passes: readonly string[],
): AutoMovieGuidePass[] {
  const seen: Set<AutoMovieGuidePass> = new Set();
  const normalized: AutoMovieGuidePass[] = [];
  for (const pass of passes) {
    if (isGuidePass(pass) === false)
      throw new Error(`unknown guide pass "${pass}"`);
    if (seen.has(pass)) continue;
    seen.add(pass);
    normalized.push(pass);
  }
  return normalized;
}
