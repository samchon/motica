import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMoviePhysicalPlaybackError,
  IAutoMoviePhysicalSegmentState,
  IAutoMoviePhysicsCache,
} from "@automovie/interface";

import { AutoMovieEnginePhysicsCache } from "../../physics/AutoMovieEnginePhysicsCache";
import type { IPhysicalPlaybackArchiveHeader } from "./IPhysicalPlaybackArchiveHeader";
import { encodePhysicalPlayback } from "./encodePhysicalPlayback";

describe("encodePhysicalPlayback", () => {
  it("writes the magic, the header and each stored record once, segment-major", async () => {
    const bytes: Uint8Array<ArrayBuffer> = await archive(cache());
    const view: DataView = new DataView(bytes.buffer);
    assert.equal(view.getUint32(0, true), 0x414d5031);
    const length: number = view.getUint32(4, true);
    const header: IPhysicalPlaybackArchiveHeader = JSON.parse(
      new TextDecoder().decode(bytes.subarray(8, 8 + length)),
    );
    assert.deepEqual(header.segments, [
      ["ball", "root"],
      ["ball", "tip"],
    ]);
    // The tip repeats frame 0 at frames 1 and 2, so only its first record
    // is stored: 3 + 1 records of 13 doubles after the aligned header.
    assert.deepEqual(header.held, [{ segment: 1, from: 0, to: 2 }]);
    const offset: number = Math.ceil((8 + length) / 8) * 8;
    assert.equal(bytes.length, offset + 4 * 13 * 8 + 32);
    assert.deepEqual(
      [0, 1, 2, 3].map((index: number): number => view.getFloat64(offset + index * 13 * 8, true)),
      [0, 1, 2, -1],
    );
  });

  it("closes the archive with the SHA-256 of everything before it", async () => {
    const bytes: Uint8Array<ArrayBuffer> = await archive(cache());
    const digest = new Uint8Array(
      await crypto.subtle.digest("SHA-256", bytes.subarray(0, bytes.length - 32)),
    );
    assert.deepEqual([...bytes.subarray(bytes.length - 32)], [...digest]);
  });

  it("stores a record whose only change is a signed zero", async () => {
    const source = cache();
    source.frames[1]!.bodies.ball!.tip!.position.z = -0;
    const bytes: Uint8Array<ArrayBuffer> = await archive(source);
    const view: DataView = new DataView(bytes.buffer);
    const length: number = view.getUint32(4, true);
    const header: IPhysicalPlaybackArchiveHeader = JSON.parse(
      new TextDecoder().decode(bytes.subarray(8, 8 + length)),
    );
    assert.deepEqual(header.held, []);
  });

  it("refuses another protocol, a bad budget, an incomplete film and an exceeded budget", async () => {
    refused(
      await encodePhysicalPlayback({ ...cache(), protocol: "other" }, 1_000_000),
      "format",
      /Incompatible physical cache protocol/,
    );
    refused(await encodePhysicalPlayback(cache(), 0), "budget", /Invalid physical playback export byte budget/);
    refused(
      await encodePhysicalPlayback({ ...cache(), frames: cache().frames.slice(0, 2) }, 1_000_000),
      "records",
      /Cannot export incomplete physical performance/,
    );
    refused(await encodePhysicalPlayback(cache(), 64), "budget", /Physical playback export byte budget exceeded/);
  });

  it("refuses a frame missing a segment of the first frame", async () => {
    const source = cache();
    delete source.frames[2]!.bodies.ball!.tip;
    await assert.rejects(encodePhysicalPlayback(source, 1_000_000), /Incomplete physical frame: ball\/tip/);
  });
});

async function archive(source: IAutoMoviePhysicsCache): Promise<Uint8Array<ArrayBuffer>> {
  const result: Awaited<ReturnType<typeof encodePhysicalPlayback>> = await encodePhysicalPlayback(source, 1_000_000);
  assert.ok(result.success);
  return result.value;
}

function refused(
  result: Awaited<ReturnType<typeof encodePhysicalPlayback>>,
  kind: IAutoMoviePhysicalPlaybackError["kind"],
  reason: RegExp,
): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.kind, kind);
  assert.match(result.errors[0]!.reason, reason);
}

/** Three frames at 2 Hz: the root moves, the tip holds its first record. */
function cache(): IAutoMoviePhysicsCache {
  function state(x: number, z: number = 0): IAutoMoviePhysicalSegmentState {
    return {
      position: { x, y: 2, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      velocity: { x: 0.5, y: 0, z: 0 },
      angularVelocity: { x: 0, y: 0, z: 0 },
    };
  }
  function refuse(): never {
    throw new Error("Not read by the archive");
  }
  return {
    protocol: AutoMovieEnginePhysicsCache.protocol,
    identity: IDENTITY,
    rate: 2,
    end: 1,
    frames: [0, 1, 2].map((frame: number) => ({
      time: frame / 2,
      bodies: { ball: { root: state(frame), tip: state(-1) } },
    })),
    checkpoints: [],
    controllerCheckpoints: [],
    balanceCheckpoints: [],
    ownership: [
      { body: "ball", bone: "root", time: 0, kind: "dynamic" },
      { body: "ball", bone: "tip", time: 0, kind: "dynamic" },
    ],
    supportWrenches: [],
    recovery: {},
    contacts: [],
    impulses: [],
    at: refuse,
    ownershipAt: refuse,
  };
}

const IDENTITY: string = "sha256:" + "0".repeat(64);
