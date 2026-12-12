import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { beginObstacleDraw } from "./beginObstacleDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const FOOT: number = 12 * INCH;

describe("beginObstacleDraw", (): void => {
  test("takes a crosstie's section and length from the first listed AREMA sizes without a seed", (): void => {
    const { d } = requireArchetypeFixture(beginObstacleDraw("crosstie", "crosstie", "wood", {}));
    assert.ok(Math.abs((d.height ?? NaN) - 7 * INCH) <= 1e-12);
    assert.ok(Math.abs((d.width ?? NaN) - 9 * INCH) <= 1e-12);
    assert.ok(Math.abs((d.length ?? NaN) - 8.5 * FOOT) <= 1e-12);
  });

  test("lets a chosen section and length replace the default figures", (): void => {
    const { d } = requireArchetypeFixture(beginObstacleDraw("crosstie", "crosstie", "wood", { section: "6x8in", tieLength: "9ft" }, 1));
    assert.ok(Math.abs((d.height ?? NaN) - 6 * INCH) <= 1e-12);
    assert.ok(Math.abs((d.width ?? NaN) - 8 * INCH) <= 1e-12);
    assert.ok(Math.abs((d.length ?? NaN) - 9 * FOOT) <= 1e-12);
  });

  test("draws the same free mass for the same seed and names the builder's model", (): void => {
    const first = requireArchetypeFixture(beginObstacleDraw<"top">("ropeAndPosts", "rope and posts", "composite", { id: "posts" }, 7, "metal"));
    const second = requireArchetypeFixture(beginObstacleDraw<"top">("ropeAndPosts", "rope and posts", "composite", { id: "posts" }, 7, "metal"));
    assert.equal(first.d.mass, second.d.mass);
    const mass: number = first.d.mass ?? NaN;
    assert.ok(mass >= 15 && mass <= 25);
    first.builder.box("block", AutoMovieEngineVector3.create(1, 1, 1), AutoMovieEngineVector3.create(0, 0.5, 0));
    const built = first.builder.build(mass);
    assert.equal(built.id, "posts");
    assert.equal(built.name, "rope and posts");
    assert.equal(built.properties.mass, mass);
  });
});
