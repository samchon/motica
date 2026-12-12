import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { test } from "vitest";
import { createBaseballBatArchetype } from "./createBaseballBatArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const OUNCE: number = 0.45359237 / 16;

type Bat = Extract<ReturnType<typeof createBaseballBatArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function rod(bat: Bat, id: string): { radius: number; from: number; to: number } {
  const part = bat.parts.find((candidate): boolean => candidate.id === id);
  if (part?.geometry.type !== "primitive" || part.geometry.shape.type !== "cylinder" || part.transform === null) assert.fail(id);
  const half: number = part.geometry.shape.height / 2;
  return { radius: part.geometry.shape.radius, from: part.transform.translation.y - half, to: part.transform.translation.y + half };
}

test("weighs and measures a named bat as read", (): void => {
  const bat: Bat = requireArchetypeFixture(createBaseballBatArchetype({ model: "t156" }));
  assert.ok(Math.abs(bat.properties.mass - 34.5 * OUNCE) <= 1e-15);
  assert.ok(Math.abs(rod(bat, "barrel").to - 35.1 * INCH) <= 1e-12);
});

test("stacks knob, handle, three taper steps and barrel end to end, widening toward the barrel", (): void => {
  for (const seed of [1, 2, 3]) {
    const bat: Bat = requireArchetypeFixture(createBaseballBatArchetype({}, seed));
    const ids: string[] = ["knob", "handle", "taper-1", "taper-2", "taper-3", "barrel"];
    assert.ok(Math.abs(rod(bat, "knob").from) <= 1e-15);
    for (let k: number = 1; k < ids.length; k++)
      assert.ok(Math.abs(rod(bat, ids[k - 1] ?? "").to - rod(bat, ids[k] ?? "").from) <= 1e-12, `${seed} ${ids[k]}`);
    for (let k: number = 2; k < ids.length; k++)
      assert.ok(rod(bat, ids[k] ?? "").radius > rod(bat, ids[k - 1] ?? "").radius, `${seed} ${ids[k]}`);
    const barrel = rod(bat, "barrel");
    assert.ok(Math.abs(barrel.to - barrel.from - 10 * INCH) <= 1e-12);
  }
});

test("grips both hands from the knob's top over at most a quarter metre of handle", (): void => {
  const bat: Bat = requireArchetypeFixture(createBaseballBatArchetype({}, 4));
  const grip = bat.affordance("grip");
  const handle = rod(bat, "handle");
  const span: number = Math.min(0.25, handle.to - 0.02);
  assert.equal(grip.length, span);
  assert.ok(Math.abs(grip.frame.translation.y - (0.02 + span / 2)) <= 1e-15);
  assert.equal(grip.aperture, 2 * handle.radius);
  assert.equal(grip.grip, "two-hand");
  const primary = bat.affordance("primaryGrip");
  const support = bat.affordance("supportGrip");
  assert.equal(primary.length, span / 2);
  assert.equal(support.length, span / 2);
  assert.equal(primary.aperture, grip.aperture);
  assert.equal(support.aperture, grip.aperture);
  assert.ok(Math.abs(support.frame.translation.y - span / 4 - 0.02) <= 1e-15);
  assert.ok(Math.abs(primary.frame.translation.y + span / 4 - (0.02 + span)) <= 1e-15);
});
