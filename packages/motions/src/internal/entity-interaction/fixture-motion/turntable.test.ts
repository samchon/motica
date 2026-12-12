import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionEntityPlan, IAutoMovieMotionFixture } from "@automovie/interface";

import { fixtureEntities } from "../../test/motions/fixtureEntities";
import { turntable } from "./turntable";

describe("turntable", () => {
  test("follows the push until release, then coasts at the released angle and rate", () => {
    const plan = run(props());
    for (const [seconds, degrees] of [
      [23, 616],
      [1, 0],
      [3, 16],
      [4, 46],
    ] as const)
      assert.ok(Math.abs(plan.pose(seconds).travels.spindle! - degrees) < 1e-12, `${seconds} s`);
    assert.deepEqual(plan.instants, [
      { name: "push", time: 2 },
      { name: "release", time: 3 },
    ]);
  });

  test("holds the pushed angle when released as the push ends at rest", () => {
    const plan = run({ ...props(), release: 4 });
    for (const seconds of [4, 9])
      assert.ok(Math.abs(plan.pose(seconds).travels.spindle! - 32) < 1e-12, `${seconds} s`);
  });

  test("refuses a release outside the push and a spindle with stops", () => {
    for (const release of [1.9, 4.1]) {
      const refused = turntable({ ...props(), release });
      assert.equal(refused.success, false, `${release} s`);
      if (refused.success) continue;
      assert.equal(refused.errors[0]?.axis, "release");
      assert.deepEqual(
        refused.errors[0]?.feasible?.kind === "range" ? [refused.errors[0]?.feasible.minimum, refused.errors[0]?.feasible.maximum] : null,
        [2, 4],
      );
    }
    const stopped = turntable({ ...props(), entity: fixtureEntities.door(), spindle: "leaf" });
    assert.equal(stopped.success, false);
    if (!stopped.success) assert.equal(stopped.errors[0]?.axis, "spindle");
  });
});

type Link = "frame" | "spindle";

/** A disc pushed 0 to 32 degrees by minimum jerk over 2 to 4 s and let go at 3 s. */
function props(): IAutoMovieMotionFixture.ITurntableProps<Link> {
  return {
    entity: fixtureEntities.turntable(),
    placement: fixtureEntities.ORIGIN,
    spindle: "spindle",
    push: { type: "minimum-jerk", from: 0, to: 32, start: 2, end: 4 },
    release: 3,
  };
}

/** The admitted turntable. */
function run(input: IAutoMovieMotionFixture.ITurntableProps<Link>): IAutoMovieMotionEntityPlan<Link> {
  const result = turntable(input);
  if (!result.success) assert.fail(result.errors.map(({ reason }) => reason).join("\n"));
  return result.value;
}
