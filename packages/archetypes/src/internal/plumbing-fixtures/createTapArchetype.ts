import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeTap } from "../../architecture/AutoMovieArchetypeTap";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { TAP_BANDS } from "./TAP_BANDS";
import { TAP_SPOUT } from "./TAP_SPOUT";
import { TAP_TURN } from "./TAP_TURN";
import { TAP_UNITS } from "./TAP_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A single-lever mixer tap of a sink or a basin. */
export function createTapArchetype(
  params: AutoMovieArchetypeTap.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTap.Affordance,
  AutoMovieArchetypeTap.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeTap.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeTap.Dimension>(
      "tap",
      TAP_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeTap.Dimension, number> =
    draw.dimensions(TAP_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeTap.Affordance,
    AutoMovieArchetypeTap.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: "mixer tap",
    draw,
  });
  const r: number = d.diameter / 2;
  const at: number = d.outlet + TAP_SPOUT / 2;
  builder.rod(
    "body",
    r,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, d.height, 0),
    { color: "#c9ccd1" },
  );
  builder.rod(
    "spout",
    TAP_SPOUT / 2,
    AutoMovieEngineVector3.create(0, at, 0),
    AutoMovieEngineVector3.create(0, at, d.reach),
    {
      color: "#c9ccd1",
    },
  );
  builder.box(
    "lever",
    AutoMovieEngineVector3.create(0.015, 0.012, 0.09),
    AutoMovieEngineVector3.create(0, d.height + 0.006, -0.02),
    {
      color: "#b9bcc0",
    },
  );
  builder.affordance({
    id: "lever",
    kind: "knob",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.height + 0.012, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "precision",
    aperture: 0.015,
    travel: TAP_TURN,
    parts: ["lever"],
  });
  builder.affordance({
    id: "spout",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        at - TAP_SPOUT / 2,
        d.reach - TAP_SPOUT / 2,
      ),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
