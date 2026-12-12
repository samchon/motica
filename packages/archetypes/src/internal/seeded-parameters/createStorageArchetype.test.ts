import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { AutoMovieArchetypeStorage } from "../../furniture/AutoMovieArchetypeStorage";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { requireArchetypeFixture } from "./requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** A millimetre, the tolerance of #3368 for a placed contact. */
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= MM, `${label}: ${actual}, ${expected} expected`);
}

describe("createStorageArchetype", (): void => {
  test("draws a HON 510's four equal drawers out by its 23 1/2 in filing length, with no pull", (): void => {
    const drawers: number = 4;
    const travel: number = 23.5 * INCH;
    const cabinet = requireArchetypeFixture(AutoMovieArchetypeStorage.create({ kind: "filingCabinet" }, 4));
    const height: number = archetypeExtent(cabinet, "y").size;
    near(height, 52 * INCH, "height");
    for (let k: number = 1; k <= drawers; k++) {
      const drawer = cabinet.affordance(`drawer${k}`);
      near(drawer.frame.translation.y, (height * (k - 0.5)) / drawers, `drawer ${k} height`);
      near(drawer.travel!, travel, `drawer ${k} travel`);
      const drawn = requireArchetypeFixture(cabinet.articulate({ [`drawer${k}`]: travel }));
      for (const part of [`front-${k}`, `box-${k}`])
        near(archetypeExtent(drawn, "z", [part]).high - archetypeExtent(cabinet, "z", [part]).high, travel, `${part} drawn`);
    }
    const ids: string[] = cabinet.affordances.map(({ id }) => id);
    assert.ok(!ids.includes(`drawer${drawers + 1}`));
    assert.ok(!ids.some((id) => id.startsWith("pull")));
  });

  test("stands a Lyon single-tier locker at one of its six sizes, hat shelf at 48 in, door without travel", (): void => {
    const legs: number = 6 * INCH;
    assert.deepEqual(
      archetypeModelSweep([
        {
          name: "locker width and depth",
          measure: (seed: number): readonly number[] => {
            const locker = requireArchetypeFixture(AutoMovieArchetypeStorage.create({ kind: "locker" }, seed));
            return [archetypeExtent(locker, "x").size, archetypeExtent(locker, "z").size];
          },
          models: [
            [12, 12],
            [12, 15],
            [12, 18],
            [15, 18],
            [18, 18],
            [18, 21],
          ].map(([w, d]): readonly [number, number] => [w! * INCH, d! * INCH]),
          source: "Lyon 5042 specification sheet",
        },
      ]),
      [],
    );
    const locker = requireArchetypeFixture(AutoMovieArchetypeStorage.create({ kind: "locker" }, 4));
    near(archetypeExtent(locker, "y").high, legs + 72 * INCH, "height on legs");
    near(archetypeExtent(locker, "y", ["door"]).low, legs, "door bottom");
    near(locker.affordance("shelf1").frame.translation.y, legs + 48 * INCH, "hat shelf");
    assert.equal(locker.affordance("door").travel, undefined);
    assertArchetypeRefused(locker.articulate({ door: 30 }), {});
    assert.deepEqual(
      locker.affordances.map(({ id }) => id).filter((id) => id.endsWith("Pull") || id.startsWith("pull")),
      [],
      "the locker declares no pull no source places",
    );
    assertArchetypeRefused(
      AutoMovieArchetypeStorage.create({ kind: "locker", width: 0.35 }, 3),
      { kind: "parameter", axis: "width", value: 0.35 },
    );
  });

  test("divides a BILLY bookcase's height into six equal steps by five shelves inside its sides", (): void => {
    const bookcase = requireArchetypeFixture(AutoMovieArchetypeStorage.create({ kind: "bookcase" }, 4));
    near(archetypeExtent(bookcase, "x").size, 0.8, "width");
    near(archetypeExtent(bookcase, "z").size, 0.28, "depth");
    near(archetypeExtent(bookcase, "y").size, 2.02, "height");
    const sides = archetypeExtent(bookcase, "x", ["side-left", "side-right"]);
    for (let k: number = 1; k <= 5; k++) {
      const shelf = bookcase.affordance(`shelf${k}`);
      near(shelf.frame.translation.y, (2.02 * k) / 6, `shelf ${k} height`);
      for (const corner of shelf.extent!) {
        const x: number = shelf.frame.translation.x + corner.x;
        assert.ok(x > sides.low && x < sides.high, `shelf ${k} inside the sides`);
      }
    }
  });
});
