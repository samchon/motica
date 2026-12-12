import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeTransitionRack } from "../../sport/AutoMovieArchetypeTransitionRack";
import { TRANSITION_RACK_BANDS } from "./TRANSITION_RACK_BANDS";
import { TRANSITION_RACK_BAR } from "./TRANSITION_RACK_BAR";
import { TRANSITION_RACK_STEEL } from "./TRANSITION_RACK_STEEL";
import { TRANSITION_RACK_UNITS } from "./TRANSITION_RACK_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** One bay of a triathlon transition rack: a horizontal bar on two A-frame ends. */
export function createTransitionRackArchetype(
  params: AutoMovieArchetypeTransitionRack.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTransitionRack.Affordance,
  AutoMovieArchetypeTransitionRack.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeTransitionRack.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "transitionRack",
      TRANSITION_RACK_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeTransitionRack.Dimension, number> =
    draw.dimensions(TRANSITION_RACK_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeTransitionRack.Affordance,
    AutoMovieArchetypeTransitionRack.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "transition rack",
    material: "steel",
    draw,
  });
  const radius: number = TRANSITION_RACK_BAR / 2;
  const axis: number = d.height - radius;
  // Each leg runs on the line from the bar's end down to a floor point
  // `spread` fore or aft, ending in a round cap: the cap's centre sits one
  // radius up that line, so the cap rests on the floor.
  const spread: number = 0.4;
  const foot: number = radius;
  const reach: number = (spread * (axis - foot)) / axis;
  builder.rod(
    "bar",
    radius,
    AutoMovieEngineVector3.create(-d.length / 2, axis, 0),
    AutoMovieEngineVector3.create(d.length / 2, axis, 0),
    { color: TRANSITION_RACK_STEEL },
  );
  for (const [end, x] of [
    ["left", -d.length / 2],
    ["right", d.length / 2],
  ] as const)
    for (const [leg, z] of [
      ["front", reach],
      ["back", -reach],
    ] as const)
      builder.rod(
        `${end}-${leg}`,
        radius,
        AutoMovieEngineVector3.create(x, foot, z),
        AutoMovieEngineVector3.create(x, axis, 0),
        {
          color: TRANSITION_RACK_STEEL,
          round: true,
        },
      );
  builder.affordance({
    id: "bar",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, 0),
    ),
    extent: null,
    width: d.length,
    depth: TRANSITION_RACK_BAR,
  });
  return { success: true, value: builder.build(d.mass) };
}
