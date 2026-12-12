import type { IAutoMovieMotionError, IAutoMovieMotionHumanFormation, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import type { IPrepared as IHumanFormationPrepared } from "./IPrepared";
import { capacity as humanFormationCapacity } from "./capacity";
import { admitFormation } from "./prepare";

/**
 * A formation checked: every block's count within its layout's capacity, every
 * size positive.
 *
 * @param formation The formation.
 * @param read The guide's placed root reader, when required.
 * @returns The placed formation or a finding naming the block or frame at fault.
 */
export function create(
  formation: IAutoMovieMotionHumanFormation,
  read?: IAutoMovieMotionHumanFormation.Reader,
): IAutoMovieResult<IHumanFormationPrepared, IAutoMovieMotionError, IHumanFormationPrepared | null> {
  if (formation.blocks.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "blocks",
      value: 0,
      reason: "a formation has no block",
      fix: "give the formation at least one block",
    });
  for (const [b, block] of formation.blocks.entries()) {
      const capacity: number = humanFormationCapacity(block.layout);
      if (block.count <= 0 || block.count > capacity)
        return refuseHumanMotion({
          kind: "parameter",
          axis: `blocks[${b}].count`,
          value: block.count,
          feasible: {
            kind: "range",
            minimum: 1,
            maximum: capacity === Infinity ? null : capacity,
            unit: "",
          },
          reason: `block ${b} holds ${block.count} members, which its ${block.layout.kind} layout cannot place`,
          fix: "give the block a whole number of members its layout holds",
        });
  }

  return admitFormation(formation, read);
}
