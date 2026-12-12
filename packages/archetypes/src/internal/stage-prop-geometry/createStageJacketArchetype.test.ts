import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageJacketArchetype } from "./createStageJacketArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Jacket = Extract<ReturnType<typeof createStageJacketArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function box(jacket: Jacket, id: string) {
  const part = jacket.parts.find((candidate): boolean => candidate.id === id);
  if (part?.geometry.type !== "primitive" || part.geometry.shape.type !== "box" || part.transform === null) assert.fail(id);
  return { size: part.geometry.shape, at: part.transform.translation };
}

function figures(jacket: Jacket): { length: number; sleeveLength: number; sleeveWidth: number; zipTravel: number } {
  const { length, sleeveLength, sleeveWidth, zipTravel } = jacket.dimensions;
  assert.ok(length !== undefined && sleeveLength !== undefined && sleeveWidth !== undefined && zipTravel !== undefined);
  return { length, sleeveLength, sleeveWidth, zipTravel };
}

test("hangs the body panels from the sleeves' depth to the hem", (): void => {
  for (const seed of [0, 1, 2]) {
    const jacket: Jacket = requireArchetypeFixture(createStageJacketArchetype({}, seed));
    const { length, sleeveLength } = figures(jacket);
    for (const id of ["back", "left-front", "right-front", "left-side", "right-side"]) {
      const panel = box(jacket, id);
      assert.ok(Math.abs(panel.at.y - panel.size.height / 2 + length) <= 1e-15, `${seed} ${id}`);
      assert.ok(Math.abs(panel.at.y + panel.size.height / 2 + sleeveLength) <= 1e-15, `${seed} ${id}`);
    }
  }
});

test("leaves each sleeve a clear sleeve width between its walls, ending at its exit", (): void => {
  const jacket: Jacket = requireArchetypeFixture(createStageJacketArchetype({}, 3));
  const { sleeveLength, sleeveWidth } = figures(jacket);
  for (const side of ["left", "right"] satisfies ("left" | "right")[]) {
    const inner = box(jacket, `${side}-sleeve-inner`);
    const outer = box(jacket, `${side}-sleeve-outer`);
    assert.ok(Math.abs(Math.abs(outer.at.x - inner.at.x) - inner.size.width - sleeveWidth) <= 1e-15, side);
    const exit = jacket.affordance(side === "left" ? "leftSleeveExit" : "rightSleeveExit").frame.translation;
    assert.equal(exit.y, -sleeveLength);
    assert.ok(Math.abs(exit.x - (inner.at.x + outer.at.x) / 2) <= 1e-15, side);
  }
});

test("runs the zip pull up the closure path by the zip's travel", (): void => {
  const jacket: Jacket = requireArchetypeFixture(createStageJacketArchetype({}, 4));
  const { zipTravel } = figures(jacket);
  const zip = jacket.affordance("zip");
  const path = box(jacket, "closurePath");
  assert.equal(zip.travel, zipTravel);
  assert.ok(Math.abs(path.at.y - path.size.height / 2 - (zip.frame.translation.y - 0.01)) <= 1e-15);
  assert.ok(Math.abs(path.at.y + path.size.height / 2 - (zip.frame.translation.y + zipTravel + 0.01)) <= 1e-15);
});
