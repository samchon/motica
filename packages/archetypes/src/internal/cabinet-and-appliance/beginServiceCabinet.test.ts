import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { beginServiceCabinet } from "./beginServiceCabinet";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("beginServiceCabinet", (): void => {
  test("takes a Crane Merchant 6's 1180 mm width with the range's 1830 mm height and 813 mm depth", (): void => {
    const cabinet = requireArchetypeFixture(beginServiceCabinet<"front">("vendingMachine", "vending machine", "#b3202a", { model: "Merchant 6" }, 3));
    assert.deepEqual([cabinet.width, cabinet.height, cabinet.depth], [1.18, 1.83, 0.813]);
    assert.ok(cabinet.mass >= 250 && cabinet.mass <= 350, `${cabinet.mass}`);
    const machine = cabinet.builder.build(cabinet.mass);
    assert.equal(machine.name, "vending machine Merchant 6");
    const box: IAutoMovieModelPart | undefined = machine.parts.find((part): boolean => part.id === "cabinet");
    assert.ok(box && box.geometry.type === "primitive" && box.geometry.shape.type === "box");
    assert.deepEqual([box.geometry.shape.width, box.geometry.shape.height, box.geometry.shape.depth], [1.18, 1.83, 0.813]);
    near(box.transform?.translation, { x: 0, y: 0.915, z: 0 });
  });

  test("keeps the plain name of a kind with no model table and its fixed NCR sizes", (): void => {
    const cabinet = requireArchetypeFixture(beginServiceCabinet<"front">("atm", "cash machine", "#b3202a", { id: "teller" }));
    assert.deepEqual([cabinet.width, cabinet.height, cabinet.depth], [0.77, 1.575, 0.8]);
    // Unseeded, the mass takes its 250 to 400 kg band's midpoint.
    assert.equal(cabinet.mass, 325);
    const machine = cabinet.builder.build(cabinet.mass);
    assert.equal(machine.name, "cash machine");
    assert.equal(machine.id, "teller");
  });
});

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
