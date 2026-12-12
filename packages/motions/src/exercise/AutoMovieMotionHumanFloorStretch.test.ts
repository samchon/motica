import assert from "node:assert/strict";
import { test } from "vitest";
import { nclose } from "@automovie/config";
import type { IAutoMovieMotionHumanFloorStretch, IAutoMovieMotionHumanPosture, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFloor,
  AutoMovieMotionHumanStretching,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";

/**
 * Keep a supine bearing across the raised-leg contract-relax window.
 *
 * Scenarios:
 * 1. The back support persists while the contact and release cues delimit the active leg.
 * 2. A deeper angle must increase and a standing body must get down first.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the support, leg ownership and cue order.
 * @evidence contracts/development/testing.md#behavioral-verification Calls public pnfHamstring and inspects the prepared contact, channels and events.
 * @evidence contracts/development/testing.md#independent-expectations Computes cue distances from the independent authored seconds.
 */
test("The supine contract and relaxation preserve the back support and leg ownership", async () => {
  const body = await humanFixtureBody("m-average");
  const props: IAutoMovieMotionHumanFloorStretch.IPnf = {
    side: "right", initial: 70, relaxed: 81, raise: 1.2,
    acquire: 2.5, contract: 6, deepen: 0.8, hold: 1.8, release: 1.4,
  };
  const posture: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0.16, z: 0 }, yaw: 0, pitch: -90, roll: 0, joints: {}, limbs: {},
  };
  const context = motionActionContext(body, props, {
    posture, base: { kind: "lying" },
    supports: [{ part: "back", kind: "lie", support: { kind: "ground" } }],
  });
  const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanStretching.pnfHamstring(context));
  const cue = (name: string): number => plan.events.find((event) => event.name === name)!.time;
  assert.ok(nclose(cue("contract") - cue("reachEnd1"), props.acquire, 1e-12));
  assert.ok(nclose(cue("relax") - cue("contract"), props.contract, 1e-12));
  assert.ok(nclose(cue("reachEnd2") - cue("relax"), props.deepen, 1e-12));
  assert.equal(plan.decisive, "reachEnd2");
  assert.ok(plan.contacts.some(({ part, start, end }) => part === "back" && start === 0 && end === 1));
  assert.equal(readMotionFinding(
    AutoMovieMotionHumanStretching.pnfHamstring({ ...context, params: { ...props, relaxed: props.initial } }),
  ).axis, "relaxed");
  assert.equal(readMotionFinding(
    AutoMovieMotionHumanStretching.pnfHamstring(motionActionContext(body, props)),
  ).kind, "base");
});

/**
 * A long-sit fold keeps the heels, while the hurdler folds around one straight leg.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the distinct bearing arrangement of each seated stretch.
 * @evidence contracts/development/testing.md#behavioral-verification Checks the two public plans after the public long-sit transfer.
 * @evidence contracts/development/testing.md#independent-expectations The authored hold duration and anatomical support names specify both expected arrangements.
 */
test("The seated stretches retain the loaded seat and their own heel or inner-thigh contact", async () => {
  const body = await humanFixtureBody("m-average");
  const opening = motionActionContext(body, {});
  const sitting: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFloor.sitOnFloor(opening));
  const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, sitting)(sitting.end, [], undefined, opening.entry.posture);
  const params: IAutoMovieMotionHumanFloorStretch.IFold = {
    bend: [18, 8, 5], enter: 1, hold: 1.5, release: 1,
  };
  const context = motionActionContext(body, params, {
    posture, base: { kind: "seated" },
    supports: [{ part: "seat", kind: "seat", support: { kind: "ground" } }],
  });
  const fold: IAutoMovieMotionHumanPrepared =
    requireMotionValue(AutoMovieMotionHumanStretching.seatedFold(context));
  const hurdle: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanStretching.hurdlerStretch({
    ...context,
    params: { ...params, side: "right", bent: [38, 18, 116] },
  }));
  for (const plan of [fold, hurdle]) {
    const reach = plan.events.find(({ name }) => name === "reached")!.time;
    const release = plan.events.find(({ name }) => name === "release")!.time;
    assert.ok(nclose(release - reach, params.hold, 1e-12));
    assert.ok(plan.contacts.some(({ part, kind }) => part === "seat" && kind === "seat"));
    assert.ok(plan.contacts.some(({ part, socket }) => part === "rightFoot" && socket === "heel"));
  }
  assert.ok(fold.contacts.some(({ part, socket }) => part === "leftFoot" && socket === "heel"));
  assert.ok(hurdle.contacts.some(({ part, support, load }) =>
    part === "leftFoot" && support.kind === "person" && support.subject === context.subject && load === 0,
  ));
});
