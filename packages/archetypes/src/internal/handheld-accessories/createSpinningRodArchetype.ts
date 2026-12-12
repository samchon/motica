import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSpinningRod } from "../../props/AutoMovieArchetypeSpinningRod";
import { SPINNING_ROD_BANDS } from "./SPINNING_ROD_BANDS";
import { SPINNING_ROD_GRIP } from "./SPINNING_ROD_GRIP";
import { SPINNING_ROD_UNITS } from "./SPINNING_ROD_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A spinning rod with its reel: the rod standing on its butt along `+Y`, the
 * reel hanging under it toward `-Z` just above the grip, its handle on the left
 * (`-X`) turning about the reel's axis across the rod.
 */
export function createSpinningRodArchetype(
  params: AutoMovieArchetypeSpinningRod.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSpinningRod.Affordance,
  AutoMovieArchetypeSpinningRod.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSpinningRod.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSpinningRod.Dimension>(
      "spinningRod",
      SPINNING_ROD_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeSpinningRod.Dimension, number> =
    draw.dimensions(SPINNING_ROD_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSpinningRod.Affordance,
    AutoMovieArchetypeSpinningRod.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "plastic",
    id: params.id,
    name: "spinning rod",
    draw,
  });
  const radius: number = 0.006;
  builder.rod(
    "rod",
    radius,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, d.length, 0),
    { color: "#2c2f33" },
  );
  // The reel under the rod just above the grip, its axis across the rod.
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    SPINNING_ROD_GRIP + 0.05,
    -0.07,
  );
  builder.box("reel", AutoMovieEngineVector3.create(0.045, 0.05, 0.06), axis, {
    color: "#7d8288",
  });
  const hub: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    -0.03,
    axis.y,
    axis.z,
  );
  const knob: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    -0.03,
    axis.y - d.crank,
    axis.z,
  );
  builder.rod("arm", 0.004, hub, knob, { color: "#4a4e53" });
  builder.rod(
    "knob",
    0.008,
    knob,
    AutoMovieEngineVector3.create(-0.055, knob.y, knob.z),
    {
      color: "#1d1f22",
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, SPINNING_ROD_GRIP / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 0.025,
    length: SPINNING_ROD_GRIP,
  });
  builder.affordance({
    id: "tip",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.length, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "crank",
    kind: "crank",
    extent: null,
    parts: ["arm", "knob"],
    frame: AutoMovieArchetypeFrame.facing(
      hub,
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
  });
  builder.affordance({
    id: "handle",
    kind: "handle",
    rides: "crank",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(-0.045, knob.y, knob.z),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "precision",
    aperture: 0.016,
    length: 0.025,
  });
  return { success: true, value: builder.build(d.mass) };
}
