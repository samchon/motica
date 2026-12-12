import { strict as assert } from "node:assert";

import { BakedTake, SceneTrack } from "@automovie/gallery";
import type { ITake } from "@automovie/gallery";

/** Verify exact storage and playback for local and high-altitude takes. */
export function checkSceneTracks(): void {
  const orders: string[][] = [["frame"]];
  for (const y of [4.917, 4090.917]) {
    const frames: SceneTrack.IPlacement[][][] = [y, y - 0.816].map(
      (height: number): SceneTrack.IPlacement[][] => [
        [{ bone: "frame", position: { x: 0, y: height, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }],
      ],
    );
    const encoded: ReturnType<typeof SceneTrack.encode> = SceneTrack.encode(frames, orders);
    assert(encoded.success);
    assert.equal(encoded.value.frames, frames.length);
    const track: SceneTrack.ITrack = {
      fps: 12,
      orders,
      ...encoded.value,
    };
    const take: ITake = {
      duration: 1 / 12,
      track,
      reflection: [],
      figures: [],
      props: ["prop"],
      timeline: { duration: 1 / 12, tracks: [] },
    };
    const bytes: Uint8Array = BakedTake.encode(take);
    assert.equal(
      String.fromCharCode(...bytes.subarray(0, 4)),
      y > 32 ? "AMT2" : "AMT1",
    );
    const read: ITake = BakedTake.decode(bytes);
    assert.deepEqual(read.track.values, track.values);
    for (const [time, expected] of [
      [0, y],
      [1 / 24, y - 0.408],
      [1 / 12, y - 0.816],
    ] as const) {
      const placement: SceneTrack.IPlacement = SceneTrack.sample(
        read.track,
        time,
      )[0]![0]!;
      assert(Math.abs(placement.position.y - expected) <= 0.0005);
      assert.deepEqual(placement.rotation, { x: 0, y: 0, z: 0, w: 1 });
    }
  }
}
