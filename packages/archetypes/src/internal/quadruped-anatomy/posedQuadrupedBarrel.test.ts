import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { IQuadrupedBarrelAnimal } from "./IQuadrupedBarrelAnimal";
import { posedQuadrupedBarrel } from "./posedQuadrupedBarrel";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const DOG = requireArchetypeFixture(AutoMovieArchetypeDog.create({ mass: 22, cohort: "pet" }, 43));

/** The dog's parts with the trunk moved to a frame. */
function moved(frame: IAutoMovieTransform | null): IAutoMovieModelPart[] {
  return DOG.parts.map((part: IAutoMovieModelPart): IAutoMovieModelPart =>
    part.id === "trunk" ? { ...part, transform: frame } : part,
  );
}

/** The dog's name and record over other parts. */
function animal(parts: readonly IAutoMovieModelPart[]): IQuadrupedBarrelAnimal {
  return { archetype: DOG.archetype, record: DOG.record, parts };
}

describe("posedQuadrupedBarrel", (): void => {
  test("centres the published axis on the part's frame along its +Y", (): void => {
    const half: number = Math.PI / 6;
    const frame: IAutoMovieTransform = {
      translation: { x: 0.1, y: 1.2, z: -0.3 },
      rotation: { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) },
      scale: { x: 1, y: 1, z: 1 },
    };
    const published = AutoMovieArchetypeQuadruped.record(DOG).barrel.trunk;
    const bar = posedQuadrupedBarrel(animal(moved(frame)), "trunk");
    const axis = AutoMovieEngineQuaternion.rotateVector(frame.rotation, { x: 0, y: 1, z: 0 });
    for (const key of ["x", "y", "z"] as const) {
      assert.ok(Math.abs((bar.from[key] + bar.to[key]) / 2 - frame.translation[key]) < 1e-15);
      assert.ok(Math.abs(bar.to[key] - bar.from[key] - published.length * axis[key]) < 1e-15);
    }
    assert.equal(bar.length, published.length);
    assert.deepEqual(bar.section, published.section);
    assert.deepEqual(bar.frame, frame);
  });

  test("scales the section and axis by the part's frame and reads it at unit scale", (): void => {
    const frame: IAutoMovieTransform = {
      translation: { x: 0, y: 1, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1.1, y: 1, z: 1.05 },
    };
    const published = AutoMovieArchetypeQuadruped.record(DOG).barrel.trunk;
    const bar = posedQuadrupedBarrel(animal(moved(frame)), "trunk");
    assert.equal(bar.length, published.length);
    assert.equal(bar.section.halfWidth, published.section.halfWidth * 1.1);
    assert.equal(bar.section.halfDepth, published.section.halfDepth * 1.05);
    assert.deepEqual(bar.frame, { ...frame, scale: { x: 1, y: 1, z: 1 } });
  });

  test("copies the frame and section rather than sharing them", (): void => {
    const bar = posedQuadrupedBarrel(DOG, "trunk");
    bar.frame.translation.x = 99;
    bar.section.halfWidth = 99;
    assert.notEqual(posedQuadrupedBarrel(DOG, "trunk").frame.translation.x, 99);
    assert.notEqual(AutoMovieArchetypeQuadruped.record(DOG).barrel.trunk.section.halfWidth, 99);
  });

  test("refuses a barrel part without a transform", (): void => {
    assert.throws((): unknown => posedQuadrupedBarrel(animal(moved(null)), "trunk"), RangeError);
    const missing = DOG.parts.filter((part: IAutoMovieModelPart): boolean => part.id !== "hindquarters");
    assert.throws((): unknown => posedQuadrupedBarrel(animal(missing), "hindquarters"), RangeError);
  });
});
