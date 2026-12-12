import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieMotionEntityPlan } from "@automovie/interface";

import { fixtureEntities } from "../../test/motions/fixtureEntities";
import type { AutoMovieMotionFixture } from "../../../entity/AutoMovieMotionFixture";
import { hammock } from "./hammock";

describe("hammock", () => {
  test("turns every half period of the loaded pendulum from the epoch, alternating the start angle", () => {
    const plan = run(props());
    assert.deepEqual(
      plan.instants.map(({ name }) => name),
      ["turn1", "turn2"],
    );
    assert.equal(plan.start, 7);
    for (const [i, { time }] of plan.instants.entries())
      assert.ok(Math.abs(time - (7 + (i + 1) * HALF)) < 1e-12, `turn${i + 1}`);
    assert.ok(Math.abs(plan.end - (7 + 2 * HALF)) < 1e-12);
    assert.ok(Math.abs(plan.cycles[0]!.period(8) - 2 * HALF) < 1e-12);
  });

  test("sways through level at a quarter period and holds the outer turns before and after the plan", () => {
    const plan = run(props());
    for (const [elapsed, angle] of [
      [3 * HALF, 15],
      [HALF, -15],
      [0.5 * HALF, 0],
      [-HALF, 15],
      [2 * HALF, 15],
    ] as const) {
      const travel: number = plan.pose(7 + elapsed).travels.hanger!;
      assert.ok(Math.abs(travel - angle) < 1e-10, `${elapsed} s: ${travel}`);
    }
    const still = run({ ...props(), halves: 0 });
    assert.equal(still.pose(9).travels.hanger, 15);
    assert.deepEqual(still.cycles, []);
  });

  test("keeps the amplitude without pumping", () => {
    const plan = run({ ...props(), start: -12, halves: 5 });
    for (let k: number = 0; k <= 5; ++k)
      assert.ok(Math.abs(Math.abs(plan.pose(7 + k * HALF).travels.hanger!) - 12) < 1e-10, `turn ${k}`);
  });

  test("refuses a start past the small-angle bound, a fractional or negative half count and a fixed cradle", () => {
    for (const [change, axis, minimum, maximum] of [
      [{ start: 15.001 }, "start", -15, 15],
      [{ start: -15.001 }, "start", -15, 15],
      [{ halves: 1.5 }, "halves", 0, null],
      [{ halves: -1 }, "halves", 0, null],
    ] as const) {
      const refused = hammock({ ...props(), ...change });
      assert.equal(refused.success, false, axis);
      if (refused.success) continue;
      assert.equal(refused.errors[0]?.axis, axis);
      assert.deepEqual(
        refused.errors[0]?.feasible?.kind === "range" ? [refused.errors[0]?.feasible.minimum, refused.errors[0]?.feasible.maximum] : null,
        [minimum, maximum],
      );
    }
    const fixed = hammock({ ...props(), hanger: "frame" });
    assert.equal(fixed.success, false);
    if (!fixed.success) assert.equal(fixed.errors[0]?.axis, "hanger");
  });
});

type Link = "frame" | "hanger";

const LENGTH: number = 0.8;
/** Half a small-angle period of a 0.8 m pendulum. */
const HALF: number = Math.PI * Math.sqrt(LENGTH / AutoMovieEngineGravity.STANDARD);

/** A 0.8 m cradle released at 15 degrees at 7 s for two half swings. */
function props(): AutoMovieMotionFixture.IHammock<Link> {
  return {
    entity: fixtureEntities.swing(),
    placement: fixtureEntities.ORIGIN,
    hanger: "hanger",
    length: LENGTH,
    start: 15,
    epoch: 7,
    halves: 2,
  };
}

/** The admitted hammock. */
function run(input: AutoMovieMotionFixture.IHammock<Link>): IAutoMovieMotionEntityPlan<Link> {
  const result = hammock(input);
  if (!result.success) assert.fail(result.errors.map(({ reason }) => reason).join("\n"));
  return result.value;
}
