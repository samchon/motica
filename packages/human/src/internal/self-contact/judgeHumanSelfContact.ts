import { AutoMovieEngineFilmTolerance } from "@automovie/engine";

import type { IHumanSelfContactDeclaration } from "./IHumanSelfContactDeclaration";
import type { IHumanSelfContactPair } from "./IHumanSelfContactPair";
import type { IHumanSelfContactVerdict } from "./IHumanSelfContactVerdict";

/**
 * Judge one pose's measured region pairs against its declared contacts.
 *
 * A crossing is a defect unless a `press` declaration admits it within
 * `AutoMovieEngineFilmTolerance.SELF`; a `touch` declaration admits contact
 * but no crossing. Declared pairs that never met close the list as `apart`.
 */
export function judgeHumanSelfContact(
  pairs: readonly IHumanSelfContactPair[],
  declarations: readonly IHumanSelfContactDeclaration[],
): IHumanSelfContactVerdict[] {
  const key = (regions: readonly [string, string]): string =>
    regions[0] < regions[1]
      ? `${regions[0]}\u0000${regions[1]}`
      : `${regions[1]}\u0000${regions[0]}`;
  const declared: Map<string, IHumanSelfContactDeclaration> = new Map();
  for (const declaration of declarations) {
    const at: string = key(declaration.regions);
    // A press admits what a touch does, so the looser declaration wins.
    if (declared.get(at)?.kind !== "press") declared.set(at, declaration);
  }
  const met: Set<string> = new Set();
  const verdicts: IHumanSelfContactVerdict[] = pairs.map(
    (pair: IHumanSelfContactPair): IHumanSelfContactVerdict => {
      const at: string = key(pair.regions);
      met.add(at);
      const kind: "touch" | "press" | null = declared.get(at)?.kind ?? null;
      return {
        regions: pair.regions,
        pair,
        declared: kind,
        verdict:
          pair.crossings === 0
            ? kind === null
              ? "contact"
              : "declared"
            : kind === "press" &&
                pair.depth <= AutoMovieEngineFilmTolerance.SELF
              ? "declared"
              : "defect",
      };
    },
  );
  for (const [at, declaration] of declared)
    if (!met.has(at))
      verdicts.push({
        regions: declaration.regions,
        pair: null,
        declared: declaration.kind,
        verdict: "apart",
      });
  return verdicts;
}
