import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCompiledShotSource, IAutoMovieGeometryActorReader, IAutoMovieTransform } from "@automovie/interface";

import { prepareActorSpatialReader } from "./prepareActorSpatialReader";

const REST: IAutoMovieTransform = {
  translation: { x: 1, y: 2, z: 3 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

describe("prepareActorSpatialReader", (): void => {
  test("a held actor in a shot without object motion reads its rest placement", (): void => {
    const node = { id: "hero", motion: null, pose: null, transform: REST };
    const compiled = {
      shot: { id: "s", duration: 2, performances: [], objectMotions: [] },
      motions: [],
    } as unknown as IAutoMovieCompiledShotSource;
    const actor = { compiled, node, model: { skeleton: null } } as unknown as IAutoMovieGeometryActorReader.ICompiledActor;
    const reader = prepareActorSpatialReader(actor);
    assert.equal(reader.held, true);
    const sampled = reader.sample(1);
    assert.ok(sampled.success);
    const sample = sampled.value;
    assert.deepEqual(sample.nodeTransform, REST);
    assert.deepEqual(sample.position, REST.translation);
    const rejected = reader.sample(3);
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    assert.match(rejected.errors[0]!.reason, /outside shot "s"/);
  });
});
