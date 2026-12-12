import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHurdle } from "../../sport/AutoMovieArchetypeHurdle";
import { createHurdleArchetype } from "./createHurdleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 1e-12;

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(actual !== undefined && Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= ROUNDING, JSON.stringify(actual));
}

test("tops the bar at the race's height across the drawn width", (): void => {
  const hurdle = requireArchetypeFixture(createHurdleArchetype({ kind: "men110", height: 1.067, width: 1.2 }, 5));
  const bar = hurdle.parts.find(({ id }) => id === "bar");
  assert.ok(bar?.geometry.type === "primitive" && bar.geometry.shape.type === "box" && bar.transform !== null);
  assert.equal(bar.geometry.shape.width, 1.2);
  near(bar.transform.translation, { x: 0, y: 1.067 - AutoMovieArchetypeHurdle.BAR / 2, z: 0 });
  const top = hurdle.affordances.find(({ id }) => id === "top");
  assert.ok(top !== undefined);
  near(top.frame.translation, { x: 0, y: 1.067, z: -AutoMovieArchetypeHurdle.BAR_DEPTH / 2 });
  assert.equal(top.length, 1.2);
});

test("sets each upright's centre a half post inside the bar's end, from the foot to the bar's underside", (): void => {
  const hurdle = requireArchetypeFixture(createHurdleArchetype({ kind: "women400", height: 0.762, width: 1.2 }, 5));
  for (const [id, side] of [["leftUpright", -1], ["rightUpright", 1]] satisfies [string, number][]) {
    const upright = hurdle.parts.find((part) => part.id === id);
    assert.ok(upright?.geometry.type === "primitive" && upright.geometry.shape.type === "cylinder" && upright.transform !== null, id);
    near(upright.transform.translation, {
      x: (side * (1.2 - AutoMovieArchetypeHurdle.POST)) / 2,
      y: (AutoMovieArchetypeHurdle.POST + 0.762 - AutoMovieArchetypeHurdle.BAR) / 2,
      z: 0,
    });
    assert.ok(Math.abs(upright.geometry.shape.height - (0.762 - AutoMovieArchetypeHurdle.BAR - AutoMovieArchetypeHurdle.POST)) <= ROUNDING, id);
  }
});

test("grips the bar from its approach side, its line along +X", (): void => {
  const bar = requireArchetypeFixture(createHurdleArchetype({ kind: "men400" }, 5)).affordances.find(({ id }) => id === "bar");
  assert.ok(bar !== undefined);
  near(AutoMovieEngineQuaternion.rotateVector(bar.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 1, y: 0, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(bar.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: -1 });
  assert.equal(bar.aperture, AutoMovieArchetypeHurdle.BAR_DEPTH);
});

test("refuses a height outside its race's 3 mm tolerance", (): void => {
  assertArchetypeRefused(createHurdleArchetype({ kind: "men110", height: 1.0 }), { archetype: "hurdle", axis: "height", value: 1 });
});
