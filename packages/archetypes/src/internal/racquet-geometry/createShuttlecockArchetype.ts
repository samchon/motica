import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeShuttlecock } from "../../sport/AutoMovieArchetypeShuttlecock";
import { SHUTTLECOCK_BANDS } from "./SHUTTLECOCK_BANDS";
import { SHUTTLECOCK_FEATHERS } from "./SHUTTLECOCK_FEATHERS";
import { SHUTTLECOCK_UNITS } from "./SHUTTLECOCK_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a feathered badminton shuttlecock. */
export function createShuttlecockArchetype(
  params: AutoMovieArchetypeShuttlecock.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeShuttlecock.Affordance,
  AutoMovieArchetypeShuttlecock.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeShuttlecock.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "shuttlecock",
      SHUTTLECOCK_UNITS,
      seed,
      params,
      errors,
    );
  const dimensions: Record<AutoMovieArchetypeShuttlecock.Dimension, number> =
    draw.dimensions(SHUTTLECOCK_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeShuttlecock.Affordance,
    AutoMovieArchetypeShuttlecock.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: "badminton shuttlecock",
    draw,
  });
  const r: number = dimensions.corkDiameter / 2;
  const centre: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, r, 0);
  const mount: number = r * 0.68;
  const tip: number = dimensions.skirtDiameter / 2;
  const height: number =
    2 * r + Math.sqrt(dimensions.featherLength ** 2 - (tip - mount) ** 2);
  // The quill seats below the base's top; its root continues the feather's
  // line, so the feather keeps BWF's length from the base's top to its tip.
  const seat: number = r * 1.55;
  const root: number =
    mount - ((tip - mount) * (2 * r - seat)) / (height - 2 * r);
  builder.ball("cork", r, centre, { color: "#ead9b8" });

  // Taper each vane in its own radial sector. The feather thickness and
  // root width are provisional mesh dimensions.
  for (let i: number = 0; i < SHUTTLECOCK_FEATHERS; ++i) {
    const angle: number =
      (2 * Math.PI * i) / SHUTTLECOCK_FEATHERS;
    const radial: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      Math.cos(angle),
      0,
      Math.sin(angle),
    );
    const tangent: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      -radial.z,
      0,
      radial.x,
    );
    const corners: IAutoMovieVector3[] = [];
    for (const [radius, y, width] of [
      [root, seat, 0.0012],
      [
        tip,
        height,
        tip *
          Math.sin(Math.PI / SHUTTLECOCK_FEATHERS) *
          0.96,
      ],
    ] as const)
      for (const edge of [-1, 1] as const)
        for (const layer of [-1, 1] as const)
          corners.push(
            AutoMovieEngineVector3.add(
              AutoMovieEngineVector3.add(
                AutoMovieEngineVector3.scale(
                  radial,
                  radius + layer * 0.00035,
                ),
                AutoMovieEngineVector3.scale(tangent, edge * width),
              ),
              AutoMovieEngineVector3.create(0, y, 0),
            ),
          );
    builder.convex(
      `feather-${i + 1}`,
      corners,
      AutoMovieEngineVector3.create(0, 0, 0),
      {
        color: "#f4f1e9",
        density: 0.075,
      },
    );
  }
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      centre,
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: dimensions.corkDiameter,
  });
  builder.affordance({
    id: "strike",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(dimensions.mass) };
}
