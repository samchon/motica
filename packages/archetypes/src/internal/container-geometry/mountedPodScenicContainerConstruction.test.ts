import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { mountedPodScenicContainerConstruction } from "./mountedPodScenicContainerConstruction";
import { scenicPodScenicContainerConstruction } from "./scenicPodScenicContainerConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

test("builds the scenic pod and adds a mounting socket at its foot", (): void => {
  for (const seed of [0, 1, 2]) {
    const mounted = requireArchetypeFixture(mountedPodScenicContainerConstruction({}, seed));
    const plain = requireArchetypeFixture(scenicPodScenicContainerConstruction({}, seed));
    assert.deepEqual(mounted.shapes(), plain.shapes(), `shape ${seed}`);
    assert.equal(mounted.body.mass, plain.body.mass);
    assert.ok(Math.abs(archetypeExtent(mounted, "y").low) <= 1e-12);
    const mount: IAutoMovieAffordance = mounted.affordance("mount");
    near(mount.frame.translation, { x: 0, y: 0, z: 0 });
    assert.equal(mount.kind, "socket");
    assert.equal(mount.direction, "along");
    assert.deepEqual(mounted.affordances.map((affordance) => affordance.id), ["top", "mount"]);
  }
});
