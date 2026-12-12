import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeLectern } from "../../furniture/AutoMovieArchetypeLectern";
import { LECTERN_BANDS } from "./LECTERN_BANDS";
import { LECTERN_UNITS } from "./LECTERN_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Build a wooden lectern centred at the floor origin.
 *
 * @param params Optional object ID and finite fixed values in the bands. The ID
 *   defaults to `lectern`.
 * @param seed Numeric seed for omitted settings. Without it, the mass defaults
 *   to 22.5 kilograms.
 * @returns A lectern with a sloped `top` frame and a `front` ledge contact at
 *   the lower edge of the reading surface.
 * @throws {IAutoMovieArchetypeError} If a fixed dimension is outside its band.
 */
export function createLecternArchetype(
  params: AutoMovieArchetypeLectern.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLectern.Affordance,
  AutoMovieArchetypeLectern.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLectern.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLectern.Dimension>(
      "lectern",
      LECTERN_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeLectern.Dimension, number> =
    draw.dimensions(LECTERN_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeLectern.Affordance,
    AutoMovieArchetypeLectern.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "lectern",
    draw,
  });
  const slope: number = d.slope * AutoMovieArchetypeUnits.DEGREE;
  const run: number = d.depth * Math.cos(slope);
  const front: number = d.height - d.depth * Math.sin(slope);
  builder.box(
    "cabinet",
    AutoMovieEngineVector3.create(d.width, front, run),
    AutoMovieEngineVector3.create(0, front / 2, 0),
    {
      color: "#6b4a2f",
    },
  );
  // The surface's middle, its slab hung below the surface's plane.
  const middle: ICreateMiddle = {
    y: (d.height + front) / 2 - (ESTIMATES.slab / 2) * Math.cos(slope),
    z: -(ESTIMATES.slab / 2) * Math.sin(slope),
  };
  builder.box(
    "surface",
    AutoMovieEngineVector3.create(d.width, ESTIMATES.slab, d.depth),
    AutoMovieEngineVector3.create(0, middle.y, middle.z),
    {
      color: "#7d5a3c",
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle(
        AutoMovieEngineVector3.create(1, 0, 0),
)(
        d.slope,
      ),
    },
  );
  const normal: ReturnType<typeof AutoMovieEngineVector3.create> =
    AutoMovieEngineVector3.create(0, Math.cos(slope), Math.sin(slope));
  builder.affordance({
    id: "top",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, (d.height + front) / 2, 0),
      normal,
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.width,
    depth: d.depth,
  });
  builder.affordance({
    id: "front",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, front, run / 2),
      normal,
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    length: d.width,
  });
  return { success: true, value: builder.build(d.mass) };
}

interface ICreateMiddle {
  y: number;
  z: number;
}

/**
 * The construction sizes no source read gives, metres, each an estimate no act
 * reads and no band declares: `slab`, the reading surface's thickness.
 */
const ESTIMATES: Readonly<IEstimates> = { slab: 0.02 };

interface IEstimates {
  slab: number;
}
