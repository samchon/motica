import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  AutoMovieEngineMotionConveyor,
  AutoMovieEngineQuaternion,
} from "../index";
import {
  type IAutoMovieMotionConveyor,
  type IAutoMovieTransform,
  type IAutoMovieVector3,
} from "@automovie/interface";

describe("AutoMovieEngineMotionConveyor.prepare", (): void => {
  /*
   * An admitted conveyor.
   */
  function prepared(
    props: IAutoMovieMotionConveyor.IProps,
  ): IAutoMovieMotionConveyor.IPrepared {
    const result: IAutoMovieMotionConveyor.IResult =
      AutoMovieEngineMotionConveyor.prepare(props);
    if (result.success === false) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  /**
   * `AutoMovieEngineMotionConveyor.prepare` carries band points around a closed
   * path at loop station `(station + travel(t)) mod length`.
   *
   * Scenarios:
   *
   * 1. A 22 m rectangular loop run at 0.5 m/s carries the point of station 0 to
   *    station 2 after 4 s, wraps station 21 to station 1, and runs back past
   *    station 0 under a negative travel.
   * 2. Level links keep the identity rotation; tangent links about `+X` keep
   *    identity along `+Z` and turn `+Z` onto `+Y` up the riser, with their up
   *    toward `−Z`.
   * 3. Links spaced `length / n` apart stay that far apart along the loop at every
   *    second. The outgoing tangent owns a corner with repeated vertices.
   * 4. Reads are a pure function of time: shuffled and repeated reads agree bitwise.
   * 5. A path of one vertex and a path with no length are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the station law, wrap-around both ways, level and tangent orientation, spacing, zero-length segments, determinism and refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `prepare` on literal loops and travels and reads its frames directly.
   * @evidence contracts/development/testing.md#independent-expectations Expected positions are worked by hand along the literal rectangle, the tangent rotation from its basis, and spacing from the loop's arc length.
   */
  test("carries band points around a closed loop", (): void => {
    const rectangle: IAutoMovieVector3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 10 },
      { x: 0, y: 1, z: 10 },
      { x: 0, y: 1, z: 0 },
    ];
    let readsOfTravel: number = 0;
    const level: IAutoMovieMotionConveyor.IPrepared = prepared({
      path: rectangle,
      travel: (t: number): number => {
        ++readsOfTravel;
        return 0.5 * t;
      },
      orientation: { type: "level" },
    });

    // 1. Stations and wrap-around.
    assert.ok(nclose(level.length, 22, 1e-12), "the loop's length");
    for (const [name, station, t, expected] of [
      ["station 0 after 4 s", 0, 4, { x: 0, y: 0, z: 2 }],
      ["station 21 wraps to 1", 21, 4, { x: 0, y: 0, z: 1 }],
      ["station 9.5 climbs the riser", 9.5, 2, { x: 0, y: 0.5, z: 10 }],
      ["station 0 runs back", 0, -4, { x: 0, y: 1, z: 1 }],
    ] as const)
      assert.ok(
        vclose(level.frame(station)(t).translation, expected, 1e-12),
        name,
      );
    assert.equal(readsOfTravel, 4, "one travel lookup per read");

    // 2. Orientation.
    assert.ok(
      qclose(level.frame(10.5)(0).rotation, { x: 0, y: 0, z: 0, w: 1 }, 1e-15),
      "level links keep the identity",
    );
    const tangent: IAutoMovieMotionConveyor.IPrepared = prepared({
      path: rectangle,
      travel: (t: number): number => 0.5 * t,
      orientation: { type: "tangent", axis: { x: 1, y: 0, z: 0 } },
    });
    const riser: IAutoMovieTransform = tangent.frame(10.5)(0);
    assert.ok(
      qclose(tangent.frame(3)(0).rotation, { x: 0, y: 0, z: 0, w: 1 }, 1e-12),
      "tangent links along +Z keep the identity",
    );
    assert.ok(
      vclose(
        AutoMovieEngineQuaternion.rotateVector(riser.rotation, {
          x: 0,
          y: 0,
          z: 1,
        }),
        { x: 0, y: 1, z: 0 },
        1e-12,
      ) &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(riser.rotation, {
            x: 0,
            y: 1,
            z: 0,
          }),
          { x: 0, y: 0, z: -1 },
          1e-12,
        ),
      "tangent links turn up the riser",
    );

    // 3. Spacing, with a zero-length segment in the path.
    const repeated: IAutoMovieMotionConveyor.IPrepared = prepared({
      path: [
        rectangle[0]!,
        rectangle[1]!,
        rectangle[1]!,
        rectangle[2]!,
        rectangle[3]!,
      ],
      travel: (t: number): number => 0.5 * t,
      orientation: { type: "tangent", axis: { x: 1, y: 0, z: 0 } },
    });
    const turn: IAutoMovieTransform = repeated.frame(10)(0);
    assert.ok(
      vclose(turn.translation, { x: 0, y: 0, z: 10 }, 0) &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(turn.rotation, {
            x: 0,
            y: 0,
            z: 1,
          }),
          { x: 0, y: 1, z: 0 },
          1e-12,
        ),
      "a repeated corner faces along the outgoing riser at the exact station",
    );
    assert.ok(
      qclose(
        repeated.frame(10 - 2 ** -49)(0).rotation,
        { x: 0, y: 0, z: 0, w: 1 },
        1e-12,
      ),
      "the representable station before a repeated corner stays on the approach",
    );
    const first: (t: number) => IAutoMovieTransform = repeated.frame(8);
    const second: (t: number) => IAutoMovieTransform = repeated.frame(10);
    assert.ok(
      vclose(first(2).translation, { x: 0, y: 0, z: 9 }, 1e-12) &&
        vclose(second(2).translation, { x: 0, y: 1, z: 10 }, 1e-12) &&
        vclose(first(4).translation, { x: 0, y: 0, z: 10 }, 1e-12) &&
        vclose(second(4).translation, { x: 0, y: 1, z: 9 }, 1e-12),
      "the two-metre spacing crosses the riser with one metre on either side",
    );

    // 4. Read order.
    const reads: number[] = Array.from(
      { length: 50 },
      (_: unknown, i: number): number => i * 0.37,
    );
    const frame: (t: number) => IAutoMovieTransform = tangent.frame(4.2);
    const sequential: IAutoMovieTransform[] = reads.map(frame);
    assert.ok(
      reads
      .map((_: number, i: number): number => (i * 31) % reads.length)
      .concat([3, 3])
      .every(
        (i: number): boolean => {
          const repeated: IAutoMovieTransform = frame(reads[i]!);
          const original: IAutoMovieTransform = sequential[i]!;
          return (
            vclose(repeated.translation, original.translation, 0) &&
            qclose(repeated.rotation, original.rotation, 1e-15)
          );
        },
      ),
      "shuffled and repeated reads agree bitwise",
    );

    // 5. Refusals.
    assert.ok(
      AutoMovieEngineMotionConveyor.prepare({
        path: [{ x: 0, y: 0, z: 0 }],
        travel: (): number => 0,
        orientation: { type: "level" },
      }).success === false &&
        AutoMovieEngineMotionConveyor.prepare({
          path: [
            { x: 1, y: 0, z: 0 },
            { x: 1, y: 0, z: 0 },
          ],
          travel: (): number => 0,
          orientation: { type: "level" },
        }).success === false,
      "one vertex and no length are refused",
    );
  });
});
