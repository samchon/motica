import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeCar } from "@automovie/archetypes";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanTravelCar,
  IAutoMovieMotionObstacleAperture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
} from "../../index";
import { readHumanActionPlan } from "../action-preparation/readHumanActionPlan";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { humanTravelCarGetIn } from "./humanTravelCarGetIn";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { assertDeepClose } from "../test/motions/assertDeepClose";
import { requireArchetypeFixture } from "../test/requireArchetypeFixture";
import { requireHumanValidation } from "../human-refusal-diagnostics/requireHumanValidation";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/** Prepare the car-entry plan for playback on the plan's own clock. */
function getIn(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTravelCar.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const planned: ReturnType<typeof humanTravelCarGetIn.plan> = humanTravelCarGetIn.plan(context);
  const plan: typeof planned.value = planned.value;
  if (plan === null) return noHumanMotionValue(planned);
  const value: IAutoMovieMotionHumanPrepared = {
    ...prepareHumanPlan(requireMotionValue(readHumanActionPlan(plan, context))),
    end: plan.end,
    interrupts: {},
    yields: humanTravelCarGetIn.yields ?? [],
    ...(plan.contact === undefined ? {} : { decisive: plan.contact }),
  };
  return { ...planned, value };
}

/**
 * A car entry ducks within the trunk's and neck's range, and the reaching hand
 * goes on from the bowed trunk without a jump.
 *
 * Scenarios:
 *
 * 1. The average man gets in by the stock sedan's 1.034 m driver opening, which a
 *    duck of the spine alone by 60 degrees cannot clear (it needs at least
 *    1.116 m), and is refused at a 0.30 m opening, the feasible height reported
 *    between the two.
 * 2. At a 1.12 m opening, where the duck has begun as the inner hand leaves for
 *    the wheel, that hand moves less than 2 m/s over every 1/96 s step within
 *    50 ms of the reach's key (`leadIn`); pinned there at once, it jumped 145
 *    mm in one step.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the stock sedan's opening, the duck's joints and range, and the reach key the hand leaves from.
 * @evidence contracts/development/testing.md#behavioral-verification Places the shipped getIn law in a performance at the stock car and reads its admission, its refusal and the displayed hand.
 * @evidence contracts/development/testing.md#independent-expectations The stock opening is below the 1.116 m a spine-only duck needed, a 0.30 m opening is below any seated crown, and 2 m/s exceeds a reaching hand's peak speed while a 145 mm frame step is 14 m/s.
 */
describe("humanTravelCarGetIn", () => {
  test("ducks through the stock opening and leaves the reach key without a hand jump", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const model: Extract<ReturnType<typeof AutoMovieArchetypeCar.create>, { success: true }>["value"] =
      requireArchetypeFixture(AutoMovieArchetypeCar.create({ kind: "sedan" }));
    const placement: IAutoMovieMotionHumanObject.IPlacement = {
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
    };
    const seat: IAutoMovieMotionHumanSeated.ISeat =
      requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(model, "driverSeat"))(placement);
    const door: IAutoMovieMotionObstacleAperture =
      AutoMovieMotionHumanObject.prepareApertures(model)(placement).find(
        (opening: IAutoMovieMotionObstacleAperture): boolean =>
          opening.id === "driverAperture",
      )!;
    assertDeepClose(door.height, 1.034, "the stock driver opening");
    // The driver beside the open door, as the stock car trip stands it.
    function enter(height: number): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "car-duck",
        performers: [
          {
            subject: "drv",
            body,
            at: { x: 0.75, y: 0, z: -0.2 },
            yaw: 90,
            proficiency: { type: "level", level: "elite" },
          },
        ],
        props: [AutoMovieMotionHumanObject.prop("car", model, placement)],
        composition: AutoMovieMotionHumanChain.subject("drv").play({
          name: "getIn",
          template: getIn,
          params: { seat, through: { ...door, height } },
          anchor: "in",
        }).node,
      });
    }

    enter(door.height);
    const refusal = enter(0.3).errors.find((error) => error.axis === "aperture");
    const feasible = refusal?.feasible;
    assert.ok(refusal?.axis === "aperture" &&
        feasible?.kind === "range" &&
        feasible.minimum !== null &&
        feasible.minimum > 0.3 &&
        feasible.minimum < door.height, "an opening below the full duck is refused with the height it needs");

    const performance: AutoMovieMotionHumanPerformance = enter(1.12);
    const key: number = requireHumanValidation(performance.time({ of: "in", event: "leadIn" }));
    const bonesAt = performance.preparePerformer("drv").prepareBones([
      "rightHand",
    ]);
    // The inner hand, away from the driver's door, reaches for the wheel.
    function hand(seconds: number): IAutoMovieVector3 {
      return bonesAt(seconds)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    }
    const step: number = 1 / 96;
    let fastest: number = 0;
    for (
      let seconds: number = key - 0.05;
      seconds < key + 0.05;
      seconds += step
    ) {
      const a: IAutoMovieVector3 = hand(seconds);
      const b: IAutoMovieVector3 = hand(seconds + step);
      fastest = Math.max(
        fastest,
        Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / step,
      );
    }
    assert.ok(fastest < 2, "the reaching hand leaves the bowed trunk without a jump");
  });
});
