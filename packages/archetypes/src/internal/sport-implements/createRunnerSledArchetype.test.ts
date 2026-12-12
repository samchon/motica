import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createRunnerSledArchetype } from "./createRunnerSledArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const POUND: number = 0.45359237;
/** Flexible Flyer's listed sleds: length, width 20.5 in, height 6.5 in and shipping weight. */
const MODELS = {
  flexibleFlyer48: { length: 48, mass: 12 },
  flexibleFlyer54: { length: 54, mass: 13 },
  flexibleFlyer60: { length: 60, mass: 14 },
};
const WIDTH: number = 20.5 * INCH;
const HEIGHT: number = 6.5 * INCH;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createRunnerSledArchetype", (): void => {
  test("builds each listed sled at its length, width, deck height and weight", (): void => {
    for (const [model, m] of Object.entries(MODELS) as [keyof typeof MODELS, (typeof MODELS)[keyof typeof MODELS]][]) {
      const sled = requireArchetypeFixture(createRunnerSledArchetype({ model }, 1));
      near(archetypeExtent(sled, "z", ["deck", "steeringBar"]).size, m.length * INCH, `${model} length`);
      near(archetypeExtent(sled, "x", ["deck"]).size, WIDTH, `${model} width`);
      near(archetypeExtent(sled, "y", ["deck"]).high, HEIGHT, `${model} height`);
      near(sled.body.mass, m.mass * POUND, `${model} mass`);
      assert.equal(sled.name, `runner sled ${model}`);
    }
  });

  test("rests both runners on the snow inside the deck's width", (): void => {
    const sled = requireArchetypeFixture(createRunnerSledArchetype({ model: "flexibleFlyer54" }, 1));
    const deck = archetypeExtent(sled, "x", ["deck"]);
    for (const runner of ["leftRunner", "rightRunner"]) {
      near(archetypeExtent(sled, "y", [runner]).low, 0, `${runner} on the snow`);
      const x = archetypeExtent(sled, "x", [runner]);
      assert(x.low > deck.low && x.high < deck.high, runner);
    }
    near(archetypeExtent(sled, "y").low, 0, "nothing below the runners");
  });

  test("carries the deck on knees that stand on the runners", (): void => {
    const sled = requireArchetypeFixture(createRunnerSledArchetype({}, 3));
    const runner: number = archetypeExtent(sled, "y", ["leftRunner"]).high;
    const under: number = archetypeExtent(sled, "y", ["deck"]).low;
    for (const knee of ["leftKnee15", "leftKnee50", "leftKnee85", "rightKnee15", "rightKnee50", "rightKnee85"]) {
      near(archetypeExtent(sled, "y", [knee]).low, runner, `${knee} on the runner`);
      near(archetypeExtent(sled, "y", [knee]).high, under, `${knee} under the deck`);
    }
  });

  test("curls each runner up from its front end to the steering bar", (): void => {
    const sled = requireArchetypeFixture(createRunnerSledArchetype({}, 3));
    const bar = archetypeExtent(sled, "z", ["steeringBar"]);
    for (const side of ["left", "right"]) {
      const curl = archetypeExtent(sled, "z", [`${side}Curl`]);
      const runner = archetypeExtent(sled, "z", [`${side}Runner`]);
      assert(curl.low <= runner.high && curl.high >= bar.low, side);
    }
  });

  test("seats the rider on the deck's top and gives the hands both rails near the rear", (): void => {
    const sled = requireArchetypeFixture(createRunnerSledArchetype({}, 3));
    near(sled.affordance("deck").frame.translation.y, HEIGHT, "deck top");
    const left = sled.affordance("leftRail").frame.translation;
    const right = sled.affordance("rightRail").frame.translation;
    near(left.x - right.x, WIDTH, "rails at the deck's edges");
    assert(left.z < 0, "toward the rear");
  });
});
