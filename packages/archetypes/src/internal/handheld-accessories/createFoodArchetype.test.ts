import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createFoodArchetype } from "./createFoodArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const { INCH, OUNCE, POUND } = AutoMovieArchetypeUnits;

/** USDA's apple portions. */
const APPLE: string = "USDA FoodData Central 171688 portions";

/** Two loaves: a 32 oz sandwich loaf and a 1 lb pan loaf. */
const BREAD: string = "Klosterman 32 oz loaf and the USA Pan 1 lb loaf";

/** USDA's drumstick. */
const DRUMSTICK: string = "USDA FoodData Central 172373, 130 g";

/** A drumstick's shape, a provisional estimate. */
const SHAPE: string = "the drumstick's provisional length and meat";

const SEEDS: readonly number[] = [0, 1, 2];

function near(actual: number, expected: number, label: string, tolerance: number = 1e-9): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} is not ${expected}`);
}

function row(name: string, minimum: number, maximum: number, source: string, measure: (seed: number) => number): archetypeBandSweep.IRow {
  return { name, minimum, maximum, source, measure };
}

describe("createFoodArchetype", (): void => {
  test("splits the loaf into two halves meeting at its middle, holds the -X one and tears the +X one away", (): void => {
    const bread = requireArchetypeFixture(createFoodArchetype({ kind: "bread", length: 0.3, width: 0.11, height: 0.08, mass: 0.6 }));
    const half = archetypeExtent(bread, "x", ["half"]);
    const torn = archetypeExtent(bread, "x", ["torn"]);
    assert.ok(Math.abs(half.low + 0.15) <= 1e-12 && Math.abs(half.high) <= 1e-12);
    assert.ok(Math.abs(torn.low) <= 1e-12 && Math.abs(torn.high - 0.15) <= 1e-12);
    assert.ok(Math.abs(archetypeExtent(bread, "y").high - 0.08) <= 1e-12);
    assert.ok(Math.abs(archetypeExtent(bread, "z").size - 0.11) <= 1e-12);
    assert.ok(Math.abs(bread.affordance("hold").frame.translation.x + 0.075) <= 1e-12);
    const tear = bread.affordance("tear");
    assert.ok(Math.abs(tear.frame.translation.x - 0.075) <= 1e-12);
    assert.deepEqual(tear.parts, ["torn"]);
    assert.equal(tear.travel, 0.1);
    assert.ok(Math.abs(bread.affordance("bite").frame.translation.x + 0.15) <= 1e-12);
    assert.equal(bread.body?.mass, 0.6);
  });

  test("lays the drumstick's meat on the floor and grips its 30 mm bare knuckle at the +X end", (): void => {
    const drumstick = requireArchetypeFixture(createFoodArchetype({ kind: "drumstick" }));
    const x = archetypeExtent(drumstick, "x");
    const knuckle = archetypeExtent(drumstick, "x", ["knuckle"]);
    assert.ok(Math.abs(archetypeExtent(drumstick, "y").low) <= 1e-12);
    assert.ok(Math.abs(knuckle.high - x.high) <= 1e-12 && Math.abs(knuckle.size - 0.03) <= 1e-12);
    assert.ok(Math.abs(x.low + x.high) <= 1e-12, "centred on the origin");
    const grip = drumstick.affordance("grip");
    assert.ok(Math.abs(grip.frame.translation.x - (knuckle.low + knuckle.high) / 2) <= 1e-12);
    assert.equal(grip.aperture, 0.015);
    assert.ok(Math.abs(drumstick.affordance("bite").frame.translation.x - x.low) <= 1e-12);
  });

  test("stands USDA's medium apple, 3 inches across, on its base with the 15 mm stalk up", (): void => {
    const apple = requireArchetypeFixture(createFoodArchetype({ kind: "apple", model: "medium" }));
    const d: number = 3 * 0.0254;
    const flesh = archetypeExtent(apple, "y", ["flesh"]);
    assert.ok(Math.abs(flesh.low) <= 1e-12 && Math.abs(flesh.high - d) <= 1e-12);
    assert.ok(Math.abs(archetypeExtent(apple, "y").high - (d + 0.015)) <= 1e-12);
    assert.equal(apple.body?.mass, 0.182);
    assert.ok(Math.abs((apple.affordance("grip").aperture ?? 0) - d) <= 1e-12);
    const bite = apple.affordance("bite");
    assert.ok(Math.abs(bite.frame.translation.z - d / 2) <= 1e-12 && Math.abs(bite.frame.translation.y - d / 2) <= 1e-12);
  });

  test("keeps apples, loaves and drumsticks inside their cited dimensions over 200 seeds", (): void => {
    const food = (kind: "apple" | "bread" | "drumstick", seed: number) => requireArchetypeFixture(createFoodArchetype({ kind }, seed));
    assert.deepEqual(
      archetypeBandSweep([
        row("apple diameter", 2.5 * INCH, 3.25 * INCH, APPLE, (s) => archetypeExtent(food("apple", s), "x").size),
        row("apple grip", 2.5 * INCH, 3.25 * INCH, APPLE, (s) => food("apple", s).affordance("grip").aperture!),
        row("apple mass", 0.101, 0.223, APPLE, (s) => food("apple", s).body.mass),
        row("loaf length", 8.5 * INCH, 14.75 * INCH, BREAD, (s) => archetypeExtent(food("bread", s), "x").size),
        row("loaf width", 4.25 * INCH, 4.5 * INCH, BREAD, (s) => archetypeExtent(food("bread", s), "z").size),
        row("loaf height", 2.75 * INCH, 4.25 * INCH, BREAD, (s) => archetypeExtent(food("bread", s), "y").size),
        row("loaf mass", POUND, 32 * OUNCE, BREAD, (s) => food("bread", s).body.mass),
        row("drumstick length", 0.12, 0.12, SHAPE, (s) => archetypeExtent(food("drumstick", s), "x").size),
        row("drumstick meat", 0.045, 0.045, SHAPE, (s) => archetypeExtent(food("drumstick", s), "z", ["meat"]).size),
        row("drumstick mass", 0.13, 0.13, DRUMSTICK, (s) => food("drumstick", s).body.mass),
      ]),
      [],
    );
    const bands = requireArchetypeFixture(createFoodArchetype({ kind: "drumstick" }, 0)).provenance.bands;
    assert.equal(bands.length?.provisional, true);
    assert.equal(bands.diameter?.provisional, true);
    assert.notEqual(bands.mass?.provisional, true);
  });

  test("bites a loaf and a drumstick at their -X end and an apple at its +Z side, +Y out of the food", (): void => {
    for (const seed of SEEDS) {
      for (const kind of ["bread", "drumstick"] as const) {
        const end = requireArchetypeFixture(createFoodArchetype({ kind }, seed));
        const bite = end.affordance("bite");
        near(bite.frame.translation.x, archetypeExtent(end, "x").low, `${kind}@${seed} bite`);
        near(AutoMovieArchetypeFrame.axis(bite.frame, "y").x, -1, `${kind}@${seed} bite out`, 1e-12);
      }
      const apple = requireArchetypeFixture(createFoodArchetype({ kind: "apple" }, seed));
      const side = apple.affordance("bite");
      near(side.frame.translation.z, archetypeExtent(apple, "z").high, `apple@${seed} bite`);
      near(AutoMovieArchetypeFrame.axis(side.frame, "y").z, 1, `apple@${seed} bite out`, 1e-12);
    }
  });

  test("grips every drumstick along X on its +X knuckle, as wide as the knuckle", (): void => {
    for (const seed of SEEDS) {
      const drumstick = requireArchetypeFixture(createFoodArchetype({ kind: "drumstick" }, seed));
      const grip = drumstick.affordance("grip");
      const knuckle = archetypeExtent(drumstick, "x", ["knuckle"]);
      near(knuckle.high, archetypeExtent(drumstick, "x").high, `${seed} knuckle at +X`);
      assert.ok(grip.frame.translation.x >= knuckle.low && grip.frame.translation.x <= knuckle.high, `${seed} grip on the knuckle`);
      near(AutoMovieArchetypeFrame.axis(grip.frame, "x").x, 1, `${seed} grip along X`, 1e-12);
      near(grip.aperture!, archetypeExtent(drumstick, "y", ["knuckle"]).size, `${seed} grip width`);
    }
  });

  test("tears only the +X half of every drawn loaf away by the tear's travel", (): void => {
    for (const seed of SEEDS) {
      const loaf = requireArchetypeFixture(createFoodArchetype({ kind: "bread" }, seed));
      const length: number = archetypeExtent(loaf, "x").size;
      const half = archetypeExtent(loaf, "x", ["half"]);
      const torn = archetypeExtent(loaf, "x", ["torn"]);
      const hold = loaf.affordance("hold");
      const tear = loaf.affordance("tear");
      near(half.size, length / 2, `${seed} -X half`);
      near(torn.size, length / 2, `${seed} +X half`);
      near(half.high, 0, `${seed} halves meet`);
      near(torn.low, 0, `${seed} halves meet`);
      assert.ok(hold.frame.translation.x >= half.low && hold.frame.translation.x <= half.high, `${seed} hold`);
      assert.ok(tear.frame.translation.x >= torn.low && tear.frame.translation.x <= torn.high, `${seed} tear`);
      const travel: number = tear.travel!;
      assert.ok(travel > 0);
      near(AutoMovieArchetypeFrame.axis(tear.frame, "x").x, 1, `${seed} tear along +X`, 1e-12);
      const opened = requireArchetypeFixture(loaf.articulate({ tear: travel }));
      near(archetypeExtent(opened, "x", ["torn"]).low, travel, `${seed} torn away`);
      near(archetypeExtent(opened, "x", ["half"]).low, half.low, `${seed} kept low`);
      near(archetypeExtent(opened, "x", ["half"]).high, half.high, `${seed} kept high`);
      near(opened.affordance("bite").frame.translation.x, loaf.affordance("bite").frame.translation.x, `${seed} bite kept`);
    }
  });
});
