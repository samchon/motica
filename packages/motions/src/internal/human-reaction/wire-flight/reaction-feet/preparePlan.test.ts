import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { requireMotionValue } from "../../../test/motions/requireMotionValue";
import { preparePlan } from "./preparePlan";

function posture(y: number): IAutoMovieMotionHumanPosture {
  return { root: { x: 0, y, z: 0 }, yaw: 0, pitch: 0, roll: 0, joints: {}, limbs: {} };
}

const lift = (read: IAutoMovieMotionHumanActionPlan.Read): IAutoMovieMotionHumanActionPlan.Read =>
  (t: number) => {
    const p: IAutoMovieMotionHumanPosture = read(t);
    return { ...p, root: { ...p.root, y: p.root.y + 10 } };
  };

test("wraps the plan's posture and keeps its other fields", () => {
  const plan: IAutoMovieMotionHumanActionPlan = {
    end: 2,
    events: [{ name: "go", time: 1 }],
    contacts: [],
    posture: (t: number) => posture(t),
  };
  const wrapped: IAutoMovieMotionHumanActionPlan = preparePlan(plan, lift);
  assert.equal(wrapped.posture(0.5).root.y, 10.5);
  assert.equal(wrapped.end, 2);
  assert.equal(wrapped.events, plan.events);
  assert.equal(wrapped.preparePosture, undefined);
  assert.equal(wrapped.prepare, undefined);
});

test("wraps channel-prepared reads and keeps the plan as their receiver", () => {
  const seen: (readonly AutoMovieMotionHumanChannel[])[] = [];
  const plan: IAutoMovieMotionHumanActionPlan = {
    end: 1,
    events: [],
    contacts: [],
    posture: () => posture(0),
    preparePosture(this: IAutoMovieMotionHumanActionPlan, channels) {
      assert.equal(this, plan);
      seen.push(channels);
      return () => posture(1);
    },
  };
  const read = preparePlan(plan, lift).preparePosture!(["head"]);
  assert.equal(read(0).root.y, 11);
  assert.deepEqual(seen, [["head"]]);
});

test("wraps each re-prepared plan the same way, recursively", () => {
  let built: number = 0;
  const plan: IAutoMovieMotionHumanActionPlan = {
    end: 1,
    events: [],
    contacts: [],
    posture: () => posture(0),
    prepare(this: IAutoMovieMotionHumanActionPlan) {
      assert.equal(this, plan);
      ++built;
      return { success: true, value: { end: 1, events: [], contacts: [], posture: () => posture(2) } };
    },
  };
  const wrapped = preparePlan(plan, lift);
  assert.equal(built, 0);
  assert.equal(requireMotionValue(wrapped.prepare!()).posture(0).root.y, 12);
  assert.equal(built, 1);
});
