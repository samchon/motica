import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeJumpPit } from "../../sport/AutoMovieArchetypeJumpPit";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A long jump's take-off board and sand landing area, both flush with the
 * runway.
 */
export function createJumpPitArchetype(
  params: AutoMovieArchetypeJumpPit.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeJumpPit.Affordance,
  AutoMovieArchetypeJumpPit.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeJumpPit.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeJumpPit.Dimension>(
      "jumpPit",
      AutoMovieArchetypeJumpPit.UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeJumpPit.Dimension, number> =
    draw.dimensions(AutoMovieArchetypeJumpPit.BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeJumpPit.Affordance,
    AutoMovieArchetypeJumpPit.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: "long jump pit",
    draw,
  });

  // The board: its far edge the take-off line at the origin.
  builder.box(
    "board",
    AutoMovieEngineVector3.create(
      d.boardLength,
      AutoMovieArchetypeJumpPit.BOARD_DEPTH,
      d.boardWidth,
    ),
    AutoMovieEngineVector3.create(
      0,
      -AutoMovieArchetypeJumpPit.BOARD_DEPTH / 2,
      -d.boardWidth / 2,
    ),
    { color: "#f2f2ee" },
  );
  builder.affordance({
    id: "board",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, -d.boardWidth / 2),
    ),
    extent: null,
    width: d.boardLength,
    depth: d.boardWidth,
  });

  // The sand: from `gap` beyond the line to `reach`.
  const length: number = d.reach - d.gap;
  const centre: number = d.gap + length / 2;
  builder.box(
    "sand",
    AutoMovieEngineVector3.create(
      d.width,
      AutoMovieArchetypeJumpPit.SAND_DEPTH,
      length,
    ),
    AutoMovieEngineVector3.create(
      0,
      -AutoMovieArchetypeJumpPit.SAND_DEPTH / 2,
      centre,
    ),
    { color: "#d8c08a" },
  );
  builder.affordance({
    id: "sand",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, centre),
    ),
    extent: null,
    width: d.width,
    depth: length,
  });
  return { success: true, value: builder.build(d.mass) };
}
