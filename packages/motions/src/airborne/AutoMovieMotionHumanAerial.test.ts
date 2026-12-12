import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAerial,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

describe("sport canopy descent plan", () => {
  /**
   * Preserve the canopy descent's action clock and airborne handoff.
   *
   * Scenarios:
   *
   * 1. Plan an airborne entrance through opening, a 1.2 s inflation and
   *    touchdown. Each seeded placement reads its landing frame at the exit once.
   *    A later placement and a new seed keep the local cues.
   * 2. Touchdown is decisive and the plan creates no ground contacts.
   * 3. A supported entry and a canopy trigger too close to the ground refuse.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the cue order, airborne endpoint, seed replay and refusals.
   * @evidence contracts/development/testing.md#behavioral-verification The public template prepares an in-memory airborne performer and retains typed refusal axes.
   * @evidence contracts/development/testing.md#independent-expectations The authored inflation duration fixes the cue separation. The landing frame binds once at the film exit. Airborne recovery and placement explain the empty contacts and local cue clock.
   */
  test("Preserve the canopy descent's action clock and airborne handoff", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: AutoMovieMotionHumanAerial.ICanopyDescent = {
      drag: 0.5,
      canopy: { height: 120, drag: 35, inflation: 1.2 },
      keys: [
        {
          time: "deploy",
          posture: { yaw: 0, pitch: 0, roll: 0, lift: 0, joints: {} },
        },
        {
          time: "full",
          stop: true,
          posture: { yaw: 0, pitch: 0, roll: 0, lift: 0, joints: {} },
        },
      ],
    };
    const options: motionActionContext.IOptions = {
      at: { x: 3, y: 2400, z: -2 },
      base: { kind: "airborne" },
      supports: [],
    };
    const reads: number[] = [];
    function descentAt(
      placement: motionActionContext.IOptions,
    ): IAutoMovieMotionHumanPrepared {
      const context: IAutoMovieMotionHumanActionContext<
        AutoMovieMotionHumanAerial.ICanopyDescent
      > = motionActionContext(
        body,
        {
          ...params,
          land: { type: "root", entity: "landing" },
        },
        placement,
      );
      const root: IAutoMovieVector3 =
        context.entry.pose.root?.translation ?? context.entry.posture.root;
      const frame: IAutoMovieRigidTransform = {
        position: { x: root.x, y: 0, z: root.z },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      };
      const landing: IAutoMovieMotionHumanPropReader = {
        prop: { subject: "landing", frame, points: {} },
        frame(second: number): IAutoMovieRigidTransform {
          reads.push(second);
          return frame;
        },
      };
      return requireMotionValue(AutoMovieMotionHumanAerial.canopyDescent({
        ...context,
        prop: (subject: string): IAutoMovieMotionHumanPropReader =>
          subject === "landing" ? landing : context.prop(subject),
      }));
    }
    const plan: IAutoMovieMotionHumanPrepared = descentAt(options);
    const shifted: IAutoMovieMotionHumanPrepared = descentAt({
      ...options,
      offset: 25,
      seed: "canopy-second-take",
    });
    assert.deepStrictEqual(reads, [0, 25], "one landing read at each film exit");
    assert.deepStrictEqual(plan.events.map(({ name }): string => name), ["opened", "inflated", "touchdown"], "descent cues");
    const [opened, inflated, touchdown] = plan.events;
    assert.ok(opened!.time > 0 &&
        nclose(inflated!.time, opened!.time + 1.2, 1e-9) &&
        inflated!.time < touchdown!.time &&
        nclose(touchdown!.time, plan.end, 1e-9), "opening and inflation come before touchdown at action-local seconds");
    assert.ok(shifted.events.length === plan.events.length &&
        shifted.events.every(
          ({ name, time }, index: number): boolean =>
            name === plan.events[index]!.name &&
            nclose(time, plan.events[index]!.time, 1e-9),
        ), "placement and seed preserve the local cues");
    assert.deepStrictEqual([plan.decisive, plan.ends?.kind, plan.contacts.length], ["touchdown", "airborne", 0], "airborne handoff");

    const supported = readMotionFinding(AutoMovieMotionHumanAerial.canopyDescent(
          motionActionContext(body, params, {
            ...options,
            base: { kind: "standing" },
          }),
    ));
    const tooLow = readMotionFinding(AutoMovieMotionHumanAerial.canopyDescent(
          motionActionContext(
            body,
            { ...params, canopy: { ...params.canopy, height: 1 } },
            options,
          ),
    ));
    assert.deepStrictEqual([supported.kind, supported.path], ["base", "base"], "supported entry");
    assert.deepStrictEqual([tooLow.kind, tooLow.path], ["parameter", "canopy.height"], "late inflation");
  });
});
