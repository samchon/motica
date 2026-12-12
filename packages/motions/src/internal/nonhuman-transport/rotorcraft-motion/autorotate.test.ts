import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionEntityPlan } from "@automovie/interface";
import type { AutoMovieMotionRotorcraft } from "../../../entity/AutoMovieMotionRotorcraft";
import { fixtureEntities } from "../../test/motions/fixtureEntities";
import { autorotate as rotorcraftAutorotate } from "./autorotate";

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/**
 * Bind a helicopter's prepared autorotation keys and blade travel to its rig.
 *
 * Scenarios:
 *
 * 1. A shot beginning at second 12 keeps its four authored cues, sampled body
 *    positions and accumulated travel on that same clock.
 * 2. The terminal pose holds, and a backward seek replays the earlier pose.
 * 3. A fixed joint or an entry on the flare marker reports its exact refusal.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Identifies the film cues, named blade travel, endpoint hold, replay and refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the template's public plan and refusal results.
 * @evidence contracts/development/testing.md#independent-expectations Reads the authored positions at the cue seconds and checks signed blade travel against the area under the keyed speeds.
 */
describe("entity rotorcraft autorotation", () => {
  test("bind a helicopter's prepared autorotation keys and blade travel to its rig", () => {
    const props: AutoMovieMotionRotorcraft.IAutorotation<"frame" | "spindle"> = {
      entity: fixtureEntities.turntable(),
      rotor: "spindle",
      descent: {
        position: { x: 0, y: 11, z: 2 },
        velocity: { x: 2, y: -1, z: 0 },
        time: 12,
        ground: 6,
        heading: 90,
        pitch: 0,
        speed: 3,
        spin: "clockwise",
        flare: 2,
        sink: 1,
        keys: [
          {
            time: 14,
            position: { x: 4, y: 8, z: 2 },
            velocity: { x: 2, y: -2, z: 0 },
            pitch: -20,
            speed: 5,
          },
          {
            time: 15,
            position: { x: 5.5, y: 6.5, z: 2 },
            velocity: { x: 1, y: -1, z: 0 },
            pitch: -8,
            speed: 7,
          },
          {
            time: 16,
            position: { x: 6, y: 6, z: 2 },
            velocity: { x: 0, y: -0.25, z: 0 },
            pitch: 0,
            speed: 1,
          },
        ],
      },
    };
    const result = rotorcraftAutorotate(props);
    if (!result.success) throw new Error(result.errors[0]?.fix);
    assert.ok(result.value !== null);
    const plan = result.value;
    equals<IAutoMovieMotionEntityPlan.IInstant[]>(
      "the body's cues and authored blade keys share a film clock",
      plan.instants,
      [
        { name: "entry", time: 12 },
        { name: "flare", time: 14 },
        { name: "cushion", time: 15 },
        { name: "touchdown", time: 16 },
      ],
    );
    predicate(
      "the clock keeps the entry and touchdown as its bounds",
      plan.entity === props.entity && plan.start === 12 && plan.end === 16,
    );
    const radiansToDegrees = 180 / Math.PI;
    const [flare, cushion, touchdown] = props.descent.keys;
    for (const { time, position, radians } of [
      { ...touchdown, time: 18, radians: 18 },
      { ...flare, radians: 8 },
      { ...cushion, radians: 14 },
      { ...touchdown, radians: 18 },
      { ...flare, radians: 8 },
    ]) {
      const pose = plan.pose(time);
      predicate(
        `body and signed main rotor at ${time} s`,
        vclose(pose.root.position, position, 1e-10) &&
          nclose(pose.travels.spindle!, -radians * radiansToDegrees, 1e-9),
      );
    }
    predicate(
      "touchdown retains incoming velocity and holds afterwards",
      vclose(plan.rate(16)!.velocity, touchdown.velocity, 1e-10) &&
        vclose(plan.rate(18)!.velocity, { x: 0, y: 0, z: 0 }, 1e-10),
    );

    const fixed = rotorcraftAutorotate({
      ...props,
      rotor: "frame",
    });
    const low = rotorcraftAutorotate({
      ...props,
      descent: { ...props.descent, position: flare.position },
    });
    predicate(
      "a fixed link refuses the rotor binding",
      !fixed.success && fixed.errors[0]?.cause === "rotorBinding" && fixed.errors[0].axis === "rotor" &&
        fixed.value !== null && vclose(fixed.value.pose(cushion.time).root.position, cushion.position) &&
        fixed.value.pose(cushion.time).travels.spindle === undefined,
    );
    predicate(
      "the entry height refusal keeps its original axis and value",
      !low.success && low.errors[0]?.cause === "height" && low.errors[0].axis === "position.y" &&
        low.errors[0].value === 8 && low.errors[0].location?.filmTime === low.value?.start &&
        low.value !== null && vclose(low.value.pose(16).root.position, flare.position),
    );
  });
});
