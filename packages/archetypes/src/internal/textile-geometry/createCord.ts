import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCord } from "../../props/AutoMovieArchetypeCord";
import { UP } from "../world-axes/UP";
import { CORD_BANDS } from "./CORD_BANDS";
import { CORD_UNITS } from "./CORD_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * Build a rope or a lace straight on the floor with a grip at each end, and
 * publish its rest centreline.
 *
 * @param params The model and any fixed dimension.
 * @param seed The seed that draws every dimension left free inside its band;
 *   absent, each takes the middle of its band.
 * @returns The line.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band.
 */
export function createCord(
  params: AutoMovieArchetypeCord.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCord.Affordance,
  AutoMovieArchetypeCord.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCord.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCord.Dimension>(
      "cord",
      CORD_UNITS,
      seed,
      params,
      errors,
    );
  if (!Object.hasOwn(CORD_BANDS, params.model))
    return refuseArchetypeVariant(draw.archetype, "model", params.model, CORD_BANDS);
  const d: Record<AutoMovieArchetypeCord.Dimension, number> = draw.dimensions(
    CORD_BANDS[params.model],
    CORD_BANDS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const radius: number = d.diameter / 2;
  const first: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    d.length / 2,
    radius,
    0,
  );
  const second: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    -d.length / 2,
    radius,
    0,
  );
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCord.Affordance,
    AutoMovieArchetypeCord.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "fabric",
    id: params.id ?? params.model,
    name: params.model,
    draw,
  });
  builder.rod("line", radius, second, first, {
    color: params.model === "rope" ? ROPE : LACE,
  });
  // Each end held on the line's last stretch, round its diameter, from above.
  for (const [id, end, out] of [
    ["firstEnd", first, 1],
    ["secondEnd", second, -1],
  ] as const)
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        end,
        UP,
        AutoMovieEngineVector3.create(out, 0, 0),
      ),
      extent: null,
      grip: params.model === "rope" ? "power" : "precision",
      aperture: d.diameter,
    });
  builder.publish({
    kind: "cord",
    model: params.model,
    ends: { from: first, to: second },
    diameter: d.diameter,
    linearMass: d.linearMass,
  });
  return { success: true, value: builder.build(d.linearMass * d.length) };
}

/** Colours: a manila rope and a white lace. */
const ROPE: string = "#c9a96e";

/** See `ROPE`. */
const LACE: string = "#f1f1ee";
