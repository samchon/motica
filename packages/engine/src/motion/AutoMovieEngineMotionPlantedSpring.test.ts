import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieEngineMotionPlantedSpring } from "../index";

describe("AutoMovieEngineMotionPlantedSpring.prepare", (): void => {
  /**
   * The planted spring releases at the unloaded chord with the velocity on the
   * same trajectory as the displayed end.
   *
   * Scenarios:
   * 1. A vertical plant loses the energy in Linthorne's Eq. 3. Its first two
   *    fixed steps and last fractional step agree with constant acceleration.
   * 2. Position and velocity agree at the release under shuffled reads and the
   *    strut stops carrying the mass beyond that event.
   * 3. An outward plant and a response that remains loaded past the interval refuse.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the compression, unloading, release and refusal observations.
   * @evidence contracts/development/testing.md#behavioral-verification Exercises the public preparation and time reader from synthetic plant states.
   * @evidence contracts/development/testing.md#independent-expectations Derives each expected state and the final crossing from constant acceleration and the source force and energy equations.
   */
  test("the planted spring releases at the unloaded chord with the velocity on the same trajectory as the displayed end", (): void => {
    const props: AutoMovieEngineMotionPlantedSpring.IProps = {
      radius: { forward: 0, up: 1 },
      velocity: { forward: 0, up: -0.15 },
      mass: 1,
      buckling: 10,
      stiffness: 10000,
      gravity: 0,
      upright: 0,
    };
    const prepared: AutoMovieEngineMotionPlantedSpring.Outcome =
      AutoMovieEngineMotionPlantedSpring.prepare(props);
    assert.ok(prepared.success, "the strut compresses and recoils");
    if (!prepared.success) return;
    const h: number = 0.01;
    const v0: number = -Math.sqrt(0.15 ** 2 - 10 ** 2 / 10000);
    const y1: number = 1 + v0 * h + 5 * h * h;
    const v1: number = v0 + 10 * h;
    const a1: number = 10 + 6 * (1 - y1);
    const y2: number = y1 + v1 * h + 0.5 * a1 * h * h;
    const v2: number = v1 + a1 * h;
    const a2: number = 10 + 6 * (1 - y2);
    const tail: number = (Math.sqrt(v2 * v2 + 2 * a2 * (1 - y2)) - v2) / a2;
    const end: number = 2 * h + tail;
    const { at } = prepared.value;
    assert.ok(nclose(at(0).velocity.up, v0, 1e-12), "the opening rate includes the plant loss");
    assert.ok(nclose(prepared.value.end, end, 1e-12) && tail > 0 && tail < h, "release occurs inside the last step");
    for (const t of [end, h, 2 * h, end, end + h]) {
      const state: AutoMovieEngineMotionPlantedSpring.ISample = at(t);
      const expectedHeight: number = t === h ? y1 : t === 2 * h ? y2 : 1;
      const expectedVelocity: number = t === h
        ? v1
        : t === 2 * h
          ? v2
          : v2 + a2 * tail;
      assert.ok(nclose(state.position.up, expectedHeight, 1e-12) &&
        nclose(state.velocity.up, expectedVelocity, 1e-12) &&
        nclose(state.position.forward, 0, 1e-12), `position and velocity at ${t} s`);
    }

    const outward: AutoMovieEngineMotionPlantedSpring.Outcome = AutoMovieEngineMotionPlantedSpring.prepare(
      {
        ...props,
        velocity: { forward: 0, up: 0.15 },
      },
    );
    assert.ok(!outward.success && outward.value === null, "an outward plant does not load the strut");
    const trapped: AutoMovieEngineMotionPlantedSpring.Outcome = AutoMovieEngineMotionPlantedSpring.prepare(
      {
        ...props,
        velocity: { forward: 0, up: -0.02 },
        buckling: 1,
        gravity: 1.1,
      },
    );
    assert.ok(!trapped.success && trapped.errors[0]?.reason.includes("three seconds"), "a contact which remains loaded is bounded");
    assert.ok(trapped.value !== null && trapped.value.end === 3);
    assert.equal(trapped.value.at(Infinity).time, trapped.value.end);
  });
});
