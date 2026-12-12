import { nclose } from "@automovie/config";
import { requireTrajectoryValue } from "../internal/test/engine/motion/requireTrajectoryValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionCycle,
  IAutoMovieSpeedProfile,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionTrajectory,
} from "../index";

describe("AutoMovieEngineMotionCycle.prepare", (): void => {
  /**
   * Prepared cycles count turns and locate events on their source clock.
   *
   * Scenarios:
   *
   * 1. A 2 Hz cycle from 1 s with offset 0.25 makes 0.25 + 2 (t - 1) turns until its
   *    end at 4 s, then holds; its phase, count, period and `when` follow.
   * 2. On a trapezoid profile (rest to rest, 2 m/s^2 up, 3 m/s^2 down, capped at 4
   *    m/s over 20 m) with one stride row of 1.6 m, the turns are the distance
   *    over 1.6 m at every second.
   * 3. With stride rows 1 m at 0 m/s and 3 m at 4 m/s, `L = 1 + v / 2`, the turns
   *    match the logarithmic integral `(1/a)[(v1 - v0)/c - (L0/c^2) ln((L0 + c
   *    v1)/(L0 + c v0))]` phase by phase.
   * 4. A slope of 1e-12 m per m/s agrees with the constant stride to 1e-9 turns, so
   *    the closed form does not cancel as the slope vanishes.
   * 5. A three-row table is continuous at its middle row while accelerating or
   *    braking, the period is `L(v) / v`, and `when` inverts `turns` to 1e-9 s.
   * 6. A caller's turns give the same phase and count. Reverse reads agree.
   * 7. Invalid frequency, window and stride rows fail during preparation.
   * 8. An empty or held profile preserves its offset and turn limit. A rounded
   *    triangular peak and a trailing hold preserve their first arrival.
   * 9. A moving distance cycle publishes its outgoing period separately from the
   *    half-open window. An empty or stopped profile has no outgoing cadence.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Builds time, distance and caller cycles through the public owner over real speed profiles and reads turns, phase, count, period and `when`; a wrong integral, a cancellation at small slopes, a jump at a table row, a broken inverse or an order-dependent read is caught.
   * @evidence contracts/development/testing.md#independent-expectations Constant strides give distance over stride exactly; the affine case uses the textbook logarithmic antiderivative evaluated directly at well-conditioned slopes, independent of the code's cancellation-free form; continuity and inversion are properties of any correct clock.
   * @evidence contracts/development/common.md#meaningful-documentation Names the clocks, profiles and tables and the closed form each is checked against.
   */
  test("prepared cycles count turns and locate events on their source clock", (): void => {
    const findings: string[] = [];
    function close(a: number, b: number, eps: number, what: string): void {
      if (!nclose(a, b, eps)) findings.push(`${what}: ${a}, not ${b}`);
    }

    // 1. A time cycle.
    const timeCycle = AutoMovieEngineMotionCycle.prepareFromTime({
        name: "flap",
        start: 1,
        end: 4,
        frequency: 2,
        offset: 0.25,
      });
    assert.ok(timeCycle.success);
    const flap = timeCycle.value;
    close(flap.turns(0), 0.25, 0, "time cycle before its start");
    close(flap.turns(2.3), 0.25 + 2 * 1.3, 1e-15, "time cycle turns");
    close(flap.phase(2.3), 0.85, 1e-12, "time cycle phase");
    close(flap.count(2.3), 2, 0, "time cycle count");
    close(flap.turns(9), 6.25, 0, "time cycle holds after its end");
    close(flap.period(2), 0.5, 0, "time cycle period");
    assert.ok(flap.period(0.9) === Infinity &&
        flap.period(1) === 0.5 &&
        flap.period(4) === Infinity &&
        flap.when(0.25) === 1 &&
        flap.when(6.25) === 4, "a time cycle turns only on its half-open window");
    close(flap.when(3.25), 2.5, 1e-15, "time cycle inverse");
    if (flap.when(7) !== Infinity) findings.push("unreached turns have a second");

    // 2. A constant stride on a trapezoid.
    const profile: IAutoMovieSpeedProfile.IProfile =
      requireTrajectoryValue(AutoMovieEngineMotionTrajectory.speedProfile({
        start: 0.5,
        speed: 0,
        acceleration: 2,
        deceleration: 3,
        stretches: [{ kind: "distance", length: 20, speed: 0, cap: 4 }],
      }));
    const steady: IAutoMovieMotionCycle.IPlanned =
      distanceClock({
        name: "stride",
        profile,
        strides: [{ speed: 1, length: 1.6 }],
      });
    const cruise: number = 10 / 3;
    for (const t of [0.75, 2.5, 3.5, 2.5 + cruise, 6.5, profile.end + 1]) {
      const elapsed: number = t - 0.5;
      const braking: number = Math.min(4 / 3, Math.max(0, elapsed - 2 - cruise));
      const distance: number =
        Math.min(2, elapsed) ** 2 +
        4 * Math.min(cruise, Math.max(0, elapsed - 2)) +
        4 * braking -
        1.5 * braking ** 2;
      close(steady.turns(t), distance / 1.6, 1e-12, `constant stride at ${t}`);
    }

    // 3. An affine stride against the logarithmic antiderivative.
    const affine: IAutoMovieMotionCycle.IPlanned =
      distanceClock({
        name: "stride",
        profile,
        strides: [
          { speed: 0, length: 1 },
          { speed: 4, length: 3 },
        ],
      });
    function logarithmic(v0: number, v1: number, a: number): number {
      const L0: number = 1;
      const c: number = 0.5;
      return (
        ((v1 - v0) / c -
          (L0 / (c * c)) * Math.log((L0 + c * v1) / (L0 + c * v0))) /
        a
      );
    }
    const rise: number = logarithmic(0, 4, 2);
    const level: number = (4 * cruise) / 3;
    close(affine.turns(2.5), rise, 1e-12, "affine accelerating stride");
    close(affine.turns(2.5 + cruise), rise + level, 1e-12, "affine cruise");
    close(
      affine.turns(2.5 + cruise + 4 / 3),
      rise + level + logarithmic(4, 0, -3),
      1e-12,
      "affine braking stride",
    );

    // 4. A vanishing slope.
    const nearly: IAutoMovieMotionCycle.IPlanned =
      distanceClock({
        name: "stride",
        profile,
        strides: [
          { speed: 0, length: 1.6 },
          { speed: 1, length: 1.6 + 1e-12 },
        ],
      });
    const atFirstSecond: number = 0.25 / 1.6;
    close(nearly.turns(1), atFirstSecond, 1e-12, "vanishing slope");

    // 5. A three-row table: continuity, period and inverse.
    const table: IAutoMovieMotionCycle.IPlanned =
      distanceClock({
        name: "stride",
        profile,
        strides: [
          { speed: 0.5, length: 0.8 },
          { speed: 2, length: 1.5 },
          { speed: 3.5, length: 3 },
        ],
        offset: 0.5,
      });
    // Speed reaches 2 m/s one second after departure and 2/3 s before stopping.
    for (const crossing of [0.5 + 1, profile.end - 2 / 3]) {
      const left: number = table.turns(crossing - 1e-9);
      const right: number = table.turns(crossing + 1e-9);
      if (!(right >= left) || right - left > 2e-9 * (2 / 1.5) * 1.01)
        findings.push(`the table jumps at its middle row: ${left} to ${right}`);
      close(table.period(crossing), 1.5 / 2, 1e-12, "period at the middle row");
      close(
        table.when(table.turns(crossing)),
        crossing,
        1e-9,
        "inverse at the middle row",
      );
    }
    if (table.period(0.5) !== Infinity)
      findings.push("a stride at rest has a period");
    // Before the first row the stride is 0.8 m, and acceleration is 2 m/s².
    close(table.when(0.5 + 0.2 ** 2 / 0.8), 0.7, 1e-12, "inverse below table");
    close(table.count(profile.end), 8, 0, "count");

    // 6. Caller turns.
    const crank: IAutoMovieMotionCycle.IPlanned =
      AutoMovieEngineMotionCycle.prepareFromTurns({
        name: "crank",
        offset: 0.75,
        turns: (t: number): number => 0.75 + Math.max(0, t) * 1.5,
        period: (): number => 1 / 1.5,
        when: (turns: number): number => Math.max(0, turns - 0.75) / 1.5,
      });
    close(crank.phase(1), 0.25, 1e-15, "caller phase");
    close(crank.count(1), 2, 0, "caller count");
    close(crank.count(0), 0, 0, "caller count at start");

    // 7. Determinism and refusals.
    const times: number[] = [3.1, 0.7, 5.5, 1.9, 2.4];
    const initial: number[] = times.map(table.turns);
    assert.ok([...times]
        .reverse()
        .every((t: number, i: number): boolean =>
          Object.is(table.turns(t), initial[initial.length - 1 - i]),
        ), "distance cycles read bit for bit in any order");
    const zero = AutoMovieEngineMotionCycle.prepareFromTime({ name: "x", start: 0, frequency: 0 });
    const emptyWindow = AutoMovieEngineMotionCycle.prepareFromTime({ name: "x", start: 1, end: 1, frequency: 2 });
    assert.ok(!zero.success && zero.value === null && !emptyWindow.success && emptyWindow.value === null,
      "invalid time cycle inputs fail during preparation");
    assert.match(zero.errors[0]!.reason, /frequency 0/);
    assert.match(emptyWindow.errors[0]!.reason, /does not follow the start/);
    const bad: ReadonlyArray<{
      strides: readonly IAutoMovieMotionCycle.IStride[];
      message: string;
    }> = [
      { strides: [], message: "stride table is empty" },
      { strides: [{ speed: -1, length: 2 }], message: "speed of at least 0" },
      { strides: [{ speed: 1, length: 0 }], message: "positive length" },
      {
        strides: [
          { speed: 2, length: 1 },
          { speed: 1, length: 1 },
        ],
        message: "row 1's speed does not increase",
      },
    ];
    for (const { strides, message } of bad) {
      const result = AutoMovieEngineMotionCycle.prepareFromDistance({ name: "x", profile, strides });
      assert.ok(!result.success && result.value === null);
      assert.ok(result.errors[0]?.reason.includes(message), message);
    }

    const triangle: IAutoMovieSpeedProfile.IProfile =
      requireTrajectoryValue(AutoMovieEngineMotionTrajectory.speedProfile({
        start: 0,
        speed: 0,
        acceleration: 2,
        deceleration: 2,
        stretches: [{ kind: "distance", length: 1, speed: 0, cap: 2 }],
      }));
    const peak: number = triangle.phases[0]!.end;
    const triangleClock: IAutoMovieMotionCycle.IPlanned =
      distanceClock({
        name: "triangle",
        profile: triangle,
        strides: [{ speed: 0, length: 1.6 }],
      });
    const midpointTurns: number = 0.5 / 1.6;
    close(triangleClock.turns(peak), midpointTurns, 1e-12, "triangle peak turns");
    close(
      triangleClock.when(midpointTurns),
      Math.SQRT1_2,
      1e-12,
      "triangle peak time",
    );

    const held: IAutoMovieMotionCycle.IPlannedDistance =
      distanceClock({
        name: "held",
        profile: requireTrajectoryValue(AutoMovieEngineMotionTrajectory.speedProfile({
          start: 2,
          speed: 1,
          deceleration: 1,
          stretches: [
            { kind: "seconds", duration: 2, speed: 0 },
            { kind: "seconds", duration: 1, speed: 0 },
          ],
        })),
        strides: [{ speed: 0, length: 5 }],
        offset: 0.9,
      });
    close(held.turns(5), 1.1, 1e-15, "trailing hold turns");
    close(held.when(1.1), 4, 0, "first arrival at the trailing hold");
    assert.equal(held.periodAtEnd(), Infinity, "a stopped profile has no outgoing cadence");
    const moving: IAutoMovieMotionCycle.IPlannedDistance =
      distanceClock({
        name: "moving",
        profile: requireTrajectoryValue(AutoMovieEngineMotionTrajectory.speedProfile({
          start: 2,
          speed: 1,
          stretches: [{ kind: "seconds", duration: 1, speed: 1 }],
        })),
        strides: [{ speed: 0, length: 5 }],
      });
    assert.ok(moving.period(2.5) === 5 &&
        moving.period(3) === Infinity &&
        moving.period(4) === Infinity &&
        moving.turns(4) === 0.2 &&
        moving.periodAtEnd() === 5, "cycle periods stop at the window end even with a nonzero terminal speed");
    const empty: IAutoMovieMotionCycle.IPlannedDistance =
      distanceClock({
        name: "empty",
        profile: requireTrajectoryValue(AutoMovieEngineMotionTrajectory.speedProfile({
          start: 2,
          speed: 1,
          stretches: [],
        })),
        strides: [{ speed: 0, length: 5 }],
        offset: 0.9,
      });
    assert.ok(empty.turns(3) === 0.9 &&
        empty.period(2) === Infinity &&
        empty.periodAtEnd() === Infinity &&
        empty.when(0.9) === 2 &&
        empty.when(1) === Infinity, "an empty profile holds even with a nonzero profile speed");

    assert.deepEqual(findings, [], "cycles match their closed forms");
  });
});

