import { AutoMovieEngineGeometry } from "@automovie/engine";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieArchetypeGolfTee } from "../../sport/AutoMovieArchetypeGolfTee";
import { AutoMovieArchetypeSphericalBall } from "../../sport/AutoMovieArchetypeSphericalBall";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/**
 * @evidence contracts/development/common.md#meaningful-documentation Measures ground support, the rendered cup and its stock golf-ball contact at both height limits and in the middle.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the public tee and measures its emitted geometry and physical shapes.
 * @evidence contracts/development/testing.md#independent-expectations Uses the authored heights and the ball's own geometry to judge the tee's bearing surface.
 */
test("rests on the turf and bears a golf ball at the chosen height", () => {
  const radius: number = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({ kind: "golf" })).dimensions.diameter! / 2;
  for (const height of [0.015, 0.0214, 0.04]) {
    const tee = requireArchetypeFixture(AutoMovieArchetypeGolfTee.create({ height }, 7));
    const bounds = archetypeExtent(tee, "y");
    assert(Math.abs(bounds.low) < 1e-12);
    assert(Math.abs(bounds.high - height) < 1e-12);
    assert.deepEqual(tee.affordance("seat").frame.translation, { x: 0, y: height, z: 0 });
    const geometry = tee.parts.find(({ id }) => id === "tee")?.geometry;
    assert(geometry?.type === "mesh");
    const topology = AutoMovieEngineGeometry.inspectMeshTopology(geometry.mesh);
    assert.equal(topology.triangles, 128);
    assert.equal(topology.degenerate, 0);
    assert(topology.watertight && topology.volume > 0);
    const positions: readonly number[] = geometry.mesh.positions;
    for (let i = 0; i < positions.length; i += 3) {
      const x: number = positions[i]!;
      const y: number = positions[i + 1]!;
      const z: number = positions[i + 2]!;
      assert(Math.hypot(x, y - height - radius, z) >= radius - 1e-12);
    }
  }
  assertArchetypeRefused(AutoMovieArchetypeGolfTee.create({ height: 0 }));
});
