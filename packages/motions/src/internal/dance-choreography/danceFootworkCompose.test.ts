import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanDanceTrajectory } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { danceFootworkCompose } from "./danceFootworkCompose";

describe("danceFootworkCompose", () => {
  test("merges bilateral foot contacts, partner hand holds, clock instants and three body/leg primitives", async () => {
    const body = await humanFixtureBody("m-average");
    const entry = motionActionContext(body, {}).entry.posture;
    const identity = AutoMovieEngineQuaternion.identity();
    const trajectory: IAutoMovieMotionHumanDanceTrajectory = {
      end: 2,
      instants: [{ name: "beat1", time: 0.5 }, { name: "beat2", time: 1.5 }],
      hips: () => ({ x: 0, y: 0.9, z: 0 }),
      yaw: () => 0,
      joints: () => ({}),
      left: [
        {
          time: 0,
          leave: 2,
          place: { ankle: { x: 0.1, y: 0.08, z: 0 }, rotation: identity },
          bears: true,
          clearance: 0,
        },
      ],
      right: [
        {
          time: 0,
          leave: 2,
          place: { ankle: { x: -0.1, y: 0.08, z: 0 }, rotation: identity },
          bears: true,
          clearance: 0,
        },
      ],
      holds: [
        { side: "right", subject: "partner", bone: "leftHand", start: 0.25, end: 0.75 },
      ],
    };

    const plan: Extract<ReturnType<typeof danceFootworkCompose>, { success: true }>["value"] = requireMotionValue(
      danceFootworkCompose(body, entry, trajectory, { kind: "ground" }),
    );
    assert.equal(plan.end, 2);
    assert.deepEqual(plan.events, [
      { name: "beat1", time: 0.5 },
      { name: "beat2", time: 1.5 },
    ]);
    assert.equal(plan.contacts?.length, 3);
    assert.deepEqual(plan.contacts?.[2], {
      part: "rightHand",
      kind: "grip",
      start: 0.25,
      end: 0.75,
      support: { kind: "person", subject: "partner", bone: "leftHand" },
    });
  });
});
