import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCompiledShotSource, IAutoMovieTransform } from "@automovie/interface";

import { prepareActorPose } from "./prepareActorPose";

const REST: IAutoMovieTransform = {
  translation: { x: 1, y: 2, z: 3 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  scale: { x: 1, y: 1, z: 1 },
};

function shot(id: string): IAutoMovieCompiledShotSource {
  return {
    shot: { id, duration: 2, performances: [], objectMotions: [] },
    motions: [],
    models: [{ id: "m", skeleton: null }],
    scene: { nodes: [{ id: "hero", model: "m", motion: null, pose: { skeleton: "rig", root: null, joints: [{}, {}] }, transform: REST }] },
  } as unknown as IAutoMovieCompiledShotSource;
}

describe("prepareActorPose", (): void => {
  test("summarizes the found actor's root and joint count", (): void => {
    const read = prepareActorPose(new Map([["one", shot("one")]]), "hero", undefined);
    assert.deepEqual(read(1), { success: true, value: { shot: "one", actor: "hero", held: true, rootX: 1, rootY: 2, rootZ: 3, jointCount: 2 } });
  });

  test("passes the shot choice to the actor search", (): void => {
    const shots = new Map([["one", shot("one")], ["two", shot("two")]]);
    assert.equal(prepareActorPose(shots, "hero", "two")(0).value?.shot, "two");
    const rejected = prepareActorPose(shots, "hero", undefined)(0);
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    assert.match(rejected.errors[0]!.reason, /appears in multiple compiled shots/);
  });
});
