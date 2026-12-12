import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSpeedProfile } from "@automovie/interface";

import { prepareMotionSpeedProfile } from "../motion-trajectory/speed-profile/prepareMotionSpeedProfile";
import { requireTrajectoryValue } from "../test/engine/motion/requireTrajectoryValue";
import { cyclePrepareFromDistance } from "./cyclePrepareFromDistance";

// Rest to rest from 0.5 s: 2 m/s^2 up, 3 m/s^2 down, capped at 4 m/s over 20 m.
const profile: IAutoMovieSpeedProfile.IProfile = requireTrajectoryValue(prepareMotionSpeedProfile({
  start: 0.5,
  speed: 0,
  acceleration: 2,
  deceleration: 3,
  stretches: [{ kind: "distance", length: 20, speed: 0, cap: 4 }],
}));
const cruise: number = 10 / 3;

describe("cyclePrepareFromDistance", () => {
  test("turns once per constant stride length of distance", () => {
    const steady = distanceClock({ name: "stride", profile, strides: [{ speed: 1, length: 1.6 }] });
    for (const t of [0.75, 2.5, 3.5, 2.5 + cruise, 6.5, profile.end + 1]) {
      const elapsed: number = t - 0.5;
      const braking: number = Math.min(4 / 3, Math.max(0, elapsed - 2 - cruise));
      const distance: number =
        Math.min(2, elapsed) ** 2 + 4 * Math.min(cruise, Math.max(0, elapsed - 2)) + 4 * braking - 1.5 * braking ** 2;
      assert.ok(nclose(steady.turns(t), distance / 1.6, 1e-12));
    }
  });

  test("integrates an affine stride by the logarithmic antiderivative", () => {
    // L = 1 + v / 2: turns are (1/a)[(v1 - v0)/c - (L0/c^2) ln((L0 + c v1)/(L0 + c v0))].
    const affine = distanceClock({ name: "stride", profile, strides: [{ speed: 0, length: 1 }, { speed: 4, length: 3 }] });
    function logarithmic(v0: number, v1: number, a: number): number {
      return ((v1 - v0) / 0.5 - (1 / 0.25) * Math.log((1 + 0.5 * v1) / (1 + 0.5 * v0))) / a;
    }
    const rise: number = logarithmic(0, 4, 2);
    const level: number = (4 * cruise) / 3;
    assert.ok(nclose(affine.turns(2.5), rise, 1e-12));
    assert.ok(nclose(affine.turns(2.5 + cruise), rise + level, 1e-12));
    assert.ok(nclose(affine.turns(2.5 + cruise + 4 / 3), rise + level + logarithmic(4, 0, -3), 1e-12));
  });

  test("reads the period as L(v) / v and inverts turns to time", () => {
    const table = distanceClock({
      name: "stride",
      profile,
      strides: [{ speed: 0.5, length: 0.8 }, { speed: 2, length: 1.5 }, { speed: 3.5, length: 3 }],
      offset: 0.5,
    });
    // 2 m/s one second after departure and 2/3 s before stopping.
    for (const crossing of [1.5, profile.end - 2 / 3]) {
      assert.ok(nclose(table.period(crossing), 1.5 / 2, 1e-12));
      assert.ok(nclose(table.when(table.turns(crossing)), crossing, 1e-9));
    }
    assert.equal(table.period(0.5), Infinity);
    // Below the first row the stride is 0.8 m: 0.04 m covered at 0.7 s.
    assert.ok(nclose(table.when(0.5 + 0.2 ** 2 / 0.8), 0.7, 1e-12));
    assert.equal(table.when(0.5), profile.start);
    assert.equal(table.when(1e9), Infinity);
  });

  test("keeps the first arrival at a trailing hold and no outgoing cadence when stopped", () => {
    const held = distanceClock({
      name: "held",
      profile: requireTrajectoryValue(prepareMotionSpeedProfile({
        start: 2,
        speed: 1,
        deceleration: 1,
        stretches: [{ kind: "seconds", duration: 2, speed: 0 }, { kind: "seconds", duration: 1, speed: 0 }],
      })),
      strides: [{ speed: 0, length: 5 }],
      offset: 0.9,
    });
    assert.ok(nclose(held.turns(5), 1.1, 1e-15));
    assert.equal(held.when(1.1), 4);
    assert.equal(held.periodAtEnd(), Infinity);
  });

  test("stops the period at the window end but publishes a moving outgoing cadence", () => {
    const moving = distanceClock({
      name: "moving",
      profile: requireTrajectoryValue(prepareMotionSpeedProfile({
        start: 2, speed: 1, stretches: [{ kind: "seconds", duration: 1, speed: 1 }],
      })),
      strides: [{ speed: 0, length: 5 }],
    });
    assert.equal(moving.period(2.5), 5);
    assert.equal(moving.period(3), Infinity);
    assert.equal(moving.turns(4), 0.2);
    assert.equal(moving.periodAtEnd(), 5);
  });
});

function distanceClock(props: Parameters<typeof cyclePrepareFromDistance>[0]) {
  const prepared = cyclePrepareFromDistance(props);
  assert.ok(prepared.success);
  return prepared.value;
}
