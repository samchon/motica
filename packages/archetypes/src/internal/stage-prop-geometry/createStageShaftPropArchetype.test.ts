import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageShaftPropArchetype } from "./createStageShaftPropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function ornament(archetype: Extract<ReturnType<typeof createStageShaftPropArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"], id: string) {
  const part = archetype.parts.find((candidate): boolean => candidate.id === id);
  if (part?.geometry.type !== "primitive" || part.geometry.shape.type === "box" || part.geometry.shape.type === "plane" || part.transform === null) assert.fail(id);
  return { radius: part.geometry.shape.radius, at: part.transform.translation };
}

test("widens the shuo's head and lowers its start against the pike's", (): void => {
  const height: number = 1.6;
  for (const [kind, radius, lower] of [["shuo", 0.052, 0.68], ["pike", 0.027, 0.78]] satisfies ["shuo" | "pike", number, number][]) {
    const head = ornament(requireArchetypeFixture(createStageShaftPropArchetype({ kind, height })), "ornament");
    assert.ok(Math.abs(head.radius - radius * height) <= 1e-15, kind);
    assert.ok(Math.abs(head.at.y - (lower * height + height - radius * height) / 2) <= 1e-15, kind);
  }
});

test("adds the side ornament to the halberd only", (): void => {
  const halberd = requireArchetypeFixture(createStageShaftPropArchetype({ kind: "halberd", height: 1.5 }));
  const side = ornament(halberd, "sideOrnament");
  assert.ok(Math.abs(side.radius - 0.058 * 1.5) <= 1e-15);
  assert.ok(Math.abs(side.at.x - 0.075 * 1.5) <= 1e-15);
  for (const kind of ["pike", "shuo"] satisfies ("pike" | "shuo")[])
    assert.equal(requireArchetypeFixture(createStageShaftPropArchetype({ kind })).parts.some((part): boolean => part.id === "sideOrnament"), false, kind);
});
