import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IWalkTempoClock } from "./IWalkTempoClock";
import type { IWalkTempoStrike } from "./IWalkTempoStrike";
import { walkTempoEntrainment } from "./walkTempoEntrainment";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

const STRIKES: readonly IWalkTempoStrike[] = [
  { time: 1, side: "left" },
  { time: 2, side: "right" },
];
const CONTEXT: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject"> = { offset: 3, subject: "walker" };

function near(actual: number, expected: number, tolerance: number): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} vs ${expected}`);
}

describe("walkTempoEntrainment", () => {
  test("passes both strikes exactly and keeps unit rate outside a shortened, kept or stretched step", () => {
    for (const duration of [0.125, 1, 1.25, 1.999]) {
      const end: number = 1 + duration;
      const clock: IWalkTempoClock = requireMotionValue(walkTempoEntrainment(CONTEXT, STRIKES, [1, end]))!;
      assert.equal(clock.toFilm(1), 1);
      assert.equal(clock.toPlan(1), 1);
      assert.equal(clock.toFilm(2), end);
      assert.equal(clock.toPlan(end), 2);
      assert.equal(clock.toFilm(0.5), 0.5);
      assert.equal(clock.toPlan(0.5), 0.5);
      near(clock.toFilm(2.25), end + 0.25, 1e-14);
      near(clock.toPlan(end + 0.25), 2.25, 1e-14);
    }
  });

  test("matches the integral of the sinusoidal rate inside the step, in shuffled order", () => {
    for (const duration of [0.125, 1, 1.25, 1.999]) {
      const clock: IWalkTempoClock = requireMotionValue(walkTempoEntrainment(CONTEXT, STRIKES, [1, 1 + duration]))!;
      // The rate 1 + A sin²(pi u) integrates to u + (A / 2)(u - sin(2 pi u) / (2 pi)).
      const amplitude: number = 2 * (1 / duration - 1);
      for (const u of [0.73, 0.499, 0.06, 0.5, 0.98, 0.501, 0.73]) {
        const film: number = 1 + u * duration;
        const plan: number =
          1 + duration * (u + (amplitude / 2) * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI)));
        near(clock.toPlan(film), plan, 1e-14);
        near(clock.toFilm(plan), film, 1e-9);
      }
    }
  });

  test("inverts around the almost stationary midpoint of a step just short of twice its plan", () => {
    // At this stretch the centered integral starts with pi² u³ / 3; the linear
    // term and the remainder move it by less than a nanosecond.
    const duration: number = 2 - 2 ** -50;
    const clock: IWalkTempoClock = requireMotionValue(walkTempoEntrainment(CONTEXT, STRIKES, [1, 1 + duration]))!;
    const elapsed: number = 2 ** -45;
    const centered: number = Math.cbrt((3 * elapsed) / (duration * Math.PI ** 2));
    near(clock.toFilm(1.5 + elapsed), 1 + duration * (0.5 + centered), 1e-9);
  });

  test("refuses a step of no time or of twice its planned length", () => {
    for (const end of [1, 3]) {
      const refused: ReturnType<typeof walkTempoEntrainment> = walkTempoEntrainment(CONTEXT, STRIKES, [1, end]);
      assert.equal(refused.success, false);
      assert.deepEqual(refused.errors.map(({ axis, value, location }) => [axis, value, location?.filmTime]), [
        ["cadence.strikes[1]", end - 1, end + 3],
      ]);
      assert.ok(refused.value);
      assert.equal(refused.value.toFilm(2), 2, "the declined interval takes its nominal duration");
    }
  });

  test("keeps the planned step where a strike has no given time", () => {
    const clock: IWalkTempoClock = requireMotionValue(walkTempoEntrainment(CONTEXT, STRIKES, [1]))!;
    assert.equal(clock.toFilm(1.5), 1.5);
    assert.equal(clock.toPlan(2), 2);
  });
});
