import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieQuaternion, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";

import { checkSupportTransferDock } from "./checkSupportTransferDock";

/** A support rectangle and its prop's motion. */
type Endpoint = Parameters<typeof checkSupportTransferDock>[0];

describe("checkSupportTransferDock", () => {
  const up: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
  const tilt: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(5);
  let reads: number = 0;
  /** A level half-metre rectangle at `at`, moved by `move` over the transfer. */
  const endpoint = (
    axis: "from" | "to",
    at: IAutoMovieVector3,
    move: (seconds: number) => IAutoMovieVector3,
    rotation: IAutoMovieQuaternion = up,
    rests: boolean = false,
  ): Endpoint => ({
    axis,
    frame: (seconds: number): IAutoMovieRigidTransform => {
      ++reads;
      const by: IAutoMovieVector3 = move(seconds);
      return { position: { x: at.x + by.x, y: at.y + by.y, z: at.z + by.z }, rotation };
    },
    propFrame: { position: at, rotation },
    rests,
    origin: at,
    rotation,
    x: 0.25,
    z: 0.25,
  });
  const still = (): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 });
  const sliding =
    (rate: number) =>
    (seconds: number): IAutoMovieVector3 => ({ x: rate * seconds, y: 0, z: 0 });
  const platform: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const deck: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
  /** The verdict over a one-second transfer: the refused axis and value, and the frames read. */
  const verdict = (from: Endpoint, to: Endpoint, coMoving: boolean): unknown[] => {
    reads = 0;
    const result: ReturnType<typeof checkSupportTransferDock> = checkSupportTransferDock(from, to, 0, 1, coMoving);
    if (result.success) return ["admitted", reads];
    assert.equal(result.errors.length, 1);
    const error: IAutoMovieMotionError = result.errors[0]!;
    assert.equal(error.location?.filmTime, error.value);
    return [error.axis, error.value, reads];
  };
  const axis = (from: Endpoint, to: Endpoint, coMoving: boolean): unknown => verdict(from, to, coMoving)[0];

  test("admits still supports in both docking modes", () => {
    for (const coMoving of [false, true])
      assert.equal(axis(endpoint("from", platform, still), endpoint("to", deck, still), coMoving), "admitted");
  });

  test("admits supports moving together only when docking co-moving, refusing the origin when stationary", () => {
    assert.equal(axis(endpoint("from", platform, sliding(1)), endpoint("to", deck, sliding(1)), true), "admitted");
    assert.equal(axis(endpoint("from", platform, sliding(1)), endpoint("to", deck, sliding(1)), false), "from");
  });

  test("refuses a destination drifting past a planted foot's slip or tilted past a rigid contact's lift", () => {
    // 6 mm/s against 5 mm of slip by the trailing touchdown.
    assert.equal(axis(endpoint("from", platform, sliding(1)), endpoint("to", deck, sliding(1.006)), true), "to");
    // Five degrees lifts a 0.25 m half-width corner about 22 mm, past 2 mm.
    assert.equal(axis(endpoint("from", platform, still), endpoint("to", deck, still, tilt), false), "to");
  });

  test("reads no frame for supports certified at rest, with the sampled verdict and refused second", () => {
    const same = (a: readonly unknown[], b: readonly unknown[]): void => {
      assert.ok(Object.is(a[0], b[0]) && Object.is(a[1], b[1]), `${a} against ${b}`);
    };
    for (const coMoving of [false, true]) {
      assert.deepEqual(
        verdict(endpoint("from", platform, still, up, true), endpoint("to", deck, still, up, true), coMoving),
        ["admitted", 0],
      );
      same(
        verdict(endpoint("from", platform, still, up, true), endpoint("to", deck, still, tilt, true), coMoving),
        verdict(endpoint("from", platform, still), endpoint("to", deck, still, tilt), coMoving),
      );
    }
    same(
      verdict(endpoint("from", platform, still, up, true), endpoint("to", deck, sliding(0.006)), false),
      verdict(endpoint("from", platform, still), endpoint("to", deck, sliding(0.006)), false),
    );
  });
});
