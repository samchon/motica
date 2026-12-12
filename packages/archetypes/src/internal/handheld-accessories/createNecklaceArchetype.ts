import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeNecklace } from "../../props/AutoMovieArchetypeNecklace";
import { NECKLACE_BANDS } from "./NECKLACE_BANDS";
import { NECKLACE_CLASP } from "./NECKLACE_CLASP";
import { NECKLACE_PIECES } from "./NECKLACE_PIECES";
import { NECKLACE_SIDE } from "./NECKLACE_SIDE";
import { NECKLACE_UNITS } from "./NECKLACE_UNITS";
import { depthNecklaceArchetype } from "./depthNecklaceArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * Build a rigid elliptical necklace lying in model XZ with its back at the
 * origin and its pendant toward `+Z`.
 */
export function createNecklaceArchetype(
  params: AutoMovieArchetypeNecklace.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeNecklace.Affordance,
  AutoMovieArchetypeNecklace.Dimension
> {
  const kind: AutoMovieArchetypeNecklace.Kind = params.kind ?? "chain";
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeNecklace.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeNecklace.Dimension>(
      kind === "chain" ? "necklace" : "neckMedal",
      NECKLACE_UNITS,
      seed,
      params,
      errors,
    );
  if (!Object.hasOwn(NECKLACE_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, NECKLACE_BANDS);
  const d: Record<AutoMovieArchetypeNecklace.Dimension, number> =
    draw.dimensions(NECKLACE_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeNecklace.Affordance,
    AutoMovieArchetypeNecklace.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: kind === "chain" ? "steel" : "composite",
    acoustic: "metal",
    id: params.id,
    name: kind === "chain" ? "necklace" : "neck medal",
    draw,
  });
  const b: number = d.breadth / 2;
  const scaledPerimeter: number = d.length / (Math.PI * b);
  // Short, wide chains use the shallow root of the same ellipse perimeter.
  const a: number =
    scaledPerimeter >= 2
      ? depthNecklaceArchetype(d.length, b)
      : (b *
          (3 * scaledPerimeter -
            4 +
            Math.sqrt(
              3 * scaledPerimeter ** 2 + 12 * scaledPerimeter - 20,
            ))) /
        6;
  function point(theta: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.create(
      b * Math.sin(theta),
      0,
      a * (1 - Math.cos(theta)),
    );
  }
  const thread: number = kind === "chain" ? 0.0015 : 0.004;
  const color: string = kind === "chain" ? "#d4af37" : "#1f4fa3";
  for (let k: number = 0; k < NECKLACE_PIECES; ++k)
    builder.rod(
      `loop${k}`,
      thread,
      point((2 * Math.PI * k) / NECKLACE_PIECES),
      point((2 * Math.PI * (k + 1)) / NECKLACE_PIECES),
      { color },
    );

  // The pendant or the disc at the front, lying in the loop's plane.
  const front: IAutoMovieVector3 = point(Math.PI);
  const disc: number = kind === "chain" ? 0.012 : d.disc;
  builder.rod(
    "pendant",
    disc / 2,
    AutoMovieEngineVector3.create(front.x, -0.002, front.z + disc / 2),
    AutoMovieEngineVector3.create(front.x, 0.002, front.z + disc / 2),
    { color: "#c9a227" },
  );
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "front",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(front.x, 0, front.z + disc / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "opening",
    kind: "aperture",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, thread),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: 2 * (b - thread),
    height: 2 * (a - thread),
  });
  const at: number =
    kind === "chain" ? NECKLACE_CLASP : NECKLACE_SIDE;
  for (const [id, theta] of [
    ["holdLeft", at],
    ["holdRight", -at],
  ] as const) {
    const p: IAutoMovieVector3 = point(theta);
    // Out of the loop at that point, across its tangent.
    const tangent: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.create(
        b * Math.cos(theta),
        0,
        a * Math.sin(theta),
      ),
    );
    builder.affordance({
      id,
      kind: "handle",
      frame: AutoMovieArchetypeFrame.facing(
        p,
        AutoMovieEngineVector3.create(tangent.z, 0, -tangent.x),
        tangent,
      ),
      extent: null,
      grip: "lateral",
      aperture: 2 * thread,
    });
  }
  return { success: true, value: builder.build(d.mass) };
}
