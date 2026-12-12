import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetypeWindow } from "../../architecture/AutoMovieArchetypeWindow";
import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { WINDOW_BANDS } from "./WINDOW_BANDS";
import { WINDOW_SASH as SASH } from "./WINDOW_SASH";
import { WINDOW_UNITS } from "./WINDOW_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Build a casement, hung or sliding window above its floor-level base. */
export function createWindowArchetype(
  params: AutoMovieArchetypeWindow.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWindow.Affordance,
  AutoMovieArchetypeWindow.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  if (params.fractureEnergy !== undefined && !(Number.isFinite(params.fractureEnergy) && params.fractureEnergy > 0))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "window",
      axis: "fractureEnergy",
      value: params.fractureEnergy,
      feasible: null,
      reason: "a pane's authored fracture calibration must be positive",
      fix: "supply a measured or explicitly authored positive energy in joules, or leave it unknown",
    }));
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeWindow.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeWindow.Dimension>(
      "window",
      WINDOW_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeWindow.Kind = params.kind;
  if (!Object.hasOwn(WINDOW_BANDS, kind)) {
    const variant = refuseArchetypeVariant(draw.archetype, "kind", kind, WINDOW_BANDS);
    return { ...variant, errors: [...variant.errors, ...refusedArchetypeConstruction(errors).errors] };
  }
  const d: Partial<Record<AutoMovieArchetypeWindow.Dimension, number>> =
    draw.dimensions(WINDOW_BANDS[kind], WINDOW_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const width: number = d.width!;
  const height: number = d.height!;
  const sill: number = d.sillHeight!;
  const wall: number = 0.12;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeWindow.Affordance,
    AutoMovieArchetypeWindow.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: `${kind} window`,
    material: "composite",
    acoustic: "glass",
    draw,
  });
  builder.box(
    "wall",
    AutoMovieEngineVector3.create(width + 0.2, sill, wall),
    AutoMovieEngineVector3.create(0, sill / 2, 0),
    { color: "#d8d2c4" },
  );
  for (const side of [1, -1] as const)
    builder.box(
      side === 1 ? "jamb-left" : "jamb-right",
      AutoMovieEngineVector3.create(0.1, height + 0.1, wall),
      AutoMovieEngineVector3.create(
        side * (width / 2 + 0.05),
        sill + (height + 0.1) / 2,
        0,
      ),
      { color: "#d8d2c4" },
    );
  builder.box(
    "head",
    AutoMovieEngineVector3.create(width, 0.1, wall),
    AutoMovieEngineVector3.create(0, sill + height + 0.05, 0),
    { color: "#d8d2c4" },
  );
  for (const side of [-1, 1] as const) {
    builder.box(
      side < 0 ? "sash-left" : "sash-right",
      AutoMovieEngineVector3.create(SASH.rail, height, SASH.depth),
      AutoMovieEngineVector3.create(
        (side * (width - SASH.rail)) / 2,
        sill + height / 2,
        0,
      ),
      { color: "#d8d2c4" },
    );
    builder.box(
      side < 0 ? "sash-bottom" : "sash-top",
      AutoMovieEngineVector3.create(
        width - 2 * SASH.rail,
        SASH.rail,
        SASH.depth,
      ),
      AutoMovieEngineVector3.create(
        0,
        sill + height / 2 + (side * (height - SASH.rail)) / 2,
        0,
      ),
      { color: "#d8d2c4" },
    );
  }
  builder.box(
    "pane",
    AutoMovieEngineVector3.create(
      width - 2 * SASH.rail,
      height - 2 * SASH.rail,
      SASH.pane,
    ),
    AutoMovieEngineVector3.create(0, sill + height / 2, 0),
    { color: "#a9c8d8" },
  );

  // Where a hand finds the handle: on a hung sash's bottom rail, or at the drawn height on the stile that leaves the frame, a casement's `-X` and a sliding sash's `+X`. The insets from the sash's edges are picture only.
  const grasp: IAutoMovieVector3 =
    kind === "hung"
      ? AutoMovieEngineVector3.create(0, sill + 0.04, 0.035)
      : AutoMovieEngineVector3.create(
          (kind === "casement" ? -1 : 1) * (width / 2 - 0.07),
          d.handleHeight!,
          0.035,
        );
  builder.rod(
    "handle",
    0.008,
    AutoMovieEngineVector3.create(grasp.x - 0.05, grasp.y, grasp.z),
    AutoMovieEngineVector3.create(grasp.x + 0.05, grasp.y, grasp.z),
    { color: "#55595f" },
  );

  builder.affordance({
    id: "sash",
    extent: null,
    parts: [
      "sash-left",
      "sash-right",
      "sash-bottom",
      "sash-top",
      "pane",
      "handle",
    ],
    ...(kind === "casement"
      ? {
          kind: "hinge",
          frame: AutoMovieArchetypeFrame.facing(
            AutoMovieEngineVector3.create(width / 2, sill + height / 2, 0),
            AutoMovieEngineVector3.create(0, -1, 0),
            AutoMovieEngineVector3.create(-1, 0, 0),
          ),
          travel: d.swing!,
        }
      : {
          kind: "slider",
          frame: AutoMovieArchetypeFrame.facing(
            grasp,
            AutoMovieEngineVector3.create(0, 0, 1),
            kind === "hung"
              ? AutoMovieEngineVector3.create(0, 1, 0)
              : AutoMovieEngineVector3.create(-1, 0, 0),
          ),
          travel: d.travel!,
        }),
  });
  builder.affordance({
    id: "handle",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      grasp,
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "precision",
    aperture: 0.016,
    length: 0.1,
    rides: "sash",
  });
  builder.affordance({
    id: "sill",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, sill, wall / 2),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    length: width,
  });
  builder.affordance({
    id: "aperture",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, sill, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
    ),
    extent: null,
    width,
    height,
  });

  builder.fracture([{ id: "shards", parts: ["pane"] }]);
  return {
    success: true,
    value: builder.build(d.mass!, {
      ...(params.fractureEnergy === undefined
        ? {}
        : {
            outcome: { fracture: params.fractureEnergy },
          }),
    }),
  };
}
