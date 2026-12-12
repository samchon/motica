import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanSharedCarry,
  IAutoMovieRigidTransform,
} from "@automovie/interface";


import { prepareCopySharedFrame } from "./prepareCopySharedFrame";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("prepareCopySharedFrame", () => {
  test("isolates both records returned by a re-used rigid-frame reader", () => {
    const source: IAutoMovieRigidTransform = {
      position: { x: 0, y: 1, z: 2 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const read: ReturnType<typeof prepareCopySharedFrame> = prepareCopySharedFrame(episode((time: number): IAutoMovieRigidTransform => {
      source.position.x = time;
      return source;
    }));

    const held: IAutoMovieRigidTransform = requireMotionValue(read(2));
    held.position.y = 9;
    held.rotation.w = 0;
    assert.deepEqual(requireMotionValue(read(1)), {
      position: { x: 1, y: 1, z: 2 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    });
    assert.equal(held.position.x, 2);
    assert.equal(requireMotionValue(read(2)).position.x, 2);
  });

  test("rejects a non-unit rotation on the shared prop's input axis", () => {
    const read: ReturnType<typeof prepareCopySharedFrame> = prepareCopySharedFrame(episode((): IAutoMovieRigidTransform => ({
      position: { x: 0, y: 1, z: 2 },
      rotation: { x: 0, y: 0, z: 0, w: 2 },
    })));

    const rejected: ReturnType<typeof read> = read(2);
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    const [error]: typeof rejected.errors = rejected.errors;
    assert.equal(error?.kind, "parameter");
    assert.equal(error?.axis, "sharedCarry.carton");
    assert.equal(error?.value, "carton");
    assert.equal(error?.location?.filmTime, 2);
    assert.deepEqual(error?.location?.point, { x: 0, y: 1, z: 2 });
  });
});

function episode(
  frame: IAutoMovieMotionHumanSharedCarry.IPreparedEpisode["frame"],
): IAutoMovieMotionHumanSharedCarry.IPreparedEpisode {
  return {
    prop: "carton",
    start: 0,
    settled: 2,
    end: 3,
    roles: [
      { subject: "a", anchor: "a-grip", hand: "right", handle: "left-rail", start: 0, end: 3 },
      { subject: "b", anchor: "b-grip", hand: "left", handle: "right-rail", start: 1, end: 3 },
    ],
    frame,
  };
}
