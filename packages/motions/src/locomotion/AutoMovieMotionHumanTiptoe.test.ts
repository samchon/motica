import type {
  IAutoMovieMotionHumanGait,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanGait } from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";

/**
 * Tiptoe uses the gait's footfall clock and finishes in its forefoot support.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Calls the shipped tiptoe action with a route, then with an inadmissible carriage control.
 * @evidence contracts/development/testing.md#independent-expectations Every forefoot landing opens its own numbered stance, the last support persists to arrival, and the public gait limit still refuses out-of-range elbows.
 */
test("tiptoe plans alternating forefoot strikes and retains both arrival contacts", async () => {
  const body = await humanFixtureBody("m-average");
  const route: IAutoMovieMotionHumanGait.IParams = { to: { x: 0, y: 0, z: 1.1 } };
  const context = motionActionContext(body, route);
  const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanGait.tiptoe(context));
  const landings = plan.events.filter(({ name }) => /ForefootStrike\d+$/.test(name));
  assert.ok(landings.length >= 2);
  assert.ok(plan.events.every(({ name }) => !name.includes("HeelStrike")));
  const supports = plan.contacts.filter(({ kind }) => kind === "plant" || kind === "pivot");
  for (const event of landings) {
    const side = event.name.startsWith("left") ? "left" : "right";
    assert.ok(supports.some((contact) =>
      contact.part === `${side}Foot` && contact.socket === "toe" &&
      Math.abs(contact.start * plan.end - event.time) < 1e-9,
    ));
  }

  assert.equal(plan.decisive, "arrive");
  assert.equal(plan.events.find(({ name }) => name === "arrive")?.time, plan.end);
  assert.equal(plan.events.find(({ name }) => name === "lastFootfall")?.time, landings.at(-1)?.time);
  assert.deepEqual(supports.filter(({ end }) => end === 1).map(({ part, socket }) =>
    `${part}:${socket}`,
  ).sort(), ["leftFoot:toe", "rightFoot:toe"]);
  assert.equal(readMotionFinding(
    AutoMovieMotionHumanGait.tiptoe({ ...context, params: { ...route, elbows: 31 } }),
  ).axis, "elbows");
});