describe("AutoMovieEngineMotionCycle.metachronal", (): void => {
  /**
   * A metachronal wave times each foot's touchdown from the hind pair forward:
   * pair `i` of `n` lands `(n - 1 - i) lag` into the stride and its right foot
   * `opposition` after its left.
   *
   * Scenarios:
   *
   * 1. Two pairs with lag and opposition of 0.5 give Cheetah's trot.
   *    The offsets come from Cheetah-Software c71c5a138d3e,
   *    `user/MIT_Controller/Controllers/convexMPC/ConvexMPCLocomotion.cpp`.
   * 2. Two pairs with a lag of 0.5 and an opposition of 0.7 give its walk, offsets
   *    (0, 3, 5, 8) / 10 for FR, FL, HR, HL, shifted by its hind left's 0.8.
   * 3. Three pairs with a lag and an opposition of 0.5 and a duty of 0.5 form the
   *    tripod: exactly three feet stand at every sampled share of the stride,
   *    front left, middle right and hind left together.
   * 4. A pair with no foot is skipped in the output only when the other side is
   *    given; a bare pair, no pairs, a duty of 0 or 1 and a lag or opposition of
   *    1 are refused on their axes.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Builds footfalls through the public owner and compares them to published quadruped tables and to the planted count of a tripod; a wrong wave direction, side offset or duty is caught.
   * @evidence contracts/development/testing.md#independent-expectations The quadruped offsets are Cheetah-Software's integer tables over ten segments, and the tripod's three planted feet follow from Wilson 1966.
   * @evidence contracts/development/common.md#meaningful-documentation Names the gaits, the tables and the refusals checked.
   */
  test("a metachronal wave times each foot's touchdown from the hind pair forward", (): void => {
    const findings: string[] = [];
    function footfalls(
      props: AutoMovieEngineMotionCycle.IMetachronal,
    ): IAutoMovieMotionCycle.IFootfall[] {
      const result: ReturnType<typeof AutoMovieEngineMotionCycle.metachronal> =
        AutoMovieEngineMotionCycle.metachronal(props);
      if (result.success === false) {
        findings.push(`refused ${result.errors[0]!.cause} on ${result.errors[0]!.axis}`);
        return [];
      }
      return result.value;
    }
    function expect(
      got: IAutoMovieMotionCycle.IFootfall[],
      expected: readonly (readonly [effector: string, touchdown: number])[],
      duty: number,
      what: string,
    ): void {
      if (got.length !== expected.length)
        findings.push(`${what}: wrong foot count`);
      for (const [index, [effector, touchdown]] of expected.entries()) {
        const foot: IAutoMovieMotionCycle.IFootfall | undefined = got[index];
        if (
          foot?.effector !== effector ||
          !nclose(foot.touchdown, touchdown, 1e-12) ||
          foot.duty !== duty
        )
          findings.push(`${what}: wrong footfall at index ${index}`);
      }
    }

    // 1. Cheetah's trot.
    const quadruped: AutoMovieEngineMotionCycle.IMetachronalPair[] = [
      { left: "FL", right: "FR" },
      { left: "HL", right: "HR" },
    ];
    expect(
      footfalls({ pairs: quadruped, duty: 0.5, lag: 0.5 }),
      [
        ["FL", 0.5],
        ["FR", 0],
        ["HL", 0],
        ["HR", 0.5],
      ],
      0.5,
      "trot",
    );

    // 2. Cheetah's walk, (0, 3, 5, 8) / 10 less 0.8 modulo 1.
    expect(
      footfalls({ pairs: quadruped, duty: 0.5, lag: 0.5, opposition: 0.7 }),
      [
        ["FL", 0.5],
        ["FR", 0.2],
        ["HL", 0],
        ["HR", 0.7],
      ],
      0.5,
      "walk",
    );

    // 3. The hexapod tripod.
    const tripod: IAutoMovieMotionCycle.IFootfall[] = footfalls({
      pairs: [
        { left: "L1", right: "R1" },
        { left: "L2", right: "R2" },
        { left: "L3", right: "R3" },
      ],
      duty: 0.5,
      lag: 0.5,
    });
    expect(
      tripod,
      [
        ["L1", 0],
        ["R1", 0.5],
        ["L2", 0.5],
        ["R2", 0],
        ["L3", 0],
        ["R3", 0.5],
      ],
      0.5,
      "tripod",
    );
    for (const ratio of [0, 0.25, 0.5, 0.75]) {
      const planted: number = tripod.filter(
        (f: IAutoMovieMotionCycle.IFootfall): boolean =>
          (ratio - f.touchdown + 1) % 1 < f.duty,
      ).length;
      if (planted !== 3) findings.push(`tripod at ${ratio}: ${planted} planted`);
    }

    // 4. One-sided pairs and refusals.
    expect(
      footfalls({ pairs: [{ left: "L" }, { right: "R" }], duty: 0.6, lag: 0.25 }),
      [
        ["L", 0.25],
        ["R", 0.5],
      ],
      0.6,
      "one-sided pairs",
    );
    function refused(
      props: AutoMovieEngineMotionCycle.IMetachronal,
      axis: string,
      type: AutoMovieEngineMotionCycle.MetachronalRefusal,
      value: number,
      minimum: number,
      maximum: number | null,
      unit: string,
    ): void {
      const result: ReturnType<typeof AutoMovieEngineMotionCycle.metachronal> =
        AutoMovieEngineMotionCycle.metachronal(props);
      if (
        result.success ||
        result.errors[0]!.axis !== axis ||
        result.errors[0]!.cause !== type ||
        result.errors[0]!.value !== value ||
        result.errors[0]?.feasible?.minimum !== minimum ||
        result.errors[0]?.feasible?.maximum !== maximum ||
        result.errors[0]?.feasible?.unit !== unit
      )
        findings.push(`wrong refusal for ${axis} at ${value}`);
    }
    refused(
      { pairs: [], duty: 0.5, lag: 0.5 },
      "pairs",
      "pairs",
      0,
      1,
      null,
      "pairs",
    );
    refused(
      { pairs: [{ left: "L" }, {}], duty: 0.5, lag: 0.5 },
      "pairs[1]",
      "pairs",
      0,
      1,
      2,
      "feet",
    );
    refused(
      { pairs: quadruped, duty: 0, lag: 0.5 },
      "duty",
      "duty",
      0,
      0,
      1,
      "stride",
    );
    refused(
      { pairs: quadruped, duty: 1, lag: 0.5 },
      "duty",
      "duty",
      1,
      0,
      1,
      "stride",
    );
    refused(
      { pairs: quadruped, duty: 0.5, lag: 1 },
      "lag",
      "lag",
      1,
      0,
      1,
      "stride",
    );
    refused(
      { pairs: quadruped, duty: 0.5, lag: 0.5, opposition: 1 },
      "opposition",
      "lag",
      1,
      0,
      1,
      "stride",
    );

    assert.deepEqual(findings, [], "metachronal findings");
  });
});

function distanceClock(props: IAutoMovieMotionCycle.IDistance) {
  const prepared = AutoMovieEngineMotionCycle.prepareFromDistance(props);
  assert.ok(prepared.success);
  return prepared.value;
}
