import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGymnastics,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanGymnastics,
  AutoMovieMotionHumanPerformance,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

/** Play the handstand from quiet standing on one performer. */
function perform(
  body: IAutoMovieMotionHumanBody,
  params: IAutoMovieMotionHumanGymnastics.IParams,
): AutoMovieMotionHumanPerformance {
  return new AutoMovieMotionHumanPerformance({
    seed: "handstand",
    performers: [
      {
        subject: "g",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ],
    composition: AutoMovieMotionHumanChain.subject("g").play({
      name: "handstand",
      params,
      template: AutoMovieMotionHumanGymnastics.handstand,
    }).node,
  });
}

describe("AutoMovieMotionHumanGymnastics handstand", () => {
  /**
   * Kick up to a handstand, hold it and step down.
   *
   * Scenarios:
   *
   * 1. The events run `handsDown`, `inverted`, `relax`, `release`, `standing`
   *    in that order, and the hold from `inverted` to `relax` lasts the
   *    authored 1.5 s.
   * 2. Through the hold the head is below the hips and the hips below the
   *    feet: the body stands upside down on its hands.
   * 3. At the end the head is above the hips again.
   * 4. A negative hold refuses on `hold` before any motion is planned.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the event order, the authored hold, the inverted line, the stand and the refusal.
   * @evidence contracts/development/testing.md#behavioral-verification The public template plays in a performance and the displayed bones are read by film second.
   * @evidence contracts/development/testing.md#independent-expectations The authored hold fixes the inverted span; a handstand's definition fixes the head below the hips below the feet.
   */
  test("kicks up, holds the authored seconds upside down and stands", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const hold: number = 1.5;
    const take = perform(body, { hold });
    const [segment] = take.segments("g");
    const event = (name: string): number =>
      segment!.offset +
      (segment as IAutoMovieMotionHumanSegment).motion.events.find(
        (e) => e.name === name,
      )!.time;
    const order: number[] = [
      "handsDown",
      "inverted",
      "relax",
      "release",
      "standing",
    ].map(event);
    assert.ok(
      order.every((t, i) => i === 0 || t > order[i - 1]!),
      `events in order: ${order.join(", ")}`,
    );
    assert.ok(
      nclose(event("relax") - event("inverted"), hold, 1e-6),
      `holds ${event("relax") - event("inverted")} s`,
    );
    const bones = take.bones("g");
    const y = (t: number, bone: keyof typeof AutoMovieEngineBoneIndex): number =>
      bones(t)[AutoMovieEngineBoneIndex[bone]]!.worldPosition.y;
    for (const t of [event("inverted"), (event("inverted") + event("relax")) / 2, event("relax")]) {
      assert.ok(
        y(t, "head") < y(t, "hips") &&
          y(t, "hips") < Math.min(y(t, "leftFoot"), y(t, "rightFoot")),
        `upside down at ${t} s: head ${y(t, "head")}, hips ${y(t, "hips")}`,
      );
    }
    const end: number = segment!.offset + segment!.motion.end;
    assert.ok(y(end, "head") > y(end, "hips"), "stands at the end");

    const refusal: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanGymnastics.handstand(
        motionActionContext(body, { hold: -1 }),
      ),
    );
    assert.equal(refusal.kind, "parameter");
    assert.equal(refusal.axis, "hold");
  });
});
