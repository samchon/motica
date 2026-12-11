import type { IAutoMovieMotionFrameSample, IAutoMovieMotionHumanPreparedInput } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeCar } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanTravelCar,
  IAutoMovieMotionObstacleAperture,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanCar,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPosture,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

const model: NonNullable<ReturnType<typeof AutoMovieArchetypeCar.create>["value"]> =
  requireArchetypeFixture(AutoMovieArchetypeCar.create({ kind: "sedan" }));
const placement: IAutoMovieMotionHumanObject.IPlacement = {
  at: { x: 0, y: 0, z: 0 },
  yaw: 0,
};
/** The stock sedan's driver seat and opening. */
function driver(): IAutoMovieMotionHumanTravelCar.IParams {
  const seat: IAutoMovieMotionHumanSeated.ISeat =
    requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(model, "driverSeat"))(placement);
  const through: IAutoMovieMotionObstacleAperture =
    AutoMovieMotionHumanObject.prepareApertures(model)(placement).find(
      (opening: IAutoMovieMotionObstacleAperture): boolean =>
        opening.id === "driverAperture",
    )!;
  return { seat, through };
}

/**
 * The level unit normal of the door's plane pointing out of the car, away from
 * the seat.
 */
function outward(params: IAutoMovieMotionHumanTravelCar.IParams): IAutoMovieVector3 {
  const { seat, through } = params;
  const normal: IAutoMovieVector3 = { x: through.across.z, y: 0, z: -through.across.x };
  const seatSide: number =
    (seat.at.x - through.at.x) * normal.x + (seat.at.z - through.at.z) * normal.z;
  return seatSide < 0 ? normal : { x: -normal.x, y: 0, z: -normal.z };
}

/**
 * Where the driver stands: before the opening's middle, the root a foot's
 * length out of the door's plane, so both feet start on the floor outside the
 * car.
 */
function entry(
  body: IAutoMovieMotionHumanBody,
  params: IAutoMovieMotionHumanTravelCar.IParams,
): IAutoMovieVector3 {
  const out: IAutoMovieVector3 = outward(params);
  return {
    x: params.through.at.x + out.x * body.measure.footLength,
    y: 0,
    z: params.through.at.z + out.z * body.measure.footLength,
  };
}

/** Prepare the entry for the average man standing beside the driver's door. */
function getIn(
  body: IAutoMovieMotionHumanBody,
  params: IAutoMovieMotionHumanTravelCar.IParams,
): ReturnType<typeof AutoMovieMotionHumanCar.getIn> {
  return AutoMovieMotionHumanCar.getIn(
    motionActionContext(body, params, {
      at: entry(body, params),
      yaw: 90,
    }),
  );
}

/**
 * The public car entry plans the leg-first phases of the legacy law.
 *
 * Scenarios:
 *
 * 1. Beside the stock sedan's driver door, the entry names `pivot`, `leadIn`,
 *    `seated` and `swung` in that order, is decisive at `seated`, and ends at
 *    the last of them. Played from a foot length outside the doorway, both
 *    feet start outside the door's plane, the hip joint is over the cushion
 *    at `seated` (behind its front edge within its depth, within half the
 *    chest of its middle, less than two thigh radii above it, the thigh
 *    bearing on it), and the leading foot ends nearer the cabin than it
 *    started; the stock seat declares no footrests, so both feet end free.
 * 2. An opening 1 mm narrower than the chest is refused on `aperture` with the
 *    chest breadth as the feasible minimum.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the stock door, the four entry events and the chest-width refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public template on the stock sedan, reads its events, decisive instant and refusal, and reads the displayed hips and feet from its plan by second.
 * @evidence contracts/development/testing.md#independent-expectations The event order follows Komaris et al. (2020): one foot pivots, the lead leg goes in, the pelvis lands, then the trailing leg swings; the seat's front edge, depth and heading and the door's sill and across direction come from the archetype; the width bound is the body's own chest breadth.
 */
