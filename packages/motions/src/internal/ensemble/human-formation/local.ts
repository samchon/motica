import { AutoMovieEnginePopulationFormation } from "@automovie/engine";
import type {
  IAutoMovieFormationLayout,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanFormation,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { count as humanFormationCount } from "./count";

/**
 * A slot in the formation's own frame: its lateral and depth offsets from the
 * frame's origin, its facing relative to the frame, and its block, rank and
 * file.
 *
 * @param formation The formation.
 * @param index The slot, from 0 in member order.
 * @returns The local place or a finding naming the unavailable slot.
 */
export function local(
  formation: IAutoMovieMotionHumanFormation,
  index: number,
): IAutoMovieResult<IAutoMovieMotionHumanFormation.ILocal, IAutoMovieMotionError, null> {
  let b: number = 0;
  let within: number = index;
  while (
    b < formation.blocks.length &&
    within >= formation.blocks[b]!.count
  ) {
    within -= formation.blocks[b]!.count;
    ++b;
  }
  if (index < 0 || b === formation.blocks.length || !Number.isInteger(index)) {
    const slots: number = humanFormationCount(formation);
    return refuseHumanMotion({
      kind: "parameter",
      axis: "slot",
      value: index,
      feasible: { kind: "range", minimum: 0, maximum: slots, open: "maximum", unit: "" },
      reason: `slot ${index} lies outside a formation of ${slots} slots`,
      fix: "choose a whole slot index from zero to one less than the number of members",
    });
  }
  const block: IAutoMovieMotionHumanFormation.IBlock = formation.blocks[b]!;

  // The block's own point: the engine's x is lateral, and its z, which grows rank by rank, is read as the depth toward the rear, so rank 0 is the front.
  const point: IAutoMovieVector3 =
    AutoMovieEnginePopulationFormation.formationSlotPosition(
      {
        id: `block${b}`,
        count: block.count,
        layout: block.layout,
        anchor: { x: 0, y: 0, z: 0 },
        facingDeg: 0,
        seed: block.seed ?? 0,
      },
      within,
    );
  const facing: number = block.facing ?? 0;
  const radians: number = (facing * Math.PI) / 180;
  const cosine: number = Math.cos(radians);
  const sine: number = Math.sin(radians);
  const layout: IAutoMovieFormationLayout = block.layout;
  const rank: number =
    layout.kind === "line"
      ? Math.floor(within / layout.files)
      : layout.kind === "column"
        ? within % layout.ranks
        : layout.kind === "wedge"
          ? Math.floor(Math.sqrt(within))
          : 0;
  const file: number =
    layout.kind === "line"
      ? within % layout.files
      : layout.kind === "column"
        ? Math.floor(within / layout.ranks)
        : layout.kind === "wedge"
          ? within - rank * rank
          : within;

  // Turned by the block's facing about its origin (a facing of 90 turns the block's front to the frame's left, as a heading of 90 turns +Z to +X), then moved by its offset.
  const value: IAutoMovieMotionHumanFormation.ILocal = {
    lateral: (block.offset?.lateral ?? 0) + point.x * cosine + point.z * sine,
    depth: (block.offset?.depth ?? 0) - point.x * sine + point.z * cosine,
    facing,
    block: b,
    rank,
    file,
  };
  return { success: true, value };
}
