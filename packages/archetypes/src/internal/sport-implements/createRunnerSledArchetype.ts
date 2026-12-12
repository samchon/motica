import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRunnerSled } from "../../sport/AutoMovieArchetypeRunnerSled";
import { RUNNER_SLED_BAR } from "./RUNNER_SLED_BAR";
import { RUNNER_SLED_DECK } from "./RUNNER_SLED_DECK";
import { RUNNER_SLED_INSET } from "./RUNNER_SLED_INSET";
import { RUNNER_SLED_KNEE } from "./RUNNER_SLED_KNEE";
import { RUNNER_SLED_MODELS } from "./RUNNER_SLED_MODELS";
import { RUNNER_SLED_NOSE } from "./RUNNER_SLED_NOSE";
import { RUNNER_SLED_RUNNER } from "./RUNNER_SLED_RUNNER";
import { RUNNER_SLED_RUNNER_HEIGHT } from "./RUNNER_SLED_RUNNER_HEIGHT";
import { RUNNER_SLED_SEAT } from "./RUNNER_SLED_SEAT";
import { RUNNER_SLED_UNITS } from "./RUNNER_SLED_UNITS";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A steel-runner sled: a birch deck on two runners, with a steering bar ahead
 * of the deck where the runners curl up.
 */
export function createRunnerSledArchetype(
  params: AutoMovieArchetypeRunnerSled.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<AutoMovieArchetypeRunnerSled.Affordance, AutoMovieArchetypeRunnerSled.Dimension> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRunnerSled.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeRunnerSled.Dimension>(
      "runnerSled",
      RUNNER_SLED_UNITS,
      seed,
      {},
      errors,
    );
  const model: AutoMovieArchetypeDrawSession.IModelEntry<
    AutoMovieArchetypeRunnerSled.Model,
    Readonly<Record<AutoMovieArchetypeRunnerSled.Dimension, number>>
  > = draw.model("model", params.model, RUNNER_SLED_MODELS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const length: number = model.figures.length;
  const width: number = model.figures.width;
  const height: number = model.figures.height;
  const builder: AutoMovieArchetypeBuilder<AutoMovieArchetypeRunnerSled.Affordance, AutoMovieArchetypeRunnerSled.Dimension> =
    new AutoMovieArchetypeBuilder({
      material: "wood",
      id: params.id,
      name: `runner sled ${model.name}`,
      draw,
    });
  const rear: number = -length / 2;
  const front: number = length / 2 - RUNNER_SLED_NOSE;
  const gauge: number = width / 2 - RUNNER_SLED_INSET;
  const underside: number = height - RUNNER_SLED_DECK;
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    const x: number = sign * gauge;
    builder.box(
      `${side}Runner`,
      AutoMovieEngineVector3.create(
        RUNNER_SLED_RUNNER,
        RUNNER_SLED_RUNNER_HEIGHT,
        front - rear,
      ),
      AutoMovieEngineVector3.create(
        x,
        RUNNER_SLED_RUNNER_HEIGHT / 2,
        (front + rear) / 2,
      ),
      { color: "#b3261e", surface: "steel" },
    );
    builder.rod(
      `${side}Curl`,
      RUNNER_SLED_RUNNER / 2,
      AutoMovieEngineVector3.create(x, RUNNER_SLED_RUNNER_HEIGHT / 2, front),
      AutoMovieEngineVector3.create(x, underside, length / 2),
      { color: "#b3261e" },
    );
    for (const share of [0.15, 0.5, 0.85])
      builder.box(
        `${side}Knee${Math.round(share * 100)}`,
        AutoMovieEngineVector3.create(
          RUNNER_SLED_RUNNER,
          underside - RUNNER_SLED_RUNNER_HEIGHT,
          RUNNER_SLED_KNEE,
        ),
        AutoMovieEngineVector3.create(
          x,
          (RUNNER_SLED_RUNNER_HEIGHT + underside) / 2,
          rear + share * (front - rear),
        ),
        { color: "#b3261e" },
      );
  }
  builder.box(
    "deck",
    AutoMovieEngineVector3.create(width, RUNNER_SLED_DECK, front - rear),
    AutoMovieEngineVector3.create(
      0,
      underside + RUNNER_SLED_DECK / 2,
      (front + rear) / 2,
    ),
    { color: "#d8b98a", surface: "wood" },
  );
  builder.box(
    "steeringBar",
    AutoMovieEngineVector3.create(width, RUNNER_SLED_DECK, RUNNER_SLED_BAR),
    AutoMovieEngineVector3.create(
      0,
      underside + RUNNER_SLED_DECK / 2,
      length / 2 - RUNNER_SLED_BAR / 2,
    ),
    { color: "#d8b98a", surface: "wood" },
  );
  builder.affordance({
    id: "deck",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, (front + rear) / 2),
    ),
    extent: null,
    width,
    depth: front - rear,
  });
  for (const [id, sign] of [
    ["leftRail", 1],
    ["rightRail", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "socket",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(
          (sign * width) / 2,
          height,
          rear + RUNNER_SLED_SEAT,
        ),
      ),
      extent: null,
    });
  return { success: true, value: builder.build(model.figures.mass) };
}
