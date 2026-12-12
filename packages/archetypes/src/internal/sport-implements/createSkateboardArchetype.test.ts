import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createSkateboardArchetype } from "./createSkateboardArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;
/** The read decks: width, length and wheelbase, inches. */
const MODELS = {
  "7.75x31.75": { width: 7.75, length: 31.75, wheelbase: 14 },
  "8.5x33.5": { width: 8.5, length: 33.5, wheelbase: 15 },
};
/** Powell's seven 1/16 in plies, a 55 mm truck to the axle and 52 mm wheels, metres. */
const THICKNESS: number = (7 / 16) * INCH;
const TRUCK: number = 0.055;
const WHEEL: number = 0.052;

const WHEELS: string[] = ["front", "back"].flatMap((end) => ["left", "right"].map((side) => `wheel-${end}-${side}`));

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("createSkateboardArchetype", (): void => {
  test("cuts each read deck at its width and length, seven plies thick", (): void => {
    for (const [model, m] of Object.entries(MODELS) as [keyof typeof MODELS, (typeof MODELS)[keyof typeof MODELS]][]) {
      const board = requireArchetypeFixture(createSkateboardArchetype({ model }, 1));
      near(archetypeExtent(board, "x", ["deck"]).size, m.width * INCH, `${model} width`);
      near(archetypeExtent(board, "z", ["deck"]).size, m.length * INCH, `${model} length`);
      near(archetypeExtent(board, "y", ["deck"]).size, THICKNESS, `${model} thickness`);
      assert.equal(board.name, `skateboard ${model}`);
    }
  });

  test("stands on all four 52 mm wheels, the axles the read wheelbase apart", (): void => {
    const board = requireArchetypeFixture(createSkateboardArchetype({ model: "8.5x33.5" }, 1));
    for (const wheel of WHEELS) {
      near(archetypeExtent(board, "y", [wheel]).low, 0, `${wheel} on the ground`);
      near(archetypeExtent(board, "y", [wheel]).size, WHEEL, `${wheel} diameter`);
    }
    const front = archetypeExtent(board, "z", ["wheel-front-left"]);
    const back = archetypeExtent(board, "z", ["wheel-back-left"]);
    near((back.low + back.high) / 2 - (front.low + front.high) / 2, 15 * INCH, "wheelbase");
  });

  test("sets the deck's underside the truck's 55 mm above the axles, the trucks filling that gap", (): void => {
    const board = requireArchetypeFixture(createSkateboardArchetype({}, 4));
    const under: number = archetypeExtent(board, "y", ["deck"]).low;
    near(under - WHEEL / 2, TRUCK, "truck height");
    for (const truck of ["truck-front", "truck-back"]) {
      near(archetypeExtent(board, "y", [truck]).high, under, `${truck} under the deck`);
      near(archetypeExtent(board, "y", [truck]).low, WHEEL / 2, `${truck} at the axle`);
    }
  });

  test("keeps the wheels inside the deck's width", (): void => {
    const board = requireArchetypeFixture(createSkateboardArchetype({ model: "7.75x31.75" }, 4));
    const deck = archetypeExtent(board, "x", ["deck"]);
    const wheels = archetypeExtent(board, "x", WHEELS);
    near(wheels.low, deck.low, "left");
    near(wheels.high, deck.high, "right");
  });

  test("stands the feet on the deck's top over each truck, nose toward -Z and tail toward +Z", (): void => {
    const board = requireArchetypeFixture(createSkateboardArchetype({ model: "7.75x31.75" }, 4));
    const top: number = archetypeExtent(board, "y", ["deck"]).high;
    const front = board.affordance("frontStance").frame.translation;
    const rear = board.affordance("rearStance").frame.translation;
    near(front.y, top, "front stance top");
    near(rear.z - front.z, 14 * INCH, "stances over the trucks");
    const deck = archetypeExtent(board, "z", ["deck"]);
    near(board.affordance("nose").frame.translation.z, deck.low, "nose");
    near(board.affordance("tail").frame.translation.z, deck.high, "tail");
    near(board.affordance("tailStrike").frame.translation.y, archetypeExtent(board, "y", ["deck"]).low, "tail strikes with its underside");
    assert(board.affordance("tailStance").frame.translation.z < deck.high);
  });

  test("draws the mass inside its band and refuses one outside it", (): void => {
    for (let seed: number = 0; seed < 40; ++seed) {
      const mass: number = requireArchetypeFixture(createSkateboardArchetype({}, seed)).body.mass;
      assert(mass >= 3 && mass <= 4);
    }
    assertArchetypeRefused(createSkateboardArchetype({ mass: 5 }, 1));
  });
});
