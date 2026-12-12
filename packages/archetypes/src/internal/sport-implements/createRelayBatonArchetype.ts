import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRelayBaton } from "../../sport/AutoMovieArchetypeRelayBaton";
import { RELAY_BATON_BANDS } from "./RELAY_BATON_BANDS";
import { RELAY_BATON_UNITS } from "./RELAY_BATON_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A relay baton: a smooth hollow tube of round section. */
export function createRelayBatonArchetype(
  params: AutoMovieArchetypeRelayBaton.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRelayBaton.Affordance,
  AutoMovieArchetypeRelayBaton.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRelayBaton.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeRelayBaton.Dimension>(
      "relayBaton",
      RELAY_BATON_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeRelayBaton.Dimension, number> =
    draw.dimensions(RELAY_BATON_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRelayBaton.Affordance,
    AutoMovieArchetypeRelayBaton.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "aluminium",
    id: params.id,
    name: "relay baton",
    draw,
  });
  builder.rod(
    "tube",
    d.diameter / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, d.length, 0),
    { color: "#d4a017" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.length / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.diameter,
    length: d.length,
  });
  builder.affordance({
    id: "front",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.length, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "back",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
