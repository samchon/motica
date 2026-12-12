import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeBench } from "../../gym/AutoMovieArchetypeBench";
import { BENCH_BANDS } from "./BENCH_BANDS";
import { BENCH_INSET } from "./BENCH_INSET";
import { BENCH_LEG } from "./BENCH_LEG";
import { BENCH_PAD } from "./BENCH_PAD";
import { BENCH_SEAT } from "./BENCH_SEAT";
import { BENCH_UNITS } from "./BENCH_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A flat weight bench: a padded top on four legs, lain on for a press or sat
 * on.
 */
export function createBenchArchetype(
  params: AutoMovieArchetypeBench.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBench.Affordance,
  AutoMovieArchetypeBench.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBench.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBench.Dimension>(
      "bench",
      BENCH_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeBench.Kind = params.kind ?? "flat";
  if (!Object.hasOwn(BENCH_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, BENCH_BANDS);
  const d: Partial<Record<AutoMovieArchetypeBench.Dimension, number>> =
    draw.dimensions(BENCH_BANDS[kind], BENCH_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const length: number = d.length!;
  const width: number = d.width!;
  const height: number = d.height!;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBench.Affordance,
    AutoMovieArchetypeBench.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: "weight bench",
    draw,
  });
  builder.box(
    "pad",
    AutoMovieEngineVector3.create(width, BENCH_PAD, length),
    AutoMovieEngineVector3.create(0, height - BENCH_PAD / 2, 0),
    { color: "#2c2f33" },
  );
  for (const x of [1, -1] as const)
    for (const z of [1, -1] as const)
      builder.rod(
        `leg-${x === 1 ? "left" : "right"}-${z === 1 ? "front" : "back"}`,
        BENCH_LEG,
        AutoMovieEngineVector3.create(
          x * (width / 2 - BENCH_LEG),
          0,
          z * (length / 2 - BENCH_INSET),
        ),
        AutoMovieEngineVector3.create(
          x * (width / 2 - BENCH_LEG),
          height - BENCH_PAD,
          z * (length / 2 - BENCH_INSET),
        ),
        { color: "#b8bcc2" },
      );
  builder.affordance({
    id: "surface",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  builder.affordance({
    id: "seat",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, length / 2 - BENCH_SEAT / 2),
    ),
    extent: null,
    depth: BENCH_SEAT,
    width,
  });
  builder.affordance({
    id: "edge",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(width / 2, height, 0),
    ),
    extent: null,
    depth: length,
  });
  return { success: true, value: builder.build(d.mass!) };
}
