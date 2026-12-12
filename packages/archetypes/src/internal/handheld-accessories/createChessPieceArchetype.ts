import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeChessPiece } from "../../props/AutoMovieArchetypeChessPiece";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { CHESS_PIECE_BASE } from "./CHESS_PIECE_BASE";
import { CHESS_PIECE_HEIGHTS } from "./CHESS_PIECE_HEIGHTS";
import { CHESS_PIECE_MASS_PER_HEIGHT } from "./CHESS_PIECE_MASS_PER_HEIGHT";

/** Build a wooden chess piece standing on its base at Y zero. */
export function createChessPieceArchetype(
  params: AutoMovieArchetypeChessPiece.IParams,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeChessPiece.Affordance,
  AutoMovieArchetypeChessPiece.Dimension
> {
  const kind: AutoMovieArchetypeChessPiece.Kind = params.kind;
  const side: AutoMovieArchetypeChessPiece.Side = params.side ?? "white";
  const errors = [
    ...(Object.hasOwn(CHESS_PIECE_HEIGHTS, kind)
      ? []
      : refuseArchetypeVariant("chessPiece", "kind", kind, CHESS_PIECE_HEIGHTS).errors),
    ...(Object.hasOwn(CHESS_PIECE_COLORS, side)
      ? []
      : refuseArchetypeVariant("chessPiece", "side", side, CHESS_PIECE_COLORS).errors),
  ];
  if (errors.length > 0) return { success: false, value: null, errors };
  const height: number = CHESS_PIECE_HEIGHTS[kind];
  const base: number = CHESS_PIECE_BASE * height;
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeChessPiece.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "chessPiece",
      { height: "m", base: "m", mass: "kg" },
      undefined,
    );
  draw.derive("height", height);
  draw.derive("base", base);
  draw.derive("mass", CHESS_PIECE_MASS_PER_HEIGHT * height);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeChessPiece.Affordance,
    AutoMovieArchetypeChessPiece.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id ?? "chessPiece",
    name: `${side} ${kind}`,
    material: "wood",
    draw,
  });
  const color: string = CHESS_PIECE_COLORS[side];
  builder.rod(
    "base",
    base / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, 0.15 * height, 0),
    { color },
  );
  builder.rod(
    "body",
    base / 4,
    AutoMovieEngineVector3.create(0, 0.15 * height, 0),
    AutoMovieEngineVector3.create(0, 0.8 * height, 0),
    {
      color,
    },
  );
  builder.ball(
    "head",
    0.1 * height,
    AutoMovieEngineVector3.create(0, 0.9 * height, 0),
    { color },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0.85 * height, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "precision",
    aperture: base / 2,
    length: 0.3 * height,
  });
  builder.affordance({
    id: "base",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(CHESS_PIECE_MASS_PER_HEIGHT * height) };
}

/** The contrasting finishes for the two sides. */
const CHESS_PIECE_COLORS: Readonly<Record<AutoMovieArchetypeChessPiece.Side, string>> = {
  white: "#efe4cf",
  black: "#2b2622",
};
