import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanRide,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../index";
import { toHumanMotionError } from "../internal/human-refusal-diagnostics/toHumanMotionError";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { vehicleRiderFixture } from "../internal/test/motions/fixtures/vehicleRiderFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";

describe("AutoMovieMotionHumanBase.seatedRide", () => {
  test("keeps an independent stride finding and advice when the seat is absent", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanRide.IParams = {
      on: "absent", duration: 2, rising: { type: "cue", cue: "stride" },
    };
    const context: ReturnType<typeof motionActionContext<typeof params>> =
      motionActionContext(body, params, { base: { kind: "seated" }, offset: 4 });
    const error: IAutoMovieMotionError = toHumanMotionError({
      kind: "parameter", axis: "cue", value: "stride",
      reason: "The stride track has no landings.", fix: "Supply the diagonal landings.",
    }, 4.5);
    const warning: IAutoMovieMotionError = toHumanMotionError({
      kind: "parameter", axis: "cue", value: "stride",
      reason: "The pickup precedes the ride.", fix: "Align the pickup to the entry.",
    }, 3.5, undefined, "warning");
    const result: ReturnType<typeof AutoMovieMotionHumanBase.seatedRide> =
      AutoMovieMotionHumanBase.seatedRide({
        ...context,
        cue: (): ReturnType<typeof context.cue> =>
          ({ success: false, value: null, errors: [error], warnings: [warning] }),
      }, params);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.axis, "prop");
    assert.equal(result.errors[1], error);
    assert.deepEqual(result.warnings, [warning]);
  });

  test("reports each unavailable held prop even when there is no seat", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanRide.IParams = { on: "absent", duration: 2 };
    const result: ReturnType<typeof AutoMovieMotionHumanBase.seatedRide> =
      AutoMovieMotionHumanBase.seatedRide(motionActionContext(body, params, {
        base: { kind: "seated" },
        holds: { left: "lantern", right: "bag" },
        offset: 4,
      }), params);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(
      result.errors.map((error: IAutoMovieMotionError): unknown[] => [
        error.axis, error.value, error.location?.filmTime,
      ]),
      [["prop", "absent", 4], ["prop", "lantern", 4], ["prop", "bag", 4]],
    );
  });

  test("keeps the available hand and the ride when only the other hold is missing", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const seat: vehicleRiderFixture.IFixture = vehicleRiderFixture.create(body, true);
    const params: IAutoMovieMotionHumanRide.IParams = { on: "carrier", duration: 2 };
    const result: ReturnType<typeof AutoMovieMotionHumanBase.seatedRide> =
      AutoMovieMotionHumanBase.seatedRide(motionActionContext(body, params, {
        posture: seat.posture,
        props: seat.props,
        base: { kind: "seated" },
        supports: [],
        holds: { left: "lantern", right: "right" },
        offset: vehicleRiderFixture.OFFSET,
      }), params);
    assert.ok(!result.success);
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0]!.value, "lantern");
    assert.ok(result.value !== null);
    assert.equal(result.value.phases.end, 2);
    assert.equal(result.value.base.holds.length, 1);
    assert.equal(result.value.base.holds[0]!.prop, "right");
    assert.equal(result.value.base.holds[0]!.side, "right");
    const grips: readonly IAutoMovieMotionHumanPreparedContact[] =
      result.value.base.contacts.filter(
        (contact: IAutoMovieMotionHumanPreparedContact): boolean => contact.kind === "grip",
      );
    assert.equal(grips.length, 1);
    assert.equal(grips[0]!.part, "rightHand");
    assert.deepEqual(grips[0]!.support, { kind: "prop", subject: "right" });
    assert.equal(grips[0]!.start, 0);
    assert.equal(grips[0]!.end, 1);
  });

  test("locates a missing named rider support at the entry second", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanRide.IParams = { on: "absent", duration: 2 };
    const result: ReturnType<typeof AutoMovieMotionHumanBase.seatedRide> =
      AutoMovieMotionHumanBase.seatedRide(motionActionContext(body, params, {
        base: { kind: "seated" }, offset: 4,
      }), params);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]!.axis, "prop");
    assert.equal(result.errors[0]!.value, "absent");
    assert.equal(result.errors[0]!.location?.filmTime, 4);
  });

  /**
   * Lay a seated ride on its own clock and refuse what it cannot ride.
   *
   * Scenarios:
   *
   * 1. A 2 s ride on the moving fixture carrier is one `riding` span closing
   *    at 2 s; the base hands the seated base it entered on to the next act.
   * 2. A ride of no seconds, a placed-foot ride shorter than the 0.6 s
   *    acquisition, a standing entry and a missing saddle point refuse on
   *    `duration`, `duration`, `base` and `seat`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the clock, the handed-on base and each refusal axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public command prepares a seated rider on an in-memory moving carrier and returns typed refusals.
   * @evidence contracts/development/testing.md#independent-expectations The authored duration fixes the span; the documented 0.6 s acquisition fixes the placed-foot bound.
   */
  test("lays the ride on its clock and refuses what it cannot ride", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const seat: ReturnType<typeof vehicleRiderFixture.create> = vehicleRiderFixture.create(body, true);
    const seated: motionActionContext.IOptions = {
      posture: seat.posture,
      props: seat.props,
      base: { kind: "seated" },
      supports: [],
      offset: vehicleRiderFixture.OFFSET,
      seed: "seated-ride",
    };
    const params: IAutoMovieMotionHumanRide.IParams = {
      on: "carrier",
      duration: 2,
    };
    const context: ReturnType<typeof motionActionContext<typeof params>> = motionActionContext(body, params, seated);
    const ride: IAutoMovieMotionHumanBase.IPreparedSeatedRide =
      requireMotionValue(AutoMovieMotionHumanBase.seatedRide(context, params));
    assert.ok(nclose(ride.phases.time("riding"), 0, 1e-9));
    assert.ok(nclose(ride.phases.end, 2, 1e-9));
    assert.equal(ride.base.ends?.kind, "seated");

    function refuse(
      props: IAutoMovieMotionHumanRide.IParams,
      options: motionActionContext.IOptions = seated,
    ): ReturnType<typeof readMotionFinding> {
      const result: ReturnType<typeof AutoMovieMotionHumanBase.seatedRide> = AutoMovieMotionHumanBase.seatedRide(
        motionActionContext(body, props, options), props,
      );
      return readMotionFinding(result);
    }
    assert.equal(refuse({ ...params, duration: 0 })?.axis, "duration");
    assert.equal(
      refuse({ ...params, duration: 0.5, placeFeet: true })?.axis,
      "duration",
    );
    const standing: ReturnType<typeof refuse> = refuse(params, { ...seated, base: { kind: "standing" } });
    assert.equal(standing?.kind, "base");
    assert.equal(standing?.axis, "base");
    const saddle: ReturnType<typeof refuse> = refuse({ ...params, seat: "saddle" });
    assert.equal(saddle?.kind, "affordance");
    assert.equal(saddle?.axis, "seat");
  });
});
