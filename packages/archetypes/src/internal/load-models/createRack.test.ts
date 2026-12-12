import assert from "node:assert/strict";
import { test } from "vitest";
import { createRack } from "./createRack";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 1e-12;

test("seats the bar's axis at the rest height between hooks a rack's width apart", (): void => {
  const model = requireArchetypeFixture(createRack({ width: 1.1, rest: 1.3 }, 1));
  const rest = model.affordances.find(({ id }) => id === "rest");
  assert.ok(rest);
  assert.ok(Math.abs(rest.frame.translation.y - 1.3) <= ROUNDING);
  assert.equal(rest.width, 1.1);
  const hooks = model.parts.filter(({ id }) => id.startsWith("hook-"));
  assert.deepEqual(hooks.map(({ transform }) => transform?.translation.x), [0.55, -0.55]);
  // Each hook's lip lies under the bar's axis by its seat, and both hooks reach toward -Z, where the lifter stands.
  for (const hook of hooks) {
    assert.ok(hook.geometry.type === "primitive" && hook.geometry.shape.type === "box" && hook.transform);
    const top: number = hook.transform.translation.y + hook.geometry.shape.height / 2;
    assert.ok(Math.abs(top - (1.3 - 0.014)) <= ROUNDING, hook.id);
    assert.ok(hook.transform.translation.z < 0, hook.id);
  }
});

test("stands each upright on the floor at the rack's full height", (): void => {
  const model = requireArchetypeFixture(createRack({ height: 2 }, 5));
  const uprights = model.parts.filter(({ id }) => id.startsWith("upright-"));
  assert.deepEqual(uprights.map(({ id }) => id), ["upright-left", "upright-right"]);
  for (const upright of uprights) {
    assert.ok(upright.geometry.type === "primitive" && upright.geometry.shape.type === "box" && upright.transform);
    assert.equal(upright.geometry.shape.height, 2);
    assert.equal(upright.transform.translation.y, 1);
  }
});

test("refuses a rest height outside its band", (): void => {
  assertArchetypeRefused(createRack({ rest: 0.5 }, 1), { archetype: "rack", axis: "rest", value: 0.5 });
});
