import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { SceneTrack } from "./SceneTrack";

/** Reads of each track field, counted by getters on the input. */
interface IReads {
  fps: number;
  frames: number;
  duration: number;
  orders: number;
  values: number;
}

/**
 * Three frames at 2 fps ending at 1.25 s, so the last interval is 0.75 s long:
 * frame 0 at 0 s, frame 1 at 0.5 s, frame 2 at 1.25 s. One group, one entry.
 */
function counted(reads: IReads): SceneTrack.ITrack {
  const q: number = 23170; // round(32767 · sin 45°)
  const values: Int16Array = Int16Array.from([
    ...[0, 0, 0, 0, 0, 0, 32767],
    ...[1000, -2000, 500, 0, 0, 0, 32767],
    ...[1500, 0, 0, 0, 0, q, q],
  ]);
  const orders: string[][] = [["frame"]];
  return {
    get fps(): number {
      reads.fps++;
      return 2;
    },
    get frames(): number {
      reads.frames++;
      return 3;
    },
    get duration(): number {
      reads.duration++;
      return 1.25;
    },
    get orders(): string[][] {
      reads.orders++;
      return orders;
    },
    get values(): SceneTrack.Values {
      reads.values++;
      return values;
    },
  };
}

function none(): IReads {
  return { fps: 0, frames: 0, duration: 0, orders: 0, values: 0 };
}

function decode(
  reader: SceneTrack.IReader,
  seconds: number,
): SceneTrack.ITransform {
  const into: SceneTrack.ITransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };
  reader.seek(seconds);
  reader.read(0, into);
  return into;
}

describe("SceneTrack.prepare", () => {
  test("reads each track field once at preparation and none while seeking", () => {
    const reads: IReads = none();
    const reader: SceneTrack.IReader = SceneTrack.prepare(counted(reads));
    assert.deepEqual(reads, {
      fps: 1,
      frames: 1,
      duration: 1,
      orders: 1,
      values: 1,
    });

    // Repeated, reversed, shuffled and interleaved seeks.
    const into: SceneTrack.ITransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    for (const seconds of [0, 0.25, 0.25, 1.25, 0.875, 0.5, -1, 9, 0.1, 1])
      for (let repeat: number = 0; repeat < 3; repeat++) {
        reader.seek(seconds);
        reader.read(0, into);
      }
    assert.deepEqual(reads, {
      fps: 1,
      frames: 1,
      duration: 1,
      orders: 1,
      values: 1,
    });
  });

  test("holds the first frame before the film and at its start, with positive zeros", () => {
    const reader: SceneTrack.IReader = SceneTrack.prepare(counted(none()));
    for (const seconds of [-1, 0]) {
      const read: SceneTrack.ITransform = decode(reader, seconds);
      assert.deepEqual(read.position, { x: 0, y: 0, z: 0 });
      assert.deepEqual(read.rotation, { x: 0, y: 0, z: 0, w: 1 });
    }
  });

  test("interpolates a full interval linearly in millimetres", () => {
    const read: SceneTrack.ITransform = decode(
      SceneTrack.prepare(counted(none())),
      0.25,
    );
    // Frame 0.5: half of (1000, -2000, 500) mm.
    assert.deepEqual(read.position, { x: 0.5, y: -1, z: 0.25 });
    assert.deepEqual(read.rotation, { x: 0, y: 0, z: 0, w: 1 });
  });

  test("stretches the shortened last interval to the exact end", () => {
    const reader: SceneTrack.IReader = SceneTrack.prepare(counted(none()));
    // 0.875 s lies half way through the last interval [0.5, 1.25].
    const middle: SceneTrack.ITransform = decode(reader, 0.875);
    assert.deepEqual(middle.position, { x: 1.25, y: -1, z: 0.25 });
    // Half way from the identity to a 90° turn about z is a 45° turn.
    const half: number = Math.PI / 8;
    assert.ok(Math.abs(middle.rotation.z - Math.sin(half)) < 1e-4);
    assert.ok(Math.abs(middle.rotation.w - Math.cos(half)) < 1e-4);
    assert.ok(
      Math.abs(Math.hypot(middle.rotation.x, middle.rotation.y, middle.rotation.z, middle.rotation.w) - 1) < 1e-15,
      "a unit quaternion",
    );

    for (const seconds of [1.25, 9]) {
      const end: SceneTrack.ITransform = decode(reader, seconds);
      assert.deepEqual(end.position, { x: 1.5, y: 0, z: 0 });
      assert.equal(end.rotation.z, end.rotation.w);
      assert.ok(Math.abs(end.rotation.w - Math.SQRT1_2) < 1e-15);
    }
  });

  test("decodes the same bits for a second however it is reached", () => {
    const reader: SceneTrack.IReader = SceneTrack.prepare(counted(none()));
    const first: SceneTrack.ITransform = decode(reader, 0.875);
    const expected: SceneTrack.ITransform = first;
    for (const before of [1.25, 0, 0.3, 0.875, -2]) {
      decode(reader, before);
      const again: SceneTrack.ITransform = decode(reader, 0.875);
      assert.deepEqual(again, expected);
    }
  });

  test("keeps each reader's cursor apart when readers interleave", () => {
    const track: SceneTrack.ITrack = counted(none());
    const early: SceneTrack.IReader = SceneTrack.prepare(track);
    const late: SceneTrack.IReader = SceneTrack.prepare(track);
    early.seek(0.25);
    late.seek(1.25);
    const into: SceneTrack.ITransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    early.read(0, into);
    assert.deepEqual(into.position, { x: 0.5, y: -1, z: 0.25 });
    late.read(0, into);
    assert.deepEqual(into.position, { x: 1.5, y: 0, z: 0 });
  });

  test("clamps a fixed-rate track to its frames", () => {
    const values: Int16Array = Int16Array.from([
      ...[0, 0, 0, 0, 0, 0, 32767],
      ...[2000, 0, 0, 0, 0, 0, 32767],
    ]);
    const reader: SceneTrack.IReader = SceneTrack.prepare({
      fps: 4,
      frames: 2,
      orders: [["frame"]],
      values,
    });
    assert.deepEqual(decode(reader, 0.125).position, { x: 1, y: 0, z: 0 });
    assert.deepEqual(decode(reader, 3).position, { x: 2, y: 0, z: 0 });
  });
});

