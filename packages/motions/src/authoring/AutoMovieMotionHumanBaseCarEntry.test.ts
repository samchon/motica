import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeCar } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanTravelCar,
  IAutoMovieMotionObstacleAperture,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanObject,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

/** The stock sedan's driver seat and opening at the origin. */
function driver(): IAutoMovieMotionHumanTravelCar.IParams {
  const model: NonNullable<ReturnType<typeof AutoMovieArchetypeCar.create>["value"]> =
    requireArchetypeFixture(AutoMovieArchetypeCar.create({ kind: "sedan" }));
  const placement: IAutoMovieMotionHumanObject.IPlacement = {
    at: { x: 0, y: 0, z: 0 },
    yaw: 0,
  };
  return {
    seat: requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(model, "driverSeat"))(placement),
    through: AutoMovieMotionHumanObject.prepareApertures(model)(placement).find(
      (opening: IAutoMovieMotionObstacleAperture): boolean =>
        opening.id === "driverAperture",
    )!,
  };
}

/** Prepare the entry for a body standing beside the stock driver door. */
function enter(
  body: IAutoMovieMotionHumanBody,
  props: IAutoMovieMotionHumanTravelCar.IParams,
): ReturnType<typeof AutoMovieMotionHumanBase.carEntry> {
  return AutoMovieMotionHumanBase.carEntry(
    motionActionContext(body, {}, { at: { x: 0.75, y: 0, z: -0.2 }, yaw: 90 }),
    props,
  );
}

/**
 * The car-entry command lays its base's support events on its clock and
 * refuses an opening the body cannot pass.
 *
 * Scenarios:
 *
 * 1. Beside the stock sedan's driver door, the phases put `pivot`, `leadIn`
 *    and `seated` at the base's own events of those names, `swung` at the
 *    phases' end, and the base ends seated.
 * 2. A 0.30 m high opening is refused on `aperture` with a feasible height
 *    above 0.30 m and below the stock 1.034 m opening the entry admits.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the stock door, the entry events and the low-opening refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public command on the stock sedan and reads its phases, base events, ending base and refusal.
 * @evidence contracts/development/testing.md#independent-expectations Each phase instant is read against the base's own event; a 0.30 m opening is below any seated crown while the stock opening admits the entry.
 */
describe("AutoMovieMotionHumanBase.carEntry", () => {
  test("lays the entry's events on its clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { phases, base } = requireMotionValue(enter(body, driver()));
    const at = (name: string): number =>
      base.events.find(
        (event: IAutoMovieMotionEvent): boolean => event.name === name,
      )!.time;
    for (const name of ["pivot", "leadIn", "seated"] as const)
      assert.ok(nclose(phases.time(name), at(name), 1e-9), `${name} at ${phases.time(name)} s against ${at(name)} s`);
    assert.ok(nclose(phases.time("swung"), phases.end, 1e-9));
    assert.ok(phases.time("pivot") > 0 && phases.time("seated") < phases.end);
    assert.equal(base.ends?.kind, "seated");
  });

  test("refuses an opening below the full duck", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanTravelCar.IParams = driver();
    const error = readMotionFinding(enter(body, { ...params, through: { ...params.through, height: 0.3 } }));
    assert.ok(error.kind === "reach" &&
        error.axis === "aperture" &&
        error.feasible?.kind === "range" &&
        error.feasible.minimum !== null &&
        error.feasible.minimum > 0.3 &&
        error.feasible.minimum < params.through.height,
    );
  });
});
