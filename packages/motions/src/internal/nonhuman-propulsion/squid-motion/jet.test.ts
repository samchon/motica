import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionFrameSample } from "@automovie/interface";
import type { AutoMovieMotionSquid } from "../../../entity/AutoMovieMotionSquid";
import { jet as squidJet } from "./jet";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/**
 * A squid reverses its thrust while continuing to carry its axial momentum.
 *
 * Scenarios:
 * 1. At the second pulse the fixed attitude and incoming velocity persist,
 *    although the thrust immediately begins braking that velocity.
 * 2. The squid advances through the braking phase, reverses without a speed
 *    jump, coasts backward and carries that speed into the third pulse.
 * 3. The final position holds on both forward and out-of-order reads. A
 *    reversal needs a whole pulse index after zero and within the run.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the reversal cue, carried speed, backward coast and index boundary.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public squid plan at real film seconds, including shared pulse keys and the held endpoint.
 * @evidence contracts/development/testing.md#independent-expectations Unit terminal speed gives the periodic inlet from the existing quadratic momentum balance. Direct integration of tangent speed during braking, hyperbolic speed during thrust and reciprocal speed during gliding gives the positions and rates.
 */
describe("entity aquatic jets reverse", () => {
  test("a squid reverses its thrust while continuing to carry its axial momentum", () => {
    const power: number = Math.log(3) / 2;
    const period: number = power + 1;
    const start: number = 4;
    const props: AutoMovieMotionSquid.IJet = {
      radius: 1,
      depth: 2 * power,
      opening: 1,
      mass: Math.PI,
      density: 1,
      drag: 1,
      period,
      contraction: power / period,
      refill: 0.5 / period,
      closing: 0.5,
      start,
      count: 3,
      origin: { x: 2, y: -1, z: 3 },
      direction: { x: 3, y: 0, z: 0 },
      reverseAt: 1,
    };
    const result: ReturnType<typeof squidJet> =
      squidJet(props);
    if (!result.success) throw new Error(result.errors.map(({ reason }) => reason).join("\n"));
    const plan: typeof result.value = result.value;
    const time: number = start + period;
    const inlet: number = (Math.sqrt(13) - 1) / 6;
    const originalStride: number = 0.909954167269;
    const stop: number = Math.atan(inlet);
    const brake: number = -Math.log(Math.cos(stop));
    const reversePower: number = power - stop;
    const reverseSpeed: number = Math.tanh(reversePower);
    const reverseStroke: number = Math.log(Math.cosh(reversePower));
    const following: number = reverseSpeed / (1 + reverseSpeed);
    const lastPower: number = Math.log(
      Math.cosh(power) + following * Math.sinh(power),
    );
    const lastSpeed: number = (following + 0.5) / (1 + following * 0.5);
    const endX: number = props.origin.x + originalStride + brake - reverseStroke -
      Math.log1p(reverseSpeed) - lastPower - Math.log1p(lastSpeed);
    const epsilon: number = 1e-7;
    const tolerance: number = 1e-10;
    const late: IAutoMovieMotionFrameSample = plan.at(plan.end + 1);
    const coast: IAutoMovieMotionFrameSample = plan.at(time + power + 0.5);
    const before: IAutoMovieMotionFrameSample = plan.at(time - epsilon);
    const turn: IAutoMovieMotionFrameSample = plan.at(time);
    const stopped: IAutoMovieMotionFrameSample = plan.at(time + stop);
    const halfBrake: IAutoMovieMotionFrameSample = plan.at(time + stop / 2);
    const next: IAutoMovieMotionFrameSample = plan.at(start + 2 * period);
    const reverseFrame: IAutoMovieMotionFrameSample = plan.at(time + power);
    predicate(
      "the exact next pulse preserves incoming pose and speed while reversing thrust",
      nclose(turn.transform.position.x, props.origin.x + originalStride, tolerance) &&
        nclose(before.transform.position.x, turn.transform.position.x, epsilon) &&
        nclose(before.velocity.x, turn.velocity.x, epsilon) &&
        vclose(turn.velocity, { x: inlet, y: 0, z: 0 }, tolerance) &&
        vclose(turn.acceleration, { x: -1 - inlet ** 2, y: 0, z: 0 }, tolerance) &&
        qclose(turn.transform.rotation, reverseFrame.transform.rotation),
    );
    predicate(
      "opposing thrust brakes through zero before generating backward travel",
      nclose(halfBrake.velocity.x, Math.tan(stop / 2), tolerance) &&
        nclose(stopped.velocity.x, 0, tolerance) &&
        nclose(stopped.transform.position.x, turn.transform.position.x + brake, tolerance) &&
        nclose(reverseFrame.velocity.x, -reverseSpeed, tolerance) &&
        nclose(reverseFrame.transform.position.x, stopped.transform.position.x - reverseStroke, tolerance) &&
        nclose(coast.velocity.x, -reverseSpeed / (1 + 0.5 * reverseSpeed), tolerance) &&
        nclose(next.velocity.x, -following, tolerance) &&
        nclose(next.acceleration.x, -1 + following ** 2, tolerance),
    );
    predicate(
      "the third pulse carries the reversed speed and the finite endpoint holds",
      vclose(late.transform.position, { ...props.origin, x: endX }, tolerance) &&
        vclose(plan.at(plan.end).transform.position, late.transform.position, tolerance) &&
        vclose(late.velocity, { x: 0, y: 0, z: 0 }, tolerance) &&
        vclose(plan.at(time + power + 0.5).transform.position, coast.transform.position, tolerance) &&
        nclose(plan.instants[3]!.time, time, tolerance) &&
        nclose(plan.closing(time + power), 1, tolerance) &&
        vclose(AutoMovieEngineQuaternion.rotateVector(late.transform.rotation, { x: 0, y: 0, z: 1 }),
          { x: 1, y: 0, z: 0 }, tolerance),
    );
    for (const reverseAt of [0, 1.5, props.count]) {
      const invalid: ReturnType<typeof squidJet> =
        squidJet({ ...props, reverseAt });
      predicate(
        `reversal index ${reverseAt} refuses at its input boundary`,
        !invalid.success && invalid.errors.some(
          ({ cause, axis }) => cause === "turn" && axis === "reverseAt",
        ),
      );
    }
  });
});
