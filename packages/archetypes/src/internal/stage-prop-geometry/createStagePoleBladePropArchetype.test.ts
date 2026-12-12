import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { createStagePoleBladePropArchetype } from "./createStagePoleBladePropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("stops the shaft where the blade's first section begins and holds it there in two hands", (): void => {
  for (const [kind, base] of [["longBlade", 0.62], ["sideBlade", 0.69]] satisfies ["longBlade" | "sideBlade", number][]) {
    const pole = requireArchetypeFixture(createStagePoleBladePropArchetype({ kind, height: 1.5 }));
    const shaft = pole.affordance("shaft");
    assert.ok(Math.abs((shaft.length ?? Number.NaN) - base * 1.5) <= 1e-15, kind);
    assert.ok(Math.abs(shaft.frame.translation.y - (base * 1.5) / 2) <= 1e-15, kind);
    assert.equal(shaft.grip, "two-hand");
    for (const [id, fraction] of [["grip-lower", 0.3], ["grip-upper", 0.7]] satisfies ["grip-lower" | "grip-upper", number][]) {
      const grip = pole.affordance(id);
      assert.ok(Math.abs(grip.frame.translation.y - fraction * base * 1.5) <= 1e-15, `${kind} ${id}`);
      assert.ok(Math.abs((grip.length ?? Number.NaN) - Math.min(0.14, 0.18 * base * 1.5)) <= 1e-15, `${kind} ${id}`);
    }
  }
});

test("points at the middle of the last section at the full height", (): void => {
  assert.ok(vclose(requireArchetypeFixture(createStagePoleBladePropArchetype({ kind: "crescentBlade", height: 2 })).affordance("tip").frame.translation, { x: 0.137, y: 2, z: 0 }, 1e-15));
  assert.deepEqual(requireArchetypeFixture(createStagePoleBladePropArchetype({ kind: "longBlade", height: 2 })).affordance("tip").frame.translation, { x: 0, y: 2, z: 0 });
});

test("cuts one cell per section pair and adds the side blade and its edge to the side-bladed pole only", (): void => {
  for (const [kind, cells] of [["longBlade", 3], ["crescentBlade", 4], ["sideBlade", 2], ["serpentBlade", 4]] satisfies ["longBlade" | "crescentBlade" | "sideBlade" | "serpentBlade", number][]) {
    const pole = requireArchetypeFixture(createStagePoleBladePropArchetype({ kind }));
    assert.equal(pole.parts.filter((part): boolean => /^blade-\d+$/.test(part.id)).length, cells, kind);
    assert.equal(pole.parts.filter((part): boolean => /^sideBlade-\d+$/.test(part.id)).length, kind === "sideBlade" ? 2 : 0, kind);
    assert.equal(pole.affordances.some((affordance): boolean => affordance.id === "side-edge"), kind === "sideBlade", kind);
  }
});
