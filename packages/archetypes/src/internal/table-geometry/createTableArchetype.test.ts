import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { createTableArchetype } from "./createTableArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

describe("createTableArchetype", (): void => {
  test("runs a sized service counter's stacking site to the edge of its top", (): void => {
    // The standard counter is 30 in long; the length36 model is 36 in, its stack reaching 18 in each side.
    const standard = requireArchetypeFixture(createTableArchetype({ kind: "serviceCounter" })).affordance("top");
    const counter = requireArchetypeFixture(createTableArchetype({ kind: "serviceCounter", size: "length36" }));
    const top = counter.affordance("top");
    const stack = counter.affordance("stack");
    assert.ok(Math.abs((standard.width ?? NaN) - 30 * INCH) <= 1e-12);
    assert.ok(Math.abs((top.width ?? NaN) - 36 * INCH) <= 1e-12);
    assert.deepEqual(stack.frame.translation, top.frame.translation);
    assert.ok(stack.extent);
    const reach: number = Math.max(...stack.extent.map((point: IAutoMovieVector3): number => point.x));
    assert.ok(Math.abs(reach - 18 * INCH) <= 1e-12);
  });

  test("tops a bar at 42 in and leaves 12 in of knee clearance on the sitting side only", (): void => {
    const shapes = requireArchetypeFixture(createTableArchetype({ kind: "bar" })).shapes();
    const top = shapes.find((shape) => shape.id === "top");
    const base = shapes.find((shape) => shape.id === "base");
    assert.ok(top?.kind === "box" && base?.kind === "box");
    const front: number = top.transform.position.z + top.halfExtents.z;
    const back: number = top.transform.position.z - top.halfExtents.z;
    assert.ok(Math.abs(top.transform.position.y + top.halfExtents.y - 42 * INCH) <= 1e-3);
    assert.ok(Math.abs(front - (base.transform.position.z + base.halfExtents.z) - 12 * INCH) <= 1e-3);
    assert.ok(Math.abs(back - (base.transform.position.z - base.halfExtents.z)) <= 1e-3);
  });
});
