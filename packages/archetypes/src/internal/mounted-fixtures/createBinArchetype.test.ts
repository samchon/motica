import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { createBinArchetype } from "./createBinArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

describe("createBinArchetype", (): void => {
  test("hangs a SULO 240 litre bin's handle its total depth behind the front, across its handle width", (): void => {
    // Bin depth 660 mm, total depth 730 mm, bin height 990 mm, handle 400 mm, 12.5 kg.
    const bin = requireArchetypeFixture(createBinArchetype({ kind: "wheelieBin", model: "240L" }));
    const handle = bin.affordance("handle");
    assert.equal(handle.kind, "bar");
    near(handle.frame.translation, { x: 0, y: 0.99, z: 0.33 - 0.73 });
    assert.equal(handle.length, 0.4);
    // The lid hinges at the back edge of its 1060 mm top.
    near(bin.affordance("lid").frame.translation, { x: 0, y: 1.06, z: -0.33 });
    assert.equal(bin.properties.mass, 12.5);
  });

  test("hinges a Wastequip 2 yd dumpster's lid at the mean of its front and back heights", (): void => {
    const dumpster = requireArchetypeFixture(createBinArchetype({ kind: "dumpster", model: "2yd" }));
    const front: number = (40 + 15 / 16) * INCH;
    const back: number = (45 + 1 / 4) * INCH;
    const depth: number = (39 + 3 / 4) * INCH;
    near(dumpster.affordance("lid").frame.translation, { x: 0, y: (front + back) / 2, z: -depth / 2 });
    near(dumpster.affordance("front").frame.translation, { x: 0, y: front / 2, z: depth / 2 });
    assert.ok(Math.abs(dumpster.properties.mass - 505 * 0.45359237) <= 1e-9);
  });
});
