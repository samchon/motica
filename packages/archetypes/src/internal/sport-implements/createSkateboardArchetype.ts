import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSkateboard } from "../../sport/AutoMovieArchetypeSkateboard";
import type { ISkateboardModel } from "./ISkateboardModel";
import { SKATEBOARD_BANDS } from "./SKATEBOARD_BANDS";
import { SKATEBOARD_ESTIMATES } from "./SKATEBOARD_ESTIMATES";
import { SKATEBOARD_MODELS } from "./SKATEBOARD_MODELS";
import { SKATEBOARD_UNITS } from "./SKATEBOARD_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A skateboard standing on its wheels, its nose toward `-Z`. */
export function createSkateboardArchetype(
  params: AutoMovieArchetypeSkateboard.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSkateboard.Affordance,
  AutoMovieArchetypeSkateboard.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSkateboard.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSkateboard.Dimension>(
      "skateboard",
      SKATEBOARD_UNITS,
      seed,
      params,
      errors,
    );
  const model: ISkateboardModel = draw.model(
    "model",
    params.model,
    SKATEBOARD_MODELS,
  );
  const d: Record<AutoMovieArchetypeSkateboard.Dimension, number> = {
    ...draw.dimensions(SKATEBOARD_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSkateboard.Affordance,
    AutoMovieArchetypeSkateboard.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: `skateboard ${model.name}`,
    draw,
  });
  const width: number = d.width;
  const length: number = d.length;
  const base: number = d.wheelbase / 2;
  const radius: number = d.wheel / 2;
  const under: number = radius + d.truck;
  const top: number = under + d.thickness;
  builder.box(
    "deck",
    AutoMovieEngineVector3.create(width, d.thickness, length),
    AutoMovieEngineVector3.create(0, under + d.thickness / 2, 0),
    {
      color: "#c8a77a",
    },
  );
  for (const [end, sign] of [
    ["front", -1],
    ["back", 1],
  ] as const) {
    const z: number = sign * base;
    builder.box(
      `truck-${end}`,
      AutoMovieEngineVector3.create(
        width - 2 * SKATEBOARD_ESTIMATES.wheel,
        d.truck,
        SKATEBOARD_ESTIMATES.baseplate,
      ),
      AutoMovieEngineVector3.create(0, radius + d.truck / 2, z),
      { color: "#9aa1a8" },
    );
    for (const [side, x] of [
      ["left", 1],
      ["right", -1],
    ] as const) {
      builder.rod(
        `wheel-${end}-${side}`,
        radius,
        AutoMovieEngineVector3.create(
          x * (width / 2 - SKATEBOARD_ESTIMATES.wheel),
          radius,
          z,
        ),
        AutoMovieEngineVector3.create(x * (width / 2), radius, z),
        { color: "#f2efe6" },
      );
      builder.affordance({
        id: `wheel-${end}-${side}`,
        kind: "ledge",
        frame: AutoMovieArchetypeFrame.upright(
          AutoMovieEngineVector3.create(
            x * (width / 2 - SKATEBOARD_ESTIMATES.wheel / 2),
            0,
            z,
          ),
        ),
        extent: null,
        length: SKATEBOARD_ESTIMATES.wheel,
      });
    }
    builder.affordance({
      id: end === "front" ? "frontStance" : "rearStance",
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(0, top, z),
      ),
      extent: null,
      width,
      depth: SKATEBOARD_ESTIMATES.baseplate,
    });
  }
  builder.affordance({
    id: "deck",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, top, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  for (const [id, sign] of [
    ["nose", -1],
    ["tail", 1],
  ] as const)
    builder.affordance({
      id,
      kind: "ledge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, top, (sign * length) / 2),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(sign, 0, 0),
      ),
      extent: null,
      length: width,
    });
  builder.affordance({
    id: "tailStrike",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, under, length / 2),
    ),
    extent: null,
    length: width,
  });
  // Leave a half-wheel diameter between the ball of the foot and the rear edge.
  builder.affordance({
    id: "tailStance",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, top, length / 2 - radius),
    ),
    extent: null,
    width,
    depth: 2 * radius,
  });
  return { success: true, value: builder.build(d.mass) };
}
