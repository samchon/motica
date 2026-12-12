import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeBoard } from "../../architecture/AutoMovieArchetypeBoard";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { BOARD_BANDS } from "./BOARD_BANDS";
import { BOARD_ESTIMATES as ESTIMATES } from "./BOARD_ESTIMATES";
import { BOARD_NAMES as NAMES } from "./BOARD_NAMES";
import { BOARD_SIZES } from "./BOARD_SIZES";
import { BOARD_UNITS } from "./BOARD_UNITS";
import type { IBoardSize } from "./IBoardSize";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A wall board: a whiteboard, a blackboard or a cork notice board. */
export function createBoardArchetype(
  params: AutoMovieArchetypeBoard.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBoard.Affordance,
  AutoMovieArchetypeBoard.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBoard.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBoard.Dimension>(
      "board",
      BOARD_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeBoard.Kind = params.kind;
  if (!Object.hasOwn(BOARD_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, BOARD_BANDS);
  const size: IBoardSize = draw.model<AutoMovieArchetypeBoard.Size>(
    "size",
    params.size,
    BOARD_SIZES[kind],
  );
  const d: Partial<Record<AutoMovieArchetypeBoard.Dimension, number>> = {
    ...draw.dimensions(
      BOARD_BANDS[kind],
      BOARD_BANDS,
    ),
    ...size.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBoard.Affordance,
    AutoMovieArchetypeBoard.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: `${NAMES[kind]} ${size.name}`,
    draw,
  });
  const height: number = d.height!;
  const width: number = d.width!;
  const depth: number = d.depth!;
  const bottom: number = d.mount ?? 0;
  builder.box(
    "board",
    AutoMovieEngineVector3.create(width, height, depth),
    AutoMovieEngineVector3.create(0, bottom + height / 2, depth / 2),
    {
      color:
        kind === "whiteboard"
          ? "#f7f7f7"
          : kind === "blackboard"
            ? "#2f4f3f"
            : "#b98a5a",
    },
  );
  builder.affordance({
    id: "face",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, bottom + height / 2, depth),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width,
    depth: height,
  });
  if (kind !== "noticeBoard") {
    const tray: number = d.tray!;
    builder.box(
      "tray",
      AutoMovieEngineVector3.create(width, ESTIMATES.lip, tray),
      AutoMovieEngineVector3.create(0, bottom, tray / 2),
      {
        color: "#b9bec4",
      },
    );
    builder.affordance({
      id: "tray",
      kind: "ledge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, bottom + ESTIMATES.lip / 2, tray),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      length: width,
    });
  }
  return { success: true, value: builder.build(d.mass!) };
}
