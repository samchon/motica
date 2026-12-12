import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { mapHumanActionPlan } from "./mapHumanActionPlan";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("decorates each stage in order and runs placement on its original receiver", () => {
  const posture = (time: number): IAutoMovieMotionHumanPosture => ({
    root: { x: time, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  });
  const placed: IAutoMovieMotionHumanActionPlan = {
    end: 3,
    contacts: [],
    events: [{ name: "arrive", time: 2 }],
    posture,
  };
  let preparations: number = 0;
  const provisional: IAutoMovieMotionHumanActionPlan = {
    end: 2,
    contacts: [],
    events: [{ name: "leave", time: 0 }],
    posture,
    prepare() {
      assert.equal(this, provisional);
      ++preparations;
      return { success: true, value: placed };
    },
  };
  const readEnds: number[] = [];
  const mapped: IAutoMovieMotionHumanActionPlan = mapHumanActionPlan(
    provisional,
    (plan) => {
      readEnds.push(plan.end);
      return {
        ...plan,
        events: plan.events.map((event) => ({
          ...event,
          name: "decorated " + event.name,
        })),
      };
    },
  );

  assert.equal(preparations, 0);
  assert.deepEqual(readEnds, [2]);
  assert.deepEqual(mapped.events, [{ name: "decorated leave", time: 0 }]);
  assert.ok(mapped.prepare);
  const finalized: IAutoMovieMotionHumanActionPlan = requireMotionValue(mapped.prepare());
  assert.equal(preparations, 1);
  assert.deepEqual(readEnds, [2, 3]);
  assert.equal(finalized.prepare, undefined);
  assert.deepEqual(finalized.events, [{ name: "decorated arrive", time: 2 }]);
  assert.deepEqual(placed.events, [{ name: "arrive", time: 2 }]);
  assert.equal(finalized.posture(2.5).root.x, 2.5);
});
