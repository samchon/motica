import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { barEquineEncounter } from "./barEquineEncounter";
import { findQuadrupedBarrel } from "./findQuadrupedBarrel";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const DOG = requireArchetypeFixture(AutoMovieArchetypeDog.create({ mass: 22, cohort: "pet" }, 43));

describe("barEquineEncounter", (): void => {
  test("reads the published barrel's ends and oval section with a unit lateral", (): void => {
    const barrel = findQuadrupedBarrel(DOG, "trunk");
    assert.ok(barrel !== undefined);
    const bar = barEquineEncounter(DOG, "trunk");
    assert.deepEqual(bar.from, barrel.from);
    assert.deepEqual(bar.to, barrel.to);
    assert.deepEqual(bar.section, barrel.section);
    assert.ok(Math.abs(Math.hypot(bar.lateral.x, bar.lateral.y, bar.lateral.z) - 1) < 1e-15);
  });

  test("reads a round bar as a circle of its radius, its span the primitive height", (): void => {
    const part: IAutoMovieModelPart | undefined = DOG.parts.find(
      (each: IAutoMovieModelPart): boolean => each.id === "neck",
    );
    assert.ok(part !== undefined && part.geometry.type === "primitive");
    const shape = part.geometry.shape;
    assert.ok(shape.type === "capsule" || shape.type === "cylinder");
    const bar = barEquineEncounter(DOG, "neck");
    assert.deepEqual(bar.section, {
      halfWidth: shape.radius,
      halfDepth: shape.radius,
    });
    const span: number = Math.hypot(
      bar.to.x - bar.from.x,
      bar.to.y - bar.from.y,
      bar.to.z - bar.from.z,
    );
    assert.ok(Math.abs(span - shape.height) < 1e-14);
    // The lateral is the part's +X, perpendicular to its +Y axis.
    const axis = {
      x: (bar.to.x - bar.from.x) / span,
      y: (bar.to.y - bar.from.y) / span,
      z: (bar.to.z - bar.from.z) / span,
    };
    assert.ok(
      Math.abs(
        axis.x * bar.lateral.x + axis.y * bar.lateral.y + axis.z * bar.lateral.z,
      ) < 1e-14,
    );
  });

  test("refuses a missing part", (): void => {
    assert.throws((): unknown => barEquineEncounter(DOG, "wing"), RangeError);
  });
});
