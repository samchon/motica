import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createPolearmArchetype } from "./createPolearmArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("brings a lance's tip to the Pattern 1894's overall 2.76 m whatever head it draws", (): void => {
  for (const seed of [0, 1, 2, 3]) assert.ok(Math.abs(requireArchetypeFixture(createPolearmArchetype({ kind: "lance" }, seed)).affordance("tip").frame.translation.y - 2.76) <= 1e-15, `${seed}`);
});

test("gives the head its read mass and the shaft the rest", (): void => {
  for (const kind of ["spear", "lance"] satisfies ("spear" | "lance")[])
    for (const seed of [1, 2]) {
      const polearm = requireArchetypeFixture(createPolearmArchetype({ kind }, seed));
      const { headMass, mass } = polearm.dimensions;
      assert.ok(headMass !== undefined && mass !== undefined);
      assert.ok(Math.abs((polearm.masses.head ?? Number.NaN) - headMass) <= 1e-12 * mass, `${kind} ${seed}`);
      assert.ok(Math.abs((polearm.masses.shaft ?? Number.NaN) - (mass - headMass)) <= 1e-12 * mass, `${kind} ${seed}`);
    }
});

test("ends a staff's tip at its shaft's length with no head", (): void => {
  const staff = requireArchetypeFixture(createPolearmArchetype({ kind: "staff" }, 4));
  const length: number | undefined = staff.dimensions.length;
  assert.ok(length !== undefined);
  assert.equal(staff.parts.some((part): boolean => part.id === "head"), false);
  assert.deepEqual(staff.affordance("tip").frame.translation, { x: 0, y: length, z: 0 });
  assert.equal(staff.affordances.some((affordance): boolean => affordance.id === "grip"), false);
});

test("stands a spear's head on the shaft's top, the tip at the head's end", (): void => {
  const spear = requireArchetypeFixture(createPolearmArchetype({ kind: "spear" }, 5));
  const { length, headLength } = spear.dimensions;
  assert.ok(length !== undefined && headLength !== undefined);
  assert.ok(Math.abs(spear.affordance("tip").frame.translation.y - (length + headLength)) <= 1e-15);
});

test("grips a lance behind its centre of mass, so its steel head carries the point ahead of the couching hand", (): void => {
  const lance = requireArchetypeFixture(createPolearmArchetype({ kind: "lance" }));
  assert.ok(lance.affordance("grip").frame.translation.y < lance.properties.centerOfMass.y);
});

test("draws a staff and a spear inside their cited lengths over 200 seeds", (): void => {
  const length = (kind: "staff" | "spear", parts?: string[]) => (seed: number): number => archetypeExtent(requireArchetypeFixture(createPolearmArchetype({ kind }, seed)), "y", parts).size;
  assert.deepEqual(
    archetypeBandSweep([
      { name: "staff length", minimum: 1.8, maximum: 2.7, source: "quarterstaff, 6 to 9 ft", measure: length("staff"), tolerance: 1e-6 },
      { name: "spear shaft", minimum: 2, maximum: 3, source: "Viking Age spears", measure: length("spear", ["shaft"]), tolerance: 1e-6 },
      { name: "spear head", minimum: 0.362, maximum: 0.54, source: "catalogued spearheads", measure: length("spear", ["head"]), tolerance: 1e-6 },
    ]),
    [],
  );
});
