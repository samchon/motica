import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypePuttingGreen } from "../../sport/AutoMovieArchetypePuttingGreen";
import { PUTTING_GREEN_CUP_DEPTH } from "./PUTTING_GREEN_CUP_DEPTH";
import { PUTTING_GREEN_CUP_DIAMETER } from "./PUTTING_GREEN_CUP_DIAMETER";
import { PUTTING_GREEN_SECTORS } from "./PUTTING_GREEN_SECTORS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A square putting green with its cup at the centre, the putting surface at Y =
 * 0 and the turf below it.
 */
export function createPuttingGreenArchetype(
  params: AutoMovieArchetypePuttingGreen.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<AutoMovieArchetypePuttingGreen.Affordance, "side"> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<"side"> =
  new AutoMovieArchetypeDrawSession("puttingGreen", { side: "m" }, seed, {}, errors);
  const { side }: Record<"side", number> = draw.dimensions({
    side: AutoMovieArchetypeBand.metres(
      6,
      10,
      "Provisional practice putting green side, metres",
    ),
  });
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
  AutoMovieArchetypePuttingGreen.Affordance,
  "side"
> = new AutoMovieArchetypeBuilder({
  material: "fabric",
  id: params.id,
  name: "putting green",
  draw,
});
  const radius: number = PUTTING_GREEN_CUP_DIAMETER / 2;
  const base: number = 0.02;
  const thick: number = PUTTING_GREEN_CUP_DEPTH + base;
  const half: number = side / 2;
  function ring(angle: number, reach: number, y: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.create(
      reach * Math.cos(angle),
      y,
      reach * Math.sin(angle),
    );
  }

// Each sector joins the cup wall's chord to the square's edge, where the
// ray at angle a leaves the square at half / max(|cos a|, |sin a|).
  for (let index: number = 0; index < PUTTING_GREEN_SECTORS; ++index) {
    const points: IAutoMovieVector3[] = [];
    for (const angle of [
      (2 * Math.PI * index) / PUTTING_GREEN_SECTORS,
      (2 * Math.PI * (index + 1)) / PUTTING_GREEN_SECTORS,
    ]) {
      const edge: number =
      half / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
      for (const y of [0, -thick])
      points.push(ring(angle, radius, y), ring(angle, edge, y));
    }
    builder.convex(`turf-${index + 1}`, points, undefined, {
      color: "#3f8a3a",
    });
  }
  builder.box(
    "cupBottom",
    AutoMovieEngineVector3.create(2 * radius, base, 2 * radius),
    AutoMovieEngineVector3.create(0, -PUTTING_GREEN_CUP_DEPTH - base / 2, 0),
    { color: "#e9e9e4" },
  );
  builder.affordance({
    id: "green",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
    width: side,
    depth: side,
  });
  builder.affordance({
    id: "cup",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });

// A fixed green uses a nominal assembly mass; it never moves.
  return { success: true, value: builder.build(1000) };
}
