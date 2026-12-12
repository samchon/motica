import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createCraftTool } from "./createCraftTool";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

// Each tool's length, radius, grip and mass.
const TOOLS = [
  ["paintbrush", 0.3, 0.004, 0.12, 0.015],
  ["baton", 0.4, 0.004, 0.04, 0.02],
  ["needle", 0.04, 0.0004, 0.01, 0.0005],
  ["knittingNeedle", 0.3, 0.0025, 0.1, 0.01],
] satisfies ["paintbrush" | "baton" | "needle" | "knittingNeedle", number, number, number, number][];

test("draws each tool as a rod along +Z at its own length, radius and weight", (): void => {
  for (const [kind, length, radius, , mass] of TOOLS) {
    const tool = requireArchetypeFixture(createCraftTool({ kind }));
    const z = archetypeExtent(tool, "z", ["shaft"]);
    close(z.low, 0, `${kind} butt`);
    close(z.high, length, `${kind} tip`);
    close(archetypeExtent(tool, "x", ["shaft"]).size, 2 * radius, `${kind} diameter`);
    close(tool.body.mass, mass, `${kind} mass`);
    assert.equal(tool.id, kind);
  }
});

test("grips the butt over the tool's grip length and touches with the rod's square end", (): void => {
  for (const [kind, length, radius, grip] of TOOLS) {
    const tool = requireArchetypeFixture(createCraftTool({ kind, id: `desk/${kind}` }));
    const held: IAutoMovieAffordance = tool.affordance("grip");
    near(held.frame.translation, { x: 0, y: 0, z: grip / 2 });
    assert.equal(held.length, grip);
    assert.equal(held.aperture, 2 * radius);
    assert.equal(held.grip, kind === "baton" ? "power" : "precision");
    const tip: IAutoMovieAffordance = tool.affordance("tip");
    near(tip.frame.translation, { x: 0, y: 0, z: length });
    assert.equal(tip.radius, radius);
    assert.equal(tool.id, `desk/${kind}`);
  }
});

test("gives only the knitting needle a stitch surface near its tip, and only the needle steel", (): void => {
  const knitting = requireArchetypeFixture(createCraftTool({ kind: "knittingNeedle" }));
  near(knitting.affordance("stitch").frame.translation, { x: 0, y: 0.0025, z: 0.28 });
  for (const [kind] of TOOLS) {
    const tool = requireArchetypeFixture(createCraftTool({ kind }));
    assert.equal(tool.affordances.some((affordance) => affordance.id === "stitch"), kind === "knittingNeedle", kind);
    assert.equal(tool.physicalMaterial, kind === "needle" ? "steel" : "wood", kind);
  }
});
