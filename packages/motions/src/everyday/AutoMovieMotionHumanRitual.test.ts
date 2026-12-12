import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanRitual,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("AutoMovieMotionHumanRitual sign of the cross plan", () => {
  /**
   * Pin the order of the sign of the cross's touches by rite.
   *
   * Scenarios, on m-average standing:
   *
   * 1. The Latin rite with the right hand, the defaults: the forehead, the
   *    sternum, the left shoulder and the right shoulder are touched in that
   *    order, each after the one before, and the act ends after the last.
   * 2. The Byzantine rite with the left hand: the right shoulder is touched
   *    before the left.
   * 3. Each act publishes its four touches once and no other region.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each rite's order and the signing hand.
   * @evidence contracts/development/testing.md#behavioral-verification The public template prepares each rite from one standing body and reads only its events and end.
   * @evidence contracts/development/testing.md#independent-expectations The orders are written from the rites as the contract states them, not read from the template.
   */
  test("touches the forehead, the sternum and the shoulders in the rite's order", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [label, params, order] of [
      [
        "Latin, right hand",
        {},
        ["forehead", "sternum", "shoulderLeft", "shoulderRight"],
      ],
      [
        "Byzantine, left hand",
        { hand: "left", rite: "byzantine" },
        ["forehead", "sternum", "shoulderRight", "shoulderLeft"],
      ],
    ] as const) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanRitual.signOfCross(
        motionActionContext(body, params),
      ));
      const touched: { name: string; time: number }[] = plan.events.filter(
        ({ name }) => (order as readonly string[]).includes(name),
      );
      assert.deepStrictEqual(
        touched.map(({ name }) => name),
        [...order],
        `${label}: each region touched once, in order`,
      );
      assert.ok(
        touched.every(({ time }, i) => i === 0 || time > touched[i - 1]!.time) &&
          touched[0]!.time > 0 &&
          plan.end > touched[touched.length - 1]!.time,
        `${label}: the hand reaches the forehead first, moves on between touches and returns after the last`,
      );
    }
  });
});

describe("AutoMovieMotionHumanRitual genuflection plan", () => {
  /**
   * Pin the genuflection as the kneel's half kneel on the right knee, risen
   * from at once.
   *
   * Scenarios, on m-average standing:
   *
   * 1. The kneel's events come in its order: the step back, the knee's
   *    contact, the settle, the knee leaving the floor and the stand, each
   *    after the one before, and the act ends with the stand.
   * 2. The knee leaves the floor as it settles: the genuflection holds no time.
   * 3. The left foot bears throughout, and no left knee touches the floor.
   * 4. At `kneeContact` the front of the right knee lies on the floor, within
   *    a contact site's tolerance. Held no time, the knee meets the floor for
   *    an instant, so it is read from the displayed pose rather than from a
   *    contact window: before the fix the test asked for a window, which an
   *    instant does not open.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the kneel's events, the zero hold, the bearing foot and the knee on the floor.
   * @evidence contracts/development/testing.md#behavioral-verification The public template prepares one standing body and reads only its events, contact windows and displayed knee.
   * @evidence contracts/development/testing.md#independent-expectations The order and the zero hold follow from the kneel's documented events and the Missal's "rises at once"; the knee on the floor from its "bending the right knee to the ground" (no. 274); the bearing foot from a right-knee half kneel.
   */
  test("kneels on the right knee and rises at once", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanRitual.genuflect(context));
    const at = (name: string): number => {
      const event = plan.events.find((e) => e.name === name);
      assert.ok(event !== undefined, `the genuflection publishes ${name}`);
      return event.time;
    };
    const order: readonly string[] = ["stepBack", "kneeContact", "settled", "kneeOff", "stood"];
    for (const [i, name] of order.slice(1).entries())
      assert.ok(at(order[i]!) <= at(name), `${order[i]} at ${at(order[i]!)} s comes before ${name} at ${at(name)} s`);
    assert.ok(Math.abs(at("kneeOff") - at("settled")) < 1e-9, `the knee leaves as it settles (${at("settled")} s, ${at("kneeOff")} s)`);
    assert.ok(at("stood") <= plan.end + 1e-9, `the act ends with the stand at ${at("stood")} s`);
    const left = plan.contacts.filter((c) => c.part === "leftFoot");
    assert.ok(left.some((c) => c.start <= 1e-9 && c.end >= 1 - 1e-9), "the left foot bears throughout");
    assert.ok(!plan.contacts.some((c) => c.part === "leftLowerLeg"), "no left knee touches the floor");
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body, context.entry.pose);
    const bones = body.poseResolution.resolveMap(display(read(at("kneeContact"), [], undefined, context.entry.posture)));
    const knee = body.surfaces.regions.kneeRight;
    const height: number = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(knee)(
      bones[AutoMovieEngineBoneIndex[knee.bone]]!,
    ).y;
    assert.ok(
      Math.abs(height) <= AutoMovieEngineFilmTolerance.SITE,
      `the right knee's front lies ${height.toFixed(4)} m above the floor at its contact`,
    );
  });
});
