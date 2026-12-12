import assert from "node:assert/strict";
import { test } from "vitest";
import { isArchetypeError } from "../seeded-parameters/isArchetypeError";
import { createStagePracticeSwordPropArchetype } from "./createStagePracticeSwordPropArchetype";
import { createStageTwoHandedSwordPropArchetype } from "./createStageTwoHandedSwordPropArchetype";
import { envelopeStageFittedCarrier } from "./envelopeStageFittedCarrier";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("reads the padded longsword's tip, the crossguard's top and the wider of cap and shaft", (): void => {
  for (const length of [0.8, 1.16, 1.4]) {
    const { tip, guardTop, radius } = envelopeStageFittedCarrier(requireArchetypeFixture(createStageTwoHandedSwordPropArchetype({ length })));
    assert.ok(Math.abs(tip - length) <= 1e-15, `${length}`);
    assert.ok(Math.abs(guardTop - 0.264 * length) <= 1e-15, `${length}`);
    assert.ok(Math.abs(radius - 0.029 * length) <= 1e-15, `${length}`);
  }
});

test("refuses a display whose guard is not the crossguard's capsule", (): void => {
  assert.throws((): unknown => envelopeStageFittedCarrier(requireArchetypeFixture(createStagePracticeSwordPropArchetype({ id: "shinai" }))), isArchetypeError);
});
