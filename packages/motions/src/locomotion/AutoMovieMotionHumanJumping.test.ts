import { nclose } from "@automovie/config";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanJump,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanJumping,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPosture,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("AutoMovieMotionHumanJumping.jump", () => {
  let body: Promise<IAutoMovieMotionHumanBody> | undefined;
  async function take(
    params: IAutoMovieMotionHumanJump.IParams,
  ): Promise<AutoMovieMotionHumanPerformance> {
    body ??= humanFixtureBody("m-average");
    const performer: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await body,
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    return new AutoMovieMotionHumanPerformance({
      seed: "jump",
      performers: [performer],
      composition: AutoMovieMotionHumanChain.subject("actor").play({
        name: "jump",
        template: AutoMovieMotionHumanJumping.jump,
        params,
      }).node,
    });
  }

  test("rises to its apex in the ballistic time the apex gives", async () => {
    // The centre leaves at sqrt(2 g apex) and stops rising sqrt(2 apex / g)
    // after the take-off, whatever the landing height.
    const apex: number = 0.15;
    const played = await take({ to: { x: 0, y: 0, z: 1 }, apex });
    const events = played.schedule.entries[0]!.events ?? [];
    const at = (name: string): number =>
      events.find((event) => event.name === name)!.time;
    assert.ok(at("takeoff") < at("apex"));
    assert.ok(at("apex") < at("touchdown"));
    assert.ok(at("touchdown") < at("settled"));
    assert.ok(
      nclose(at("apex") - at("takeoff"), Math.sqrt((2 * apex) / 9.80665), 1e-6),
    );
  });

  test("returns the authored turning refusal before any part is prepared", async (): Promise<void> => {
    body ??= humanFixtureBody("m-average");
    const result: ReturnType<typeof AutoMovieMotionHumanJumping.jump> =
      AutoMovieMotionHumanJumping.jump(motionActionContext(
        await body,
        { to: { x: 0, y: 0, z: 1 }, rotation: { somersault: 0.5 } },
        { subject: "actor", offset: 2 },
      ));
    const finding: IAutoMovieMotionError = readMotionFinding(result);
    assert.equal(result.value, null);
    assert.equal(finding.kind, "parameter");
    assert.equal(finding.path, "turns");
    assert.deepEqual(finding.location, { subject: "actor", filmTime: 2 });
  });

  test("displays the staged somersault between take-off and planted touchdown", async (): Promise<void> => {
    body ??= humanFixtureBody("m-average");
    const jumper: IAutoMovieMotionHumanBody = await body;
    const context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanJump.IParams> =
      motionActionContext(jumper, {
        to: { x: 0, y: 0, z: 1 },
        rotation: { somersault: 1 },
      });
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(
      AutoMovieMotionHumanJumping.jump(context),
    );
    const takeoff: number = eventTime("takeoff");
    const touchdown: number = eventTime("touchdown");
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(jumper, motion);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(jumper);
    assert.ok(nclose(upAt((takeoff + touchdown) / 2), -1, 1e-6));
    assert.ok(nclose(upAt(touchdown), 1, 1e-6));

    function eventTime(name: string): number {
      const event: IAutoMovieMotionEvent | undefined = motion.events.find(
        (candidate: IAutoMovieMotionEvent): boolean => candidate.name === name,
      );
      assert.ok(event);
      return event.time;
    }

    function upAt(t: number): number {
      const orientation: IAutoMovieQuaternion =
        display(read(t, [], undefined, context.entry.posture)).root!.rotation;
      return AutoMovieEngineQuaternion.rotateVector(orientation, { x: 0, y: 1, z: 0 }).y;
    }
  });
});
