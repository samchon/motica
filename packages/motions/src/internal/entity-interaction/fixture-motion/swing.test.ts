import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionEntityPlan, IAutoMovieMotionFixture } from "@automovie/interface";

import { fixtureEntities } from "../../test/motions/fixtureEntities";
import { swing } from "./swing";

describe("swing", () => {
  test("turns every half period after the epoch, one increment wider per pumped half swing", () => {
    const plan = run(props());
    assert.equal(plan.instants.length, 6);
    for (const [i, { name, time }] of plan.instants.entries()) {
      assert.equal(name, `turn${i + 1}`);
      assert.ok(Math.abs(time - (1 + (i + 1) * HALF)) < 1e-12, name);
      assert.ok(Math.abs(plan.pose(time).travels.hanger! - TURNS[i]!) < 1e-9, name);
    }
    assert.equal(plan.start, 1);
    assert.ok(Math.abs(plan.end - (1 + 6 * HALF)) < 1e-12);
    assert.ok(Math.abs(plan.cycles[0]!.period(2) - 2 * HALF) < 1e-12);
  });

  test("stands still at each inner turning point", () => {
    const plan = run(props());
    const h: number = 1e-4;
    for (const { name, time } of plan.instants.slice(0, -1)) {
      const rate: number =
        (plan.pose(time + h).travels.hanger! - plan.pose(time - h).travels.hanger!) / (2 * h);
      assert.ok(Math.abs(rate) < 1e-3, `${name}: ${rate}`);
    }
  });

  test("holds the release angle before the epoch and the last turn after the end", () => {
    const plan = run(props());
    assert.equal(plan.pose(0).travels.hanger, 20);
    assert.ok(Math.abs(plan.pose(plan.end + 5).travels.hanger! - 32) < 1e-9);
  });

  test("retains the installed swing when float precision collapses its clock", () => {
    const epoch = 2 ** 60;
    const input = { ...props(), epoch };
    const planned = swing(input);
    assert.ok(!planned.success);
    assert.deepEqual(planned.value.pose(epoch).root, input.placement);
    assert.deepEqual(planned.value.cycles, []);
    assert.deepEqual(planned.value.instants, []);
    const finding = planned.errors[0];
    assert.ok(finding?.source?.domain === "constraint");
    assert.equal(finding.source.axis, "end");
    assert.equal(finding.source.value, epoch);
  });

  test("refuses an empty pendulum, a start past 60 degrees, an increment of 15 degrees, more pumps than half swings and a fixed hanger", () => {
    for (const [change, axis, minimum, maximum] of [
      [{ length: 0 }, "length", 0, null],
      [{ start: -60 }, "start", -60, 60],
      [{ increment: 15 }, "increment", 0, 15],
      [{ pumps: 7 }, "pumps", 0, 6],
    ] as const) {
      const refused = swing({ ...props(), ...change });
      assert.equal(refused.success, false, axis);
      if (refused.success) continue;
      assert.equal(refused.errors[0]?.axis, axis);
      assert.deepEqual(
        refused.errors[0]?.feasible?.kind === "range" ? [refused.errors[0]?.feasible.minimum, refused.errors[0]?.feasible.maximum] : null,
        [minimum, maximum],
      );
    }
    const fixed = swing({ ...props(), hanger: "frame" });
    assert.equal(fixed.success, false);
    if (!fixed.success) assert.equal(fixed.errors[0]?.axis, "hanger");
  });
});

type Link = "frame" | "hanger";

const LENGTH: number = 2;
/** Half a small-angle period of a 2 m pendulum. */
const HALF: number = Math.PI * Math.sqrt(LENGTH / AutoMovieEngineGravity.STANDARD);
/** The turning angles of four 3-degree pumps from 20 degrees, then two free half swings. */
const TURNS: readonly number[] = [-23, 26, -29, 32, -32, 32];

/** A 2 m seat released at 20 degrees at 1 s, pumped 3 degrees over the first four of six half swings. */
function props(): IAutoMovieMotionFixture.ISwingProps<Link> {
  return {
    entity: fixtureEntities.swing(),
    placement: fixtureEntities.ORIGIN,
    hanger: "hanger",
    length: LENGTH,
    start: 20,
    epoch: 1,
    halves: 6,
    pumps: 4,
    increment: 3,
  };
}

/** The admitted swing. */
function run(input: IAutoMovieMotionFixture.ISwingProps<Link>): IAutoMovieMotionEntityPlan<Link> {
  const result = swing(input);
  if (!result.success) assert.fail(result.errors.map(({ reason }) => reason).join("\n"));
  return result.value;
}
