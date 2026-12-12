import assert from "node:assert/strict";
import { test } from "vitest";
import { createCrosstieArchetype } from "./createCrosstieArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("lays the tie on the ground behind the origin, its top and front ledge on its upper face", (): void => {
  for (const seed of [1, 2, 3]) {
    const tie = requireArchetypeFixture(createCrosstieArchetype({}, seed));
    const part = tie.parts.find(({ id }) => id === "crosstie");
    assert.ok(part?.transform && part.geometry.type === "primitive" && part.geometry.shape.type === "box");
    const { width: length, height, depth: width } = part.geometry.shape;
    const { y, z } = part.transform.translation;
    assert.ok(Math.abs(y - height / 2) <= 1e-15 && Math.abs(z - width / 2) <= 1e-15, `${seed}`);
    assert.equal(tie.dimensions.length, length);
    assert.equal(tie.dimensions.height, height);
    assert.equal(tie.dimensions.width, width);
    const top = tie.affordance("top");
    assert.equal(top.frame.translation.y, height);
    assert.equal(top.depth, width);
    const edge = tie.affordance("edge");
    assert.ok(Math.abs(edge.frame.translation.z - width) <= 1e-15);
    assert.equal(edge.length, length);
  }
});
