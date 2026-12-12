import assert from "node:assert/strict";
import { test } from "vitest";
import { beginStreetFixtureDraw } from "./beginStreetFixtureDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;
const POUND: number = 0.45359237;

test("draws the kind's bands and lays the selected catalogue model's figures over them", (): void => {
  const { d } = requireArchetypeFixture(beginStreetFixtureDraw("bollard", "bollard", "steel", { model: "R-1007-04" }, 3));
  // The bollard band fixes a 36 in height; the R-1007-04 is a 4.50 in pipe of 76 lb.
  assert.ok(Math.abs((d.height ?? NaN) - 36 * INCH) <= 1e-12);
  assert.ok(Math.abs((d.diameter ?? NaN) - 4.5 * INCH) <= 1e-12);
  assert.ok(Math.abs((d.mass ?? NaN) - 76 * POUND) <= 1e-9);
});

test("names the builder after the fixture and its model, and keeps an authored id", (): void => {
  const { builder } = requireArchetypeFixture(beginStreetFixtureDraw<"post">("bollard", "bollard", "steel", { model: "R-1007-04", id: "set/bollard" }, 3));
  builder.box("shaft", { x: 0.1, y: 1, z: 0.1 }, { x: 0, y: 0.5, z: 0 });
  const made = builder.build(30);
  assert.equal(made.name, "bollard R-1007-04");
  assert.equal(made.id, "set/bollard");
});

test("refuses a fixed dimension outside the kind's band", (): void => {
  assertArchetypeRefused(beginStreetFixtureDraw("bollard", "bollard", "steel", { height: 2 }, 3), { axis: "height", value: 2 });
});
