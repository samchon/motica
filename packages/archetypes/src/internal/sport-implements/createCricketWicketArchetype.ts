import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeCricketWicket } from "../../sport/AutoMovieArchetypeCricketWicket";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * An adult cricket wicket at the origin, with three separately named stumps and
 * two separately named bails across X.
 */
export function createCricketWicketArchetype(
  params: AutoMovieArchetypeCricketWicket.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCricketWicket.Affordance,
  "diameter"
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<"diameter"> =
    new AutoMovieArchetypeDrawSession(
      "cricketWicket",
      { diameter: "m" },
      seed,
      {},
      errors,
    );
  const { diameter }: Record<"diameter", number> = draw.dimensions({
    diameter: AutoMovieArchetypeBand.metres(
      0.035,
      0.0381,
      "MCC Laws of Cricket 2026, Law 8.2",
    ),
  });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCricketWicket.Affordance,
    "diameter"
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "cricket wicket",
    draw,
  });
  const height: number = 0.7112;
  const offset: number = (0.2286 - diameter) / 2;
  for (const [id, x] of [
    ["leftStump", -offset],
    ["middleStump", 0],
    ["rightStump", offset],
  ] as const) {
    builder.rod(
      id,
      diameter / 2,
      AutoMovieEngineVector3.create(x, 0, 0),
      AutoMovieEngineVector3.create(x, height, 0),
      {
        color: "#ead5ad",
      },
    );
    builder.affordance({
      id,
      kind: "socket",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(x, height / 2, 0),
      ),
      extent: null,
    });
  }
  for (const [id, sign] of [
    ["leftBail", -1],
    ["rightBail", 1],
  ] as const) {
    const x: number = (sign * offset) / 2;
    const y: number = height + 0.003;
    const barrel: number = 0.054 / 2;
    builder.rod(
      id,
      0.009,
      AutoMovieEngineVector3.create(x - barrel, y, 0),
      AutoMovieEngineVector3.create(x + barrel, y, 0),
      {
        color: "#ead5ad",
      },
    );
    builder.rod(
      `${id}Spigot`,
      0.004,
      AutoMovieEngineVector3.create(x - sign * (barrel + 0.0206), y, 0),
      AutoMovieEngineVector3.create(x + sign * (barrel + 0.035), y, 0),
      { color: "#ead5ad" },
    );
    builder.affordance({
      id,
      kind: "socket",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(x, y, 0),
      ),
      extent: null,
    });
  }
  // Assembly mass is provisional for staging because Law 8 gives no weight.
  return { success: true, value: builder.build(1.5) };
}