describe("AutoMovieMotionHumanCar.getIn", () => {
  test("enters leg first through the stock driver door", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanTravelCar.IParams = driver();
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(getIn(body, params));
    const time = (name: string): number =>
      prepared.events.find(
        (event: IAutoMovieMotionEvent): boolean => event.name === name,
      )!.time;
    const order: number[] = ["pivot", "leadIn", "seated", "swung"].map(time);
    assert.deepEqual(
      [...order].sort((a: number, b: number): number => a - b),
      order,
    );
    assert.ok(order[0]! > 0);
    assert.equal(prepared.decisive, "seated");
    assert.ok(nclose(prepared.end, order[3]!, 1e-9));

    // The displayed body, read from the plan by film second.
    const context = motionActionContext(body, params, { at: entry(body, params), yaw: 90 });
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const inputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] = prepared.inputs.map(({ target }: IAutoMovieMotionHumanPreparedInput): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
      AutoMovieMotionHumanFrame.prepareSample(context, { target }),
    );
    const bonesAt = (t: number) =>
      body.poseResolution.resolveMap(
        display(read(t, inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(t))), undefined, context.entry.posture)),
      );
    const { seat, through } = params;
    // The seat's frame: forward is +Z turned by the seat's yaw, and its
    // surface runs back from the front edge `at` by its depth.
    const yaw: number = (seat.yaw * Math.PI) / 180;
    const forward: IAutoMovieVector3 = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    assert.ok(seat.depth !== undefined, "the stock seat declares its depth");
    const depth: number = seat.depth;
    const back = (point: IAutoMovieVector3): number =>
      -((point.x - seat.at.x) * forward.x + (point.z - seat.at.z) * forward.z);
    const aside = (point: IAutoMovieVector3): number =>
      (point.x - seat.at.x) * forward.z - (point.z - seat.at.z) * forward.x;
    // Signed distance from the door's plane, positive out of the car.
    const out: IAutoMovieVector3 = outward(params);
    const outside = (point: IAutoMovieVector3): number =>
      (point.x - through.at.x) * out.x + (point.z - through.at.z) * out.z;

    const start = bonesAt(0);
    for (const foot of ["leftFoot", "rightFoot"] as const)
      assert.ok(outside(start[AutoMovieEngineBoneIndex[foot]]!.worldPosition) > 0, `${foot} starts outside the door`);
    // At `seated` the hip joint rests over the cushion, within the thigh's
    // thickness above its surface and within half the chest breadth of its
    // middle.
    const hips: IAutoMovieVector3 =
      bonesAt(time("seated"))[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    assert.ok(back(hips) > 0 && back(hips) < depth, `hips ${back(hips)} m behind the front edge`);
    assert.ok(nclose(aside(hips), 0, body.measure.chestBreadth / 2), `hips ${aside(hips)} m aside`);
    assert.ok(
      hips.y > seat.at.y && hips.y < seat.at.y + 2 * body.measure.thighRadius,
      `hips ${hips.y - seat.at.y} m above the seat`,
    );
    // The stock seat declares no footrests, so the feet end free for the ride
    // after to place; the leading (right, inner) leg has gone in over the sill
    // toward the cabin by `swung`.
    const lead = (seconds: number): number =>
      outside(bonesAt(seconds)[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition);
    assert.ok(lead(time("swung")) < lead(0), `the lead foot moves in from ${lead(0)} m to ${lead(time("swung"))} m`);
  });

  test("refuses an opening narrower than the chest", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanTravelCar.IParams = driver();
    const width: number = body.measure.chestBreadth - 0.001;
    const error = readMotionFinding(getIn(body, {
      ...params,
      through: { ...params.through, width },
    }));
    assert.ok(error.kind === "reach" &&
        error.axis === "aperture" &&
        error.value === width &&
        error.feasible?.kind === "range" &&
        error.feasible.minimum === body.measure.chestBreadth,
    );
  });
});
