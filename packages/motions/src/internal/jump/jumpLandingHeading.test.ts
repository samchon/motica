import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { jumpLandingHeading } from "./jumpLandingHeading";

const floor: IAutoMovieVector3 = { x: 1, y: 0, z: 1 };

test("lands whole rotations upright and adds the remaining yaw on the floor", (): void => {
  assert.equal(
    requireMotionValue(jumpLandingHeading({ to: floor, rotation: { twist: 2 } }, 37)),
    37,
  );
  assert.equal(
    requireMotionValue(jumpLandingHeading({ to: floor, rotation: { twist: 2.25 } }, 37)),
    127,
  );
  assert.equal(
    requireMotionValue(jumpLandingHeading(
      { to: floor, rotation: { somersault: 1, twist: 0.5 } },
      37,
    )),
    217,
  );
  assert.equal(
    requireMotionValue(jumpLandingHeading({ to: floor, rotation: { twist: -0.25 } }, 37)),
    -53,
  );
});

test("locates upright and turned-support landing refusals", (): void => {
  const cases: readonly {
    params: Parameters<typeof jumpLandingHeading>[0];
    axis: string;
  }[] = [
    { params: { to: floor, rotation: { somersault: 0.5 } }, axis: "turns" },
    { params: { to: { ...floor, y: 0.3 }, rotation: { twist: 0.25 } }, axis: "to" },
    { params: { to: floor, on: "box", rotation: { twist: 0.25 } }, axis: "on" },
  ];
  for (const { params, axis } of cases) {
    const result: IAutoMovieResult<number, IAutoMovieMotionError, null> =
      jumpLandingHeading(params, 37, { subject: "tia", offset: 2 });
    const finding: IAutoMovieMotionError = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(finding.axis, axis);
    assert.deepEqual(finding.location, { subject: "tia", filmTime: 2 });
  }
});
