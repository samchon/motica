import assert from "node:assert/strict";
import { test, vi } from "vitest";

import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanGymnastics,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../authoring/AutoMovieMotionHumanBase";
import { prepareHumanPart } from "../internal/action-preparation/prepareHumanPart";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { AutoMovieMotionHumanGymnastics } from "./AutoMovieMotionHumanGymnastics";

/**
 * Every tumbling form owns its ordered named contacts and unsupported intervals.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases distinguish the staggered hand and foot contacts and the two airborne spans of the vault.
 * @evidence contracts/development/testing.md#behavioral-verification Intercepts the template's public support command to inspect its clock, contacts and flight requests.
 * @evidence contracts/development/testing.md#independent-expectations Each of the vault's two flights has its own launch and landing. A cartwheel stays on sequential supports.
 */
test("lays out the four tumbling courses with the correct palm and airborne windows", async () => {
  const body = await humanFixtureBody("m-average");
  const at = (x: number, z: number): IAutoMovieMotionFrameTarget => ({
    type: "world",
    transform: {
      position: { x, y: 0, z },
      rotation: AutoMovieEngineQuaternion.identity(),
    },
  });
  const neutral: IAutoMovieMotionHumanGymnastics.IBeat = {
    seconds: 0.25,
    posture: { pitch: 0, yaw: 0, roll: 0, lift: 0, joints: {} },
  };
  const common: IAutoMovieMotionHumanGymnastics.IContactCourse = {
    hands: { left: at(0.2, 1), right: at(-0.2, 1) },
    feet: { left: at(0.2, 2), right: at(-0.2, 2) },
    kick: neutral,
    handsDown: neutral,
    inverted: { ...neutral, posture: { ...neutral.posture, pitch: 180 } },
    feetDown: neutral,
    relax: neutral,
  };
  const cases = [
    [{ ...common, kind: "cartwheel", lead: "right", firstHandUp: neutral, firstFootDown: neutral }, [], "inverted"],
    [{ ...common, kind: "roundOff", lead: "right", release: neutral }, ["release:feetDown"], "inverted"],
    [{ ...common, kind: "frontHandspring", lead: "right", release: neutral }, ["release:feetDown"], "handsDown"],
    [{ ...common, kind: "handspringVault", release: neutral }, ["kick:handsDown", "release:feetDown"], "handsDown"],
  ] as const satisfies readonly (readonly [IAutoMovieMotionHumanGymnastics.Tumble, readonly string[], string])[];

  const support = vi.spyOn(AutoMovieMotionHumanBase, "support").mockImplementation(
    (_: IAutoMovieMotionHumanActionContext, props: IAutoMovieMotionHumanBase.ISupport<string>): ReturnType<typeof AutoMovieMotionHumanBase.support> => ({
      success: true,
      value: prepareHumanPart({ events: props.keys?.map(({ time }: IAutoMovieMotionHumanBase.ISupportKey<string>): IAutoMovieMotionEvent => ({
        name: time,
        time: props.phases.time(time),
      })) ?? [] }),
    }),
  );
  try {
    for (const [params, flights, secondPalm] of cases) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(
        AutoMovieMotionHumanGymnastics.tumble(motionActionContext(body, params)),
      );
      const [, placed] = support.mock.lastCall!;
      assert.equal(placed.contacts[2]?.start, "handsDown");
      assert.equal(placed.contacts[3]?.start, secondPalm);
      assert.deepEqual(placed.flights?.map(({ start, end }) => `${start}:${end}`), flights);
      assert.equal(plan.events.find(({ name }) => name === "handsDown")?.time, 0.5);
      assert.equal(plan.decisive, params.kind === "cartwheel" ? "inverted" : "feetDown");
    }
    const [first] = cases[0];
    const refusal: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanGymnastics.tumble(motionActionContext(body, {
        ...first,
        inverted: neutral,
      })),
    );
    assert.equal(refusal.kind, "parameter");
    assert.equal(refusal.axis, "inverted.posture");
  } finally {
    support.mockRestore();
  }
});
