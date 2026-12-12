import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageGrenadePropArchetype } from "./createStageGrenadePropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

test("stands the fuze a quarter of the body's diameter thick from the body's top to the M67's overall 3.53 in", (): void => {
  const grenade = requireArchetypeFixture(createStageGrenadePropArchetype());
  const fuze = grenade.parts.find((candidate): boolean => candidate.id === "fuze");
  if (fuze?.geometry.type !== "primitive" || fuze.geometry.shape.type !== "cylinder" || fuze.transform === null) assert.fail("fuze");
  const half: number = fuze.geometry.shape.height / 2;
  assert.ok(Math.abs(fuze.transform.translation.y - half - 2.5 * INCH) <= 1e-15);
  assert.ok(Math.abs(fuze.transform.translation.y + half - 3.53 * INCH) <= 1e-15);
  assert.equal(fuze.geometry.shape.radius, 0.25 * 2.5 * INCH);
});
