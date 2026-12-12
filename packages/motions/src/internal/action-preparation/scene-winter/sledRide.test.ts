import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeRunnerSled } from "@automovie/archetypes";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanScene,
} from "@automovie/interface";

import { AutoMovieMotionHumanObject } from "../../../index";
import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireArchetypeFixture } from "../../test/requireArchetypeFixture";
import { sledRide } from "./sledRide";

/**
 * A sled ride seats the rider on the deck of the sled its seat names as the
 * carrier, so the deck must hold the seated hips.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the carrier requirement and the deck width the seated hips need.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the ride against each stock runner sled for each stored adult and checks the deck admits the hips, then prepares it against a missing carrier and decks that cannot seat the hips.
 * @evidence contracts/development/testing.md#independent-expectations The deck must span twice the hip half width plus a thigh radius, read from each body's own measure.
 */
describe("sledRide", () => {
  const MODELS: readonly AutoMovieArchetypeRunnerSled.Model[] = [
    "flexibleFlyer48",
    "flexibleFlyer54",
    "flexibleFlyer60",
  ];

  function ride(
    body: IAutoMovieMotionHumanBody,
    model: AutoMovieArchetypeRunnerSled.Model,
    params: Partial<IAutoMovieMotionHumanScene.ISledRide> = {},
  ): ReturnType<typeof sledRide> {
    const sled = requireArchetypeFixture(AutoMovieArchetypeRunnerSled.create({ model }));
    const prop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "sled",
      sled,
      { at: { x: 0, y: 0, z: 0 }, yaw: 0, fixed: true },
    );
    const hipsZ: number =
      -sled.dimensions.length! / 2 + AutoMovieArchetypeRunnerSled.SEAT;
    const deck: IAutoMovieMotionHumanScene.ISledRide = {
      deck: "deck",
      seat: {
        at: { x: 0, y: sled.dimensions.height!, z: hipsZ },
        yaw: 0,
        carrier: "sled",
      },
      ...params,
    };
    return sledRide(motionActionContext(body, deck, { props: [prop] }));
  }

  test("admits each stock runner sled's deck for every stored adult's seated hips", async () => {
    for (const name of ["m-average", "f-small"] as const) {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody(name);
      for (const model of MODELS) {
        const planned = ride(body, model);
        if (!planned.success) for (const refused of planned.errors) {
          assert.notEqual(refused.axis, "deck", `${name} on ${model}: ${refused.reason}`);
          assert.notEqual(refused.axis, "grip", `${name} on ${model}: ${refused.reason}`);
        }
      }
    }
  });

  test("reports the absent sled before reading its deck", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const planned: ReturnType<typeof sledRide> = ride(body, "flexibleFlyer54", {
      seat: { at: { x: 0, y: 0.17, z: 0 }, yaw: 0, carrier: "other" },
    });
    assert.equal(planned.success, false);
    assert.equal(planned.value, null);
    const finding: IAutoMovieMotionError = readMotionFinding(planned);
    assert.ok(finding.location !== undefined);
    assert.deepEqual(
      [finding.kind, finding.axis, finding.value, finding.location.filmTime],
      ["affordance", "prop", "other", 0],
    );
  });

  test("refuses a seat with no carrier, a missing deck and a deck narrower than the hips", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const hips: number =
      2 * (body.measure.hipHalfWidth + body.measure.thighRadius);
    const unseated: ReturnType<typeof readMotionFinding> = readMotionFinding(
      ride(body, "flexibleFlyer54", {
        seat: { at: { x: 0, y: 0.17, z: 0 }, yaw: 0 },
      }),
    );
    assert.equal(unseated?.axis, "seat");
    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(
      ride(body, "flexibleFlyer54", { deck: "roof" }),
    );
    assert.equal(missing?.axis, "deck");
    assert.equal(missing?.value, "roof");
    const narrow: ReturnType<typeof readMotionFinding> = readMotionFinding(
      ride(body, "flexibleFlyer54", { deck: "leftRail" }),
    );
    assert.equal(narrow?.axis, "deck");
    assert.deepStrictEqual(
      narrow?.feasible?.kind === "range" ? narrow.feasible.unit : null,
      "m",
    );
    assert.ok(
      narrow?.feasible?.kind === "range" &&
        Math.abs(narrow.feasible.minimum! - hips) <= 1e-12,
      "the feasible minimum is the seated hips",
    );
  });
});
