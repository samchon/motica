import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeRamp } from "../../architecture/AutoMovieArchetypeRamp";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IRampSectionVector } from "./IRampSectionVector";
import { RAMP_BANDS } from "./RAMP_BANDS";
import { RAMP_LANDING } from "./RAMP_LANDING";
import { RAMP_UNITS } from "./RAMP_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Creates a straight ramp that rises along `+Z` from nominal floor level. */
export function createRampArchetype(
  params: AutoMovieArchetypeRamp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRamp.Affordance,
  AutoMovieArchetypeRamp.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRamp.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeRamp.Dimension>(
      "ramp",
      RAMP_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeRamp.Dimension, number> =
    draw.dimensions(RAMP_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const run: number = d.rise / d.slope;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRamp.Affordance,
    AutoMovieArchetypeRamp.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: "ramp",
    draw,
  });

  // The incline: a thin slab whose upper face lies in the slope, which runs from the floor at z = 0 to the rise at z = run.
  const length: number = Math.hypot(run, d.rise);
  const normal: IRampSectionVector = {
    y: run / length,
    z: -d.rise / length,
  };
  const middle: IRampSectionVector ={ y: d.rise / 2, z: run / 2 };

  // The slab's thickness is picture only. A slab of any thickness laid from the very foot would dip under the floor, so it starts where its lower edge meets the floor, a millimetre clear: the toe it leaves out is lower than the slab is thick.
  const slab: number = 0.01;
  const toe: number = slab / d.slope + 0.001;
  const centre: number = (toe + length) / 2;
  builder.box(
    "incline",
    AutoMovieEngineVector3.create(d.width, slab, length - toe),
    AutoMovieEngineVector3.create(
      0,
      (centre * d.rise) / length - (normal.y * slab) / 2,
      (centre * run) / length - (normal.z * slab) / 2,
    ),
    {
      color: "#b9b4a8",
      rotation: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, 0, 0),
        AutoMovieEngineVector3.create(0, normal.y, normal.z),
        AutoMovieEngineVector3.create(1, 0, 0),
      ).rotation,
    },
  );

  // What carries the slab between its foot and the landing: a block under its upper half, whose front edge meets the slab's lower face at the middle of the incline.
  builder.box(
    "support",
    AutoMovieEngineVector3.create(d.width, d.rise / 2 - slab, run / 2),
    AutoMovieEngineVector3.create(0, d.rise / 4 - slab / 2, (run * 3) / 4),
    { color: "#b9b4a8" },
  );
  builder.box(
    "landing",
    AutoMovieEngineVector3.create(d.width, d.rise, RAMP_LANDING),
    AutoMovieEngineVector3.create(0, d.rise / 2, run + RAMP_LANDING / 2),
    { color: "#b9b4a8" },
  );
  builder.affordance({
    id: "slope",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, middle.y, middle.z),
      AutoMovieEngineVector3.create(0, normal.y, normal.z),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.width,
    depth: length,
  });
  builder.affordance({
    id: "top",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.rise, run),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
    ),
    extent: null,
    length: d.width,
  });
  builder.affordance({
    id: "landing",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.rise, run + RAMP_LANDING / 2),
    ),
    extent: null,
    width: d.width,
    depth: RAMP_LANDING,
  });
  return { success: true, value: builder.build(d.mass) };
}
