import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";

import { createPoolWaterArchetype } from "./createPoolWaterArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createPoolWaterArchetype", (): void => {
  test("lays one level quad the drawn width by the drawn length, centred on the origin", (): void => {
    const water = requireArchetypeFixture(createPoolWaterArchetype({ width: 10, length: 25 }, 1));
    const geometry = water.parts[0]?.geometry;
    assert(geometry !== undefined && geometry.type === "mesh", "a mesh surface");
    const positions: readonly number[] = geometry.mesh.positions;
    const xs: number[] = positions.filter((_, i) => i % 3 === 0);
    const ys: number[] = positions.filter((_, i) => i % 3 === 1);
    const zs: number[] = positions.filter((_, i) => i % 3 === 2);
    assert.deepEqual([Math.min(...xs), Math.max(...xs)], [-5, 5]);
    assert.deepEqual([Math.min(...zs), Math.max(...zs)], [-12.5, 12.5]);
    assert.deepEqual(new Set(ys), new Set([0]));
    const surface = water.affordance("water");
    assert.equal(surface.width, 10);
    assert.equal(surface.depth, 25);
  });

  test("winds both triangles to face up", (): void => {
    const geometry = requireArchetypeFixture(createPoolWaterArchetype({}, 3)).parts[0]?.geometry;
    assert(geometry !== undefined && geometry.type === "mesh", "a mesh surface");
    const { positions, indices } = geometry.mesh;
    assert(indices !== null, "an indexed surface");
    function vertex(index: number) {
      const [x, y, z] = positions.slice(3 * index, 3 * index + 3);
      assert(x !== undefined && y !== undefined && z !== undefined, `vertex ${index}`);
      return AutoMovieEngineVector3.create(x, y, z);
    }
    for (let t: number = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
      assert(a !== undefined && b !== undefined && c !== undefined, `triangle ${t / 3}`);
      const normal = AutoMovieEngineVector3.cross(AutoMovieEngineVector3.subtract(vertex(b), vertex(a)), AutoMovieEngineVector3.subtract(vertex(c), vertex(a)));
      assert(normal.y > 0 && normal.x === 0 && normal.z === 0, `triangle ${t / 3} faces up`);
    }
  });

  test("draws the water translucent so the pool floor shows through", (): void => {
    const material = requireArchetypeFixture(createPoolWaterArchetype({}, 2)).materials[0];
    assert(material !== undefined, "a water material");
    assert.equal(material.alphaMode, "blend");
    assert(material.opacity < 1, "translucent");
  });
});
