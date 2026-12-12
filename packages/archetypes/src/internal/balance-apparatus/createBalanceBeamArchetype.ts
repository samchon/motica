import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeBalanceBeam } from "../../gym/AutoMovieArchetypeBalanceBeam";
import { BALANCE_BEAM_BANDS } from "./BALANCE_BEAM_BANDS";
import { BALANCE_BEAM_UNITS } from "./BALANCE_BEAM_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A competition balance beam with a narrow flat bearing surface, shaped sides
 * and two floor stands.
 */
export function createBalanceBeamArchetype(
  params: AutoMovieArchetypeBalanceBeam.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBalanceBeam.Affordance,
  AutoMovieArchetypeBalanceBeam.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBalanceBeam.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "balanceBeam",
      BALANCE_BEAM_UNITS,
      seed,
      params,
      errors,
    );
  const values: Record<AutoMovieArchetypeBalanceBeam.Dimension, number> =
    draw.dimensions(BALANCE_BEAM_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const length: number = values.length;
  const height: number = values.height;
  const width: number = values.width;
  const depth: number = values.sectionDepth;
  const half: number = width / 2;
  const widest: number = values.sectionWidth / 2;
  const section: readonly (readonly [number, number])[] = [
    [-half, height],
    [half, height],
    [widest, height - depth / 2],
    [half, height - depth],
    [-half, height - depth],
    [-widest, height - depth / 2],
  ];
  const corners: IAutoMovieVector3[] = [-length / 2, length / 2].flatMap(
    (z: number): IAutoMovieVector3[] =>
      section.map(([x, y]: readonly [number, number]): IAutoMovieVector3 =>
        AutoMovieEngineVector3.create(x, y, z),
      ),
  );
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBalanceBeam.Affordance,
    AutoMovieArchetypeBalanceBeam.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: "balance beam",
    draw,
  });
  builder.convex("beam", corners, undefined, { color: "#ccaa79" });

  // The stand placement and construction are simplified. Each foot stays
  // inside the published maximum base width and reaches the floor.
  const base: number = 0.08;
  for (const side of [-1, 1] as const) {
    const name: string = side < 0 ? "back" : "front";
    const z: number = side * length * 0.28;
    builder.box(
      `foot-${name}`,
      AutoMovieEngineVector3.create(1.06, base, 0.2),
      AutoMovieEngineVector3.create(0, base / 2, z),
      {
        color: "#484e5b",
      },
    );
    const leg: number = height - depth - base;
    builder.box(
      `stand-${name}`,
      AutoMovieEngineVector3.create(0.12, leg, 0.14),
      AutoMovieEngineVector3.create(0, base + leg / 2, z),
      {
        color: "#636d82",
      },
    );
  }
  builder.affordance({
    id: "surface",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  return { success: true, value: builder.build(values.mass) };
}
