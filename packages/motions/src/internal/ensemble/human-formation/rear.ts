import type { IAutoMovieMotionHumanFormation } from "@automovie/interface";

/**
 * A block's rear rank: the greatest rank its slots stand in.
 *
 * @param formation The formation.
 * @param block The block, from 0.
 * @returns The rank, 0 for a block of one rank.
 */
export function rear(
  formation: IAutoMovieMotionHumanFormation,
  block: number,
): number {
  const { count, layout }: IAutoMovieMotionHumanFormation.IBlock = formation.blocks[block]!;
  // Columns wrap back to rank zero at the start of each new file.
  if (layout.kind === "column") return Math.min(count, layout.ranks) - 1;
  if (layout.kind === "line") return Math.floor((count - 1) / layout.files);
  if (layout.kind === "wedge") return Math.floor(Math.sqrt(count - 1));
  return 0;
}
