import type { IAutoMovieSemanticMaskEntry } from "@automovie/interface";

import { AutoMovieEngineSemanticMaskColors } from "../../render/AutoMovieEngineSemanticMaskColors";
import { hashRenderId32 } from "../render-id-encoding/hashRenderId32";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IClaim } from "./IClaim";

/*
 * Assign every claim its colour.
 *
 * Claims are visited in ascending id order, so the "smaller id keeps the
 * colour" tie-break is structural rather than a comparison written out: the
 * first claimant of a colour is by construction the smallest id that wants it.
 */
export function allocate(claims: readonly IClaim[]): IAutoMovieSemanticMaskEntry[] {
  const used: Set<number> = new Set<number>();
  return [...claims]
    .sort((left: IClaim, right: IClaim): number =>
      compareCodeUnits(left.id, right.id),
    )
    .map(
      (claim: IClaim): IAutoMovieSemanticMaskEntry => {
        let color: number =
          1 + (hashRenderId32(claim.id) % AutoMovieEngineSemanticMaskColors);
        // Linear probe wrapped inside `[1, COLORS]`, so the sequence visits every
        // assignable colour and `#000000` stays reserved. The entry count is
        // bounded below the palette size, so a free colour always exists and this
        // loop has no failure path to conceal a defect in.
        while (used.has(color))
          color = (color % AutoMovieEngineSemanticMaskColors) + 1;
        used.add(color);
        return {
          id: claim.id,
          kind: claim.kind,
          label: claim.label,
          color: `#${color.toString(16).toUpperCase().padStart(6, "0")}`,
          owner: claim.owner,
          nodes: [...claim.nodes].sort(compareCodeUnits),
          slot: claim.slot,
        };
      },
    );
}
