import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeCannon,
  AutoMovieArchetypeSiegeEngine,
} from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import { AutoMovieEngineEntity } from "@automovie/engine";
import type {
  IAutoMovieModel,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionProp,
} from "@automovie/interface";

import { AutoMovieMotionProp } from "./AutoMovieMotionProp";

describe("AutoMovieMotionProp.articulate", () => {
  /** Play one archetype track over the model's own entity at the origin. */
  function play(
    model: IAutoMovieModel,
    track: IAutoMovieMotionProp.ITrack<string>,
  ): IAutoMovieMotionEntityPlan<string> {
    const result:
      IAutoMovieMotionProp.IArticulateResult<string> = AutoMovieMotionProp.articulate<string>(
      {
        entity: AutoMovieEngineEntity.fromModel(model),
        placement: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        tracks: [track],
      },
    );
    if (!result.success) throw new Error(result.errors[0]!.reason);
    return result.value;
  }

  /** The second the plan publishes `launch:arm`. */
  function released(plan: IAutoMovieMotionEntityPlan<string>): number {
    const instant: IAutoMovieMotionEntityPlan.IInstant | undefined =
      plan.instants.find(({ name }) => name === "launch:arm");
    assert.ok(instant !== undefined, "the swing publishes its release");
    return instant.time;
  }

  /**
   * Play a siege engine's swing from the pin's second, so the arm rises from
   * its cocked travel to the release the plan publishes as `launch:arm`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the cocked start, the monotonic swing and the published release instant.
   * @evidence contracts/development/testing.md#behavioral-verification Plays each stock siege engine's swing track over its own entity and samples the planned arm travel.
   * @evidence contracts/development/testing.md#independent-expectations The engine's own cocked and release travels bound the swing, and a pin pulled 3 s later moves the release by exactly that delay.
   */
  test("plays a siege engine's swing from its cocked travel up to the published release", () => {
    for (const kind of AutoMovieArchetypeSiegeEngine.KINDS)
      for (const seed of [0, 7]) {
        const construction = AutoMovieArchetypeSiegeEngine.create({ kind }, seed);
        assert.equal(construction.success, true);
        const engine = construction.value;
        const cocked: number = engine.dimensions.cocked!;
        const release: number = engine.dimensions.release!;
        const label: string = `${kind}@${seed}`;
        const plan = play(engine, AutoMovieArchetypeSiegeEngine.swing(engine, 1));
        const arm = (second: number): number => plan.pose(second).travels.arm!;
        const second: number = released(plan);
        assert.ok(nclose(arm(1), -cocked, 1e-6), `${label} starts cocked`);
        assert.ok(nclose(arm(second), release, 1e-6), `${label} releases`);
        for (let k: number = 1; k <= 50; k++) {
          const before: number = 1 + ((second - 1) * (k - 1)) / 50;
          const after: number = 1 + ((second - 1) * k) / 50;
          assert.ok(arm(after) >= arm(before) - 1e-9, `${label} rises at ${after}`);
        }
        const again = play(engine, AutoMovieArchetypeSiegeEngine.swing(engine, 1));
        assert.equal(released(again), second, `${label} replays its release`);
        const late = play(engine, AutoMovieArchetypeSiegeEngine.swing(engine, 4));
        assert.ok(nclose(released(late) - second, 3, 1e-9), `${label} shifts whole`);
      }
  });

  /**
   * Play a field gun's recoil from its shot second: rest before, a monotonic
   * run back from the shot's momentum speed, and rest at the run after.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the recoil track, the shot second, the held ends and the momentum's speed.
   * @evidence contracts/development/testing.md#behavioral-verification Plays the archetype's recoil track over the gun's own entity and samples the planned slider travel.
   * @evidence contracts/development/testing.md#independent-expectations The 6.1 lb shot at 1439 ft/s over the gun's mass gives the start speed, and even braking over the run gives the duration `2 run / v`.
   */
  test("plays a field gun's recoil from the shot's momentum speed to rest at its run", () => {
    const LB: number = 0.45359237;
    const FT: number = 0.3048;
    for (const seed of [0, 7]) {
      const construction = AutoMovieArchetypeCannon.create({ kind: "fieldGun" }, seed);
      assert.equal(construction.success, true);
      const gun = construction.value;
      const run: number = gun.dimensions.recoil!;
      const speed: number = (6.1 * LB * 1439 * FT) / gun.dimensions.mass!;
      const duration: number = (2 * run) / speed;
      const plan = play(gun, AutoMovieArchetypeCannon.recoil(gun, 2));
      const travel = (second: number): number =>
        plan.pose(second).travels.recoil ?? 0;
      assert.ok(nclose(plan.start, 2, 1e-12), `@${seed} starts at the shot`);
      assert.ok(nclose(plan.end - plan.start, duration, 1e-9), `@${seed} lasts ${plan.end - plan.start} s`);
      assert.ok(nclose(travel(1), 0, 1e-12), `@${seed} rests before the shot`);
      for (const after of [2 + duration, 3 + duration])
        assert.ok(nclose(travel(after), run, 1e-12), `@${seed} rests at its run at ${after}`);
      const step: number = 1e-6;
      assert.ok(nclose((travel(2 + step) - travel(2)) / step, speed, 1e-3), `@${seed} starts at the momentum speed`);
      assert.ok(Math.abs((travel(2 + duration) - travel(2 + duration - step)) / step) <= 1e-3, `@${seed} stops`);
      for (let k: number = 1; k <= 100; k++)
        assert.ok(travel(2 + (duration * k) / 100) >= travel(2 + (duration * (k - 1)) / 100) - 1e-12, `@${seed} runs back at step ${k}`);
      const later = play(gun, AutoMovieArchetypeCannon.recoil(gun, 5));
      for (const t of [2, 2.5, 3, 2 + duration])
        assert.ok(nclose(later.pose(t + 3).travels.recoil ?? 0, travel(t), 1e-12), `@${seed} shifts whole at ${t}`);
    }
  });
});
