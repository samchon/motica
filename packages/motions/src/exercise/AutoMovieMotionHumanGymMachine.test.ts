import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeExerciseBike, AutoMovieArchetypeRowingMachine } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanGymMachine,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSeated,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanSeatedTransitions,
  AutoMovieMotionHumanWorkout,
} from "../index";
import { prepareReadPreparedScalar } from "../internal/prepared-track-sampling/prepareReadPreparedScalar";
import { prepareHumanFrame } from "../internal/reference-frames/prepareHumanFrame";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

/**
 * A mounted rider tracks real pedal or slider sites on the equipment clock.
 *
 * Scenarios:
 * 1. Cycling holds its saddle and hand controls and turns one whole revolution.
 * 2. The rower drives with the legs, pulls the handle further, sends the hands
 *    away and returns both parts to catch.
 * 3. The shorter slider refuses a travel larger than its physical range.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the gear, material contacts and ordered stroke.
 * @evidence contracts/development/testing.md#behavioral-verification Uses public seated transfers and production workout templates on stock geometry.
 * @evidence contracts/development/testing.md#independent-expectations Uses an independently specified whole crank turn and compares seat and handle travel at the four named stroke moments.
 */
test("The equipment plan shares one travel with the five material contacts", async () => {
  const body = await humanFixtureBody("m-average");
  const bike = requireArchetypeFixture(AutoMovieArchetypeExerciseBike.create({
    saddleHeight: 0.80, handlebarHeight: 0.95, handlebarWidth: 0.49, crank: 0.165,
  }));
  const erg = requireArchetypeFixture(AutoMovieArchetypeRowingMachine.create({ legs: "standard" }));
  const placement = { at: { x: 0, y: 0, z: 0 }, yaw: 0, fixed: true } as const;
  const cycling: IAutoMovieMotionHumanGymMachine.ICycling = {
    on: "bike", seat: "saddle", count: 1, period: 1, ready: 0.8, crank: "crank",
    feet: { left: "leftPedal", right: "rightPedal" },
    hands: { left: "leftGrip", right: "rightGrip" },
  };
  const rowing: IAutoMovieMotionHumanGymMachine.IRowing = {
    on: "erg", seat: "seat", count: 1, ready: 0.8,
    seatTravel: "seatTravel", handleTravel: "handleTravel", seatStroke: 0.3, handleStroke: 0.55,
    legs: 0.5, pull: 0.25, handsAway: 0.35, recover: 1.2,
    feet: { left: "leftFoot", right: "rightFoot" },
    hands: { left: "leftGrip", right: "rightGrip" },
  };
  function seated<P extends IAutoMovieMotionHumanGymMachine.ISites>(request: P, model: typeof bike | typeof erg) {
    const prop = AutoMovieMotionHumanObject.prop(request.on, model, placement);
    const seat: IAutoMovieMotionHumanSeated.ISeat = requireMotionValue(AutoMovieMotionHumanObject.prepareSeat(model, request.seat, request.on))(placement);
    const before = motionActionContext(body, { seat, hold: 0.2 }, { at: { ...seat.at, y: 0 }, props: [prop] });
    const transfer: IAutoMovieMotionHumanPrepared = requireMotionValue(
      AutoMovieMotionHumanSeatedTransitions.sitCarried(before),
    );
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, transfer);
    const posture: ReturnType<typeof read> = read(
      transfer.end,
      transfer.inputs.map(
        (input: typeof transfer.inputs[number]): IAutoMovieMotionFrameSample =>
          requireMotionValue(prepareHumanFrame(before, input.target)().sample(transfer.end)),
      ),
      undefined,
      before.entry.posture,
    );
    return motionActionContext(body, request, { posture, base: { kind: "seated", seat }, props: [prop] });
  }
  const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.cycling(seated(cycling, bike)));
  assert.equal(plan.decisive, "pedalled");
  assert.ok(nclose(plan.end, 1.8, 1e-12));
  assert.ok(nclose(prepareReadPreparedScalar(plan.drives[0]!.travel)(plan.end), 360, 1e-8));
  const loaded = seated(rowing, erg);
  const stroke: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanWorkout.rowing(loaded));
  const rawSeat = prepareReadPreparedScalar(stroke.drives[0]!.travel);
  const rawHandle = prepareReadPreparedScalar(stroke.drives[1]!.travel);
  for (const [name, s, h] of [
    ["catch1", 0, 0], ["legsEnd1", 0.3, 0.3], ["finish1", 0.3, 0.55],
    ["handsAway1", 0.3, 0.3], ["returned", 0, 0],
  ] as const) {
    const t: number = stroke.events.find((event) => event.name === name)!.time;
    assert.ok(nclose(rawSeat(t), s, 1e-8) && nclose(rawHandle(t), h, 1e-8));
  }
  const materials = stroke.contacts.flatMap(({ support }) => support.kind === "prop" && support.subject === "erg" ? [support.point] : []);
  for (const site of ["seat", "leftFoot", "rightFoot", "leftGrip", "rightGrip"])
    assert.ok(materials.includes(site), site);
  assert.equal(readMotionFinding(
    AutoMovieMotionHumanWorkout.rowing({ ...loaded, params: { ...rowing, seatStroke: 2, handleStroke: 2.5 } }),
  )?.axis, "seatTravel");
});
