import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCompiledShotSource, IAutoMovieGeometryActorReader, IAutoMoviePose, IAutoMovieTransform } from "@automovie/interface";

import { prepareActorSpatial } from "./prepareActorSpatial";

const REST: IAutoMovieTransform = {
  translation: { x: 1, y: 2, z: 3 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

function actorOf(pose: IAutoMoviePose | null, skeleton: { id: string } | null): IAutoMovieGeometryActorReader.ICompiledActor {
  const node = { id: "hero", motion: null, pose, transform: REST };
  const compiled = { shot: { id: "s", duration: 2, performances: [] }, motions: [] } as unknown as IAutoMovieCompiledShotSource;
  return { compiled, node, model: { skeleton } } as unknown as IAutoMovieGeometryActorReader.ICompiledActor;
}

describe("prepareActorSpatial", (): void => {
  test("a held rooted pose is placed by the node transform and returned unrooted", (): void => {
    const root: IAutoMovieTransform = { ...REST, translation: { x: 0.5, y: 0, z: -1 } };
    const pose: IAutoMoviePose = { skeleton: "rig", root, joints: [] };
    const spatial = prepareActorSpatial(actorOf(pose, { id: "rig" }), [0, -1, -1]);
    assert.equal(spatial.held, true);
    const reading = spatial.sample(1, (): (number[] | undefined)[] => [[10, 0, 0]]);
    assert.ok(reading.success);
    const sample = reading.value;
    assert.deepEqual(sample.pose, { skeleton: "rig", root: null, joints: [] });
    assert.equal(sample.poseRoot, root);
    assert.deepEqual(sample.nodeTransform.translation, { x: 10, y: 0, z: 0 });
    assert.deepEqual(sample.position, { x: 10.5, y: 0, z: -1 });
  });

  test("a node without a pose holds an empty pose at its node origin", (): void => {
    const rigged = prepareActorSpatial(actorOf(null, { id: "rig" }), [-1, -1, -1]).sample(0, (): (number[] | undefined)[] => []);
    assert.ok(rigged.success);
    assert.deepEqual(rigged.value.pose, { skeleton: "rig", root: null, joints: [] });
    assert.equal(rigged.value.poseRoot, null);
    assert.deepEqual(rigged.value.position, REST.translation);
    const unrigged = prepareActorSpatial(actorOf(null, null), [-1, -1, -1]).sample(0, (): (number[] | undefined)[] => []);
    assert.ok(unrigged.success);
    assert.equal(unrigged.value.pose.skeleton, "unrigged");
  });
});