describe("SceneTrack.encode", () => {
  test("widens to 32-bit values past ±32.767 m and decodes the stored millimetre", () => {
    function track(x: number): SceneTrack.ITrack {
      const orders: string[][] = [["frame"]];
      const encoded = SceneTrack.encode(
        [[[{ bone: "frame", position: { x, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: -1 } }]]],
        orders,
      );
      assert(encoded.success);
      return {
        fps: 1,
        frames: 1,
        orders,
        values: encoded.value.values,
      };
    }
    const compact: SceneTrack.ITrack = track(32.767);
    assert.ok(compact.values instanceof Int16Array);
    assert.deepEqual(decode(SceneTrack.prepare(compact), 0).position, { x: 32.767, y: 0, z: 0 });

    const wide: SceneTrack.ITrack = track(-32.768);
    assert.ok(wide.values instanceof Int32Array);
    assert.deepEqual(decode(SceneTrack.prepare(wide), 0).position, { x: -32.768, y: 0, z: 0 });
    // q and -q are one rotation; the stored one has w ≥ 0.
    assert.deepEqual(decode(SceneTrack.prepare(wide), 0).rotation, { x: 0, y: 0, z: 0, w: 1 });
  });

  test("returns only complete frames when a later coordinate cannot be packed", () => {
    const frame = (x: number): SceneTrack.IPlacement[][] => [[{
      bone: "frame", position: { x, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 },
    }]];
    const outcome = SceneTrack.encode([frame(1), frame(2), frame(3_000_000)], [["frame"]], {
      subjects: ["object"], time: (index) => index / 2,
    });
    assert(!outcome.success && outcome.value !== null);
    assert.equal(outcome.value.frames, 2);
    assert.equal(outcome.value.values.length, 2 * SceneTrack.STRIDE);
    assert.equal(outcome.value.values[SceneTrack.STRIDE], 2 * SceneTrack.POSITION_SCALE);
    assert.equal(outcome.errors[0]?.path, "track.frames[2].groups[0].frame.position.x");
    assert.deepEqual(outcome.errors[0]?.location, {
      subject: "object", filmTime: 1, point: { x: 3_000_000, y: 0, z: 0 },
    });
    const refused = SceneTrack.encode([frame(NaN)], [["frame"]]);
    assert(!refused.success && refused.value === null);
  });

  test("refuses a frame whose entries differ from the group's order", () => {
    assert.throws(
      () =>
        SceneTrack.encode(
          [[[{ bone: "hips", position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }]]],
          [["frame"]],
        ),
      /other entries than its order/,
    );
  });
});
