import { readGeometryRefusal } from "../../test/engine/geometry/readGeometryRefusal";
import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieViewJointedPath, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";


import { prepare } from "./prepare";

void test("prepares lengths, unit directions and a dated straight turn", (): void => {
  assert.deepEqual(
    prepare(
      [
        [0, 0, 0],
        [4, 0, 0],
        [10, 0, 0],
      ],
      [0],
    ),
    {
      success: true,
      value: {
        directions: [
          [1, 0, 0],
          [1, 0, 0],
        ],
        lengths: [4, 6],
        turns: [{ centre: 1, half: 0, angle: 0, axis: [0, 0, 0], setback: 0, start: 4 }],
      },
    },
  );
});

void test("sets a right-angle turn back symmetrically about its centre", (): void => {
  const result: IAutoMovieResult<IAutoMovieViewJointedPath.IPath, IAutoMovieGeometryError, null> = prepare(
    [
      [0, 0, 0],
      [10, 0, 0],
      [10, 10, 0],
    ],
    [1],
  );
  assert.ok(result.success);
  const turn: IAutoMovieViewJointedPath.ITurn = result.value.turns[0]!;
  assert.ok(Math.abs(turn.angle - Math.PI / 2) < 1e-15);
  assert.deepEqual(turn.axis, [0, 0, 1]);
  assert.equal(turn.half, 1);
  assert.ok(turn.setback > 0 && turn.setback < 2);
  assert.equal(turn.start, 10 - turn.setback);
});

void test("refuses a malformed path with its diagnostic", (): void => {
  assert.deepEqual(readGeometryRefusal(prepare([[0, 0, 0]], [])), "1 centres, at least two needed");
  assert.deepEqual(
    readGeometryRefusal(prepare(
      [
        [0, 0, 0],
        [1, 0, 0],
        [2, 0, 0],
      ],
      [],
    )),
    "0 half lengths for 1 interior centres",
  );
  assert.deepEqual(
    readGeometryRefusal(prepare(
      [
        [0, 0, 0],
        [0, 0, 0],
      ],
      [],
    )),
    "centres 0 and 1 have no positive separation without overflow",
  );
  assert.deepEqual(
    readGeometryRefusal(prepare(
      [
        [0, 0, 0],
        [1, 0, 0],
        [0, 0, 0],
      ],
      [1],
    )),
    "segments 0 and 1 are opposite",
  );
  assert.deepEqual(
    readGeometryRefusal(prepare(
      [
        [0, 0, 0],
        [1, 0, 0],
        [1, 1, 0],
      ],
      [0],
    )),
    "half length 0 at centre 1 must be nonnegative, and positive for a nonzero turn",
  );
});

void test("refuses set-backs that overrun a segment", (): void => {
  const result: IAutoMovieResult<IAutoMovieViewJointedPath.IPath, IAutoMovieGeometryError, null> = prepare(
    [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
    ],
    [5],
  );
  if (result.success) assert.fail("an overrun turn is admitted");
  assert.match(readGeometryFailureReason(result), /overrun segment 0 of length 1$/);
});
