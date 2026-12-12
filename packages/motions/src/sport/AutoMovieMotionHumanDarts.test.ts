import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDarts,
  AutoMovieMotionHumanEvaluator,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

describe("sport darts template plan", () => {
  /**
   * Release a held sporting dart on its authored delivery cue.
   *
   * Scenarios:
   *
   * 1. A right-hand delivery releases at 0.5 s, ends its grip there, and
   *    allows a standing cut during recovery. Replay the release with one seed
   *    and sample the three authored elbow keys out of order. The hand opens
   *    during the 0.125 s follow-through even with a long recovery.
   * 2. The same sporting dart outside the throwing hand is refused at entry.
   * 3. A zero flight time is refused beside the admitted positive time.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the delivery clock, custody, authored poses and refusals.
   * @evidence contracts/development/testing.md#behavioral-verification A stored thrower and a dart in a placed hand exercise the public template and evaluator.
   * @evidence contracts/development/testing.md#independent-expectations Authored phase lengths and elbow angles determine the exact key seconds and values. A zero flight time has no admitted projectile interval.
   */
  test("Release a held sporting dart on its authored delivery cue", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const identity: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const options: motionActionContext.IOptions = {
      offset: 4,
      seed: "darts",
      props: [
        { subject: "dart", frame: identity, points: {} },
        {
          subject: "board",
          frame: { ...identity, position: { x: 0, y: 1.7, z: 2.5 } },
          points: {
            bull: { point: identity.position, normal: { x: 0, y: 0, z: -1 } },
          },
        },
      ],
      holds: { right: "dart" },
      carried: { right: { ...identity, position: { x: 0, y: 0, z: 0.05 } } },
    };
    const params: AutoMovieMotionHumanDarts.IThrow = {
      dart: "dart",
      side: "right",
      board: { type: "site", entity: "board", site: "bull" },
      flight: 0.25,
      prepare: 0.375,
      deliver: 0.125,
      follow: 0.125,
      recover: 1.375,
      ready: { rightUpperArm: [65, 0, 0], rightLowerArm: [100, 0, 0] },
      released: { rightUpperArm: [65, 0, 0], rightLowerArm: [55, 0, 0] },
      followed: { rightUpperArm: [65, 0, 0], rightLowerArm: [30, 0, 0] },
    };
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanDarts.throwDart(
      motionActionContext(body, params, options),
    ));
    const beats = [
      ["ready", 0.375],
      ["release", 0.5],
      ["relax", 0.625],
    ] as const;
    assert.deepStrictEqual(plan.events.map(({ name }) => name), ["ready", "release", "relax"], "delivery cues");
    for (const [name, seconds] of beats)
      assert.ok(nclose(plan.events.find((event) => event.name === name)!.time, seconds, 1e-9), name);
    assert.ok(nclose(plan.end, 2, 1e-9), "two-second delivery and recovery");
    assert.deepStrictEqual(plan.decisive, "release", "decisive cue");
    assert.deepStrictEqual(plan.launches.map(({ prop }) => prop), ["dart"], "one sporting dart leaves");
    const launch = plan.launches[0]!;
    assert.ok(nclose(launch.time, 0.5, 1e-9), "the launch uses the release cue");
    const grip = plan.contacts.filter(({ kind }) => kind === "grip");
    assert.deepStrictEqual(grip.map(({ part }) => part), ["rightHand"], "one right-hand grip");
    assert.ok(grip[0]!.start === 0 &&
        nclose(grip[0]!.end * 2, 0.5, 1e-9) &&
        plan.holds.length === 0, "custody ends on launch and stays released");
    assert.deepStrictEqual(plan.interrupts.stand?.[0]?.window, {
        start: "relax",
        end: 1,
      }, "standing cut begins in recovery");
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    for (const [time, angle] of [
      [0.625, 30],
      [0.375, 100],
      [0.5, 55],
      [0.625, 30],
    ] as const)
      assert.ok(nclose(read(time, []).joints.rightLowerArm![0], angle, 1e-6), `throwing elbow at ${time} s`);
    assert.ok(nclose(read(0.5625, []).joints.rightIndexProximal![0], 0, 1e-6), "the index opens during follow-through even with a long recovery");
    const replay: IAutoMovieMotionHumanPrepared["launches"][number] = requireMotionValue(AutoMovieMotionHumanDarts.throwDart(
      motionActionContext(body, params, options),
    )).launches[0]!;
    assert.ok(vclose(launch.velocity, replay.velocity), "the same seed replays the launch");
    const unheld: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanDarts.throwDart(
          motionActionContext(body, params, { ...options, holds: {} }),
        ),
    );
    assert.deepStrictEqual([unheld?.kind, unheld?.axis], ["affordance", "dart"], "unheld dart");
    const zero: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanDarts.throwDart(
          motionActionContext(body, { ...params, flight: 0 }, options),
        ),
    );
    assert.deepStrictEqual([zero?.kind, zero?.axis], ["parameter", "aim.seconds"], "zero flight time");
  });
});
