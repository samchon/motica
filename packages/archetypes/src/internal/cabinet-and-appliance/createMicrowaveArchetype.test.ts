import assert from "node:assert/strict";
import { test } from "vitest";
import { createMicrowaveArchetype } from "./createMicrowaveArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

test("keeps the door shut, as no source states its opening", (): void => {
  const microwave = requireArchetypeFixture(createMicrowaveArchetype({}, 6));
  assert.doesNotThrow(() => requireArchetypeFixture(microwave.articulate({ door: 0 })));
  assertArchetypeRefused(microwave.articulate({ door: 30 }), {});
});
