import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createWashbasinArchetype } from "./createWashbasinArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a part following its articulation.
const MM: number = 1e-3;
const DEGREE: number = AutoMovieArchetypeUnits.DEGREE;

test("turns the mixer lever GROHE's 50 degrees each way and lifts it 39", (): void => {
  const basin = requireArchetypeFixture(createWashbasinArchetype({}, 6));
  assert.equal(basin.affordance("tap").travel, 50);
  assert.equal(basin.affordance("tap").reverse, 50);
  assert.equal(basin.affordance("lift").travel, 39);
});

test("raises the lever's 45 mm front when lifted and swings it toward +X, or -X turned back", (): void => {
  // The lever is a 15 mm wide, 12 mm tall, 90 mm long bar centred on its pivot, so each end reaches 45 mm.
  const basin = requireArchetypeFixture(createWashbasinArchetype({}, 6));
  const rest = archetypeExtent(basin, "y", ["tap-lever"]);
  near(
    archetypeExtent(requireArchetypeFixture(basin.articulate({ lift: 39 })), "y", ["tap-lever"]).high - rest.high,
    0.045 * Math.sin(39 * DEGREE) + 0.012 * (Math.cos(39 * DEGREE) - 1),
  );
  const reach: number = 0.045 * Math.sin(50 * DEGREE) + 0.0075 * Math.cos(50 * DEGREE);
  near(archetypeExtent(requireArchetypeFixture(basin.articulate({ tap: 50 })), "x", ["tap-lever"]).high, reach);
  near(-archetypeExtent(requireArchetypeFixture(basin.articulate({ tap: -50 })), "x", ["tap-lever"]).low, reach);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
