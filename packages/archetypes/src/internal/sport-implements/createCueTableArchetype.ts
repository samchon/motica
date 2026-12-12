import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCueTable } from "../../sport/AutoMovieArchetypeCueTable";
import { CUE_TABLE_BALL } from "./CUE_TABLE_BALL";
import { CUE_TABLE_BANDS } from "./CUE_TABLE_BANDS";
import { CUE_TABLE_MOUTH } from "./CUE_TABLE_MOUTH";
import { CUE_TABLE_UNITS } from "./CUE_TABLE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A 9 ft pool table: its bed, the cushions' nose line round it and the rails
 * outside.
 */
export function createCueTableArchetype(
  params: AutoMovieArchetypeCueTable.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCueTable.Affordance,
  AutoMovieArchetypeCueTable.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCueTable.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCueTable.Dimension>(
      "cueTable",
      CUE_TABLE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeCueTable.Dimension, number> =
    draw.dimensions(CUE_TABLE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCueTable.Affordance,
    AutoMovieArchetypeCueTable.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: "pool table",
    draw,
  });
  const width: number = d.width;
  const length: number = d.length;
  const bed: number = d.height;
  const nose: number = bed + d.nose * CUE_TABLE_BALL;
  const rail: number = d.rail;
  const corner: number =
    CUE_TABLE_MOUTH.corner / Math.SQRT2;

  // The cabinet's top 9 cm below the bed is authored; no rule states it.
  const drop: number = 0.09;
  const tray: number = bed - drop;
  const edge: number = length / 2 - corner;
  const sideSpan: number =
    edge - CUE_TABLE_MOUTH.side / 2;
  const sideCenter: number =
    (edge + CUE_TABLE_MOUTH.side / 2) / 2;
  builder.box(
    "cabinet",
    AutoMovieEngineVector3.create(width + 2 * rail, tray, length + 2 * rail),
    AutoMovieEngineVector3.create(0, tray / 2, 0),
    { color: "#28352b" },
  );
  builder.box(
    "bed-center",
    AutoMovieEngineVector3.create(width - 2 * corner, drop, length),
    AutoMovieEngineVector3.create(0, bed - drop / 2, 0),
    { color: "#3b6e3b" },
  );
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      builder.box(
        `bed-side-${sx}-${sz}`,
        AutoMovieEngineVector3.create(corner, drop, sideSpan),
        AutoMovieEngineVector3.create(
          (sx * (width - corner)) / 2,
          bed - drop / 2,
          sz * sideCenter,
        ),
        { color: "#3b6e3b" },
      );
      const railId: string = sx === 1 ? "rail-left" : "rail-right";
      builder.box(
        sz === -1 ? railId : `${railId}-foot`,
        AutoMovieEngineVector3.create(rail, nose - tray, sideSpan),
        AutoMovieEngineVector3.create(
          (sx * (width + rail)) / 2,
          (nose + tray) / 2,
          sz * sideCenter,
        ),
        { color: "#5a3a22" },
      );
    }
  for (const sz of [-1, 1])
    builder.box(
      sz === -1 ? "rail-head" : "rail-foot",
      AutoMovieEngineVector3.create(width - 2 * corner, nose - tray, rail),
      AutoMovieEngineVector3.create(
        0,
        (nose + tray) / 2,
        (sz * (length + rail)) / 2,
      ),
      { color: "#5a3a22" },
    );

  for (const [id, x, z] of [
    ["headLeftPocket", (width - corner) / 2, -(length - corner) / 2],
    ["headRightPocket", -(width - corner) / 2, -(length - corner) / 2],
    ["leftPocket", width / 2, 0],
    ["rightPocket", -width / 2, 0],
    ["footLeftPocket", (width - corner) / 2, (length - corner) / 2],
    ["footRightPocket", -(width - corner) / 2, (length - corner) / 2],
  ] as const)
    builder.affordance({
      id,
      kind: "socket",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(x, bed, z),
      ),
      extent: null,
    });
  builder.affordance({
    id: "bed",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, bed, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  for (const [id, x, z, center, span] of [
    ["leftRail", 1, 0, -sideCenter, sideSpan],
    ["rightRail", -1, 0, -sideCenter, sideSpan],
    ["headRail", 0, -1, -length / 2, width - 2 * corner],
    ["footRail", 0, 1, length / 2, width - 2 * corner],
  ] as const)
    builder.affordance({
      id,
      kind: "ledge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create((x * width) / 2, nose, center),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(z, 0, -x),
      ),
      extent: null,
      length: span,
    });
  return { success: true, value: builder.build(d.mass) };
}
