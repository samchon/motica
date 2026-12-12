import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanWalkFacingYaw, IAutoMovieVector3 } from "@automovie/interface";
import { prepareFaced } from "./prepareFaced";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const CONTEXT: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject"> = { offset: 0, subject: "walker" };

function near(actual: number, expected: number): void {
  assert.ok(Math.abs(actual - expected) <= 1e-9, `${actual} against ${expected}`);
}

test("faces a fixed yaw on the turn nearest the walk's own", (): void => {
  const faced: (point: IAutoMovieVector3, time: number) => number = requireMotionValue(prepareFaced(CONTEXT, { type: "yaw", yaw: 10 }, 350));
  near(faced({ x: 0, y: 0, z: 0 }, 0), 370);
  near(faced({ x: 5, y: 0, z: -3 }, 2), 370);
});

test("faces a world point from each place, unwrapped near the walk's yaw", (): void => {
  const faced: (point: IAutoMovieVector3, time: number) => number = requireMotionValue(prepareFaced(
    CONTEXT,
    { type: "toward", toward: { x: 0, y: 0, z: 0 } },
    170,
  ));
  // Beside a walk yawed 170°: from (0, -1) the point lies ahead, 0°; from
  // (1, 0) at -90°, read on the nearer turn as 270°; from (0, 1) behind, 180°.
  near(faced({ x: 0, y: 0, z: -1 }, 0), 0);
  near(faced({ x: 1, y: 0, z: 0 }, 1), 270);
  near(faced({ x: 0, y: 0, z: 1 }, 2), 180);
});

test("adds the facing's turn to the bearing", (): void => {
  const faced: (point: IAutoMovieVector3, time: number) => number = requireMotionValue(prepareFaced(
    CONTEXT,
    { type: "toward", toward: { x: 0, y: 0, z: 2 }, turn: 90 },
    0,
  ));
  near(faced({ x: 0, y: 0, z: 0 }, 0), 90);
});

test("follows a time-keyed yaw on the nearest turn without overshooting", (): void => {
  const faced: (point: IAutoMovieVector3, time: number) => number = requireMotionValue(prepareFaced(CONTEXT, { type: "yaw", yaw: 350, keys: [{ time: 2, yaw: 10 }] }, 340));
  const point: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  near(faced(point, -1), 350);
  near(faced(point, 1), 360);
  near(faced(point, 2), 370);
  near(faced(point, 3), 370);
});

test("locates nonpositive and nonincreasing heading keys at the authored time", (): void => {
  for (const [times, index] of [[[-1], 0], [[0], 0], [[1, 1], 1], [[2, 1], 1]] as const) {
    const refused: IAutoMovieMotionError = readMotionFinding(
      prepareFaced(CONTEXT, { type: "yaw", yaw: 0, keys: times.map((time: number): IAutoMovieMotionHumanWalkFacingYaw.IKey => ({ time, yaw: 15 })) }, 0),
    );
    assert.deepEqual([refused.kind, refused.axis, refused.value, refused.feasible?.kind],
      ["parameter", `facing.keys[${index}].time`, times[index], "range"]);
  }
});
