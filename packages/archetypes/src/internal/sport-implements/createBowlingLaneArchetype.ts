import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeBowlingLane } from "../../sport/AutoMovieArchetypeBowlingLane";
import { BOWLING_LANE_PINS } from "./BOWLING_LANE_PINS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A ten-pin lane with the foul line at Z=0, the approach along −Z and the first
 * pin 60 ft along +Z.
 */
export function createBowlingLaneArchetype(
  params: AutoMovieArchetypeBowlingLane.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<AutoMovieArchetypeBowlingLane.Affordance, "width"> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<"width"> =
    new AutoMovieArchetypeDrawSession("bowlingLane", { width: "m" }, seed, {}, errors);
  const { width }: Record<"width", number> = draw.dimensions({
    width: AutoMovieArchetypeBand.metres(
      41 * AutoMovieArchetypeUnits.INCH,
      42 * AutoMovieArchetypeUnits.INCH,
      "USBC Equipment Specifications, lane width 41.5 ± 0.5 in",
    ),
  });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBowlingLane.Affordance,
    "width"
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "ten-pin bowling lane",
    draw,
  });
  const spacing: number = 12 * AutoMovieArchetypeUnits.INCH;
  const head: number = 60 * spacing;
  const length: number = head + 34.1875 * AutoMovieArchetypeUnits.INCH;
  const approach: number = 15 * spacing;
  const line: number = AutoMovieArchetypeUnits.INCH;
  const thick: number = 0.08;
  const gutter: number = 9.25 * AutoMovieArchetypeUnits.INCH;
  builder.box(
    "approach",
    AutoMovieEngineVector3.create(width + 2 * gutter, thick, approach - line),
    AutoMovieEngineVector3.create(0, -thick / 2, -(approach + line) / 2),
    { color: "#b68b52" },
  );
  builder.box(
    "foulLine",
    AutoMovieEngineVector3.create(width + 2 * gutter, thick, line),
    AutoMovieEngineVector3.create(0, -thick / 2, -line / 2),
    { color: "#24201e" },
  );
  builder.box(
    "lane",
    AutoMovieEngineVector3.create(width, thick, length),
    AutoMovieEngineVector3.create(0, -thick / 2, length / 2),
    {
      color: "#d8ad67",
    },
  );
  for (const [id, side] of [
    ["leftGutter", 1],
    ["rightGutter", -1],
  ] as const) {
    const x: number = (side * (width + gutter)) / 2;
    builder.box(
      id,
      AutoMovieEngineVector3.create(gutter, thick, length),
      AutoMovieEngineVector3.create(x, -0.11 - thick / 2, length / 2),
      { color: "#51555b" },
    );
    builder.affordance({
      id,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(x, -0.11, length / 2),
      ),
      extent: null,
      width: gutter,
      depth: length,
    });
  }
  builder.affordance({
    id: "approach",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, -approach / 2),
    ),
    extent: null,
    width: width + 2 * gutter,
    depth: approach,
  });
  builder.affordance({
    id: "lane",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, length / 2),
    ),
    extent: null,
    width,
    depth: length,
  });
  builder.affordance({
    id: "foulLine",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  for (let row: number = 0; row < 4; ++row)
    for (let column: number = 0; column <= row; ++column) {
      const index: number = (row * (row + 1)) / 2 + column;
      const id: AutoMovieArchetypeBowlingLane.Pin =
        BOWLING_LANE_PINS[index]!;
      const point: ReturnType<typeof AutoMovieEngineVector3.create> =
        AutoMovieEngineVector3.create(
          (row / 2 - column) * spacing,
          0,
          head + (row * spacing * Math.sqrt(3)) / 2,
        );
      builder.rod(
        id,
        1.125 * AutoMovieArchetypeUnits.INCH,
        { ...point, y: -0.001 },
        point,
        {
          color: "#7a5d39",
        },
      );
      builder.affordance({
        id,
        kind: "socket",
        frame: AutoMovieArchetypeFrame.upright(point),
        extent: null,
      });
    }
  // A fixed lane uses a nominal assembly mass, independent of pin mass.
  return { success: true, value: builder.build(1000) };
}
