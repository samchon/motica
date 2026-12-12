import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanRepeatMeeting,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";

import { humanStrokeMeetingFrame } from "./humanStrokeMeetingFrame";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("humanStrokeMeetingFrame", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  test("returns the acting performer's contact frame and refuses performers absent from the meeting roles", async () => {
    const body = await humanFixtureBody("m-average");
    const roleFrame = { position: { x: 0.12, y: 1.04, z: 0.32 }, rotation: identity };
    const shared: IAutoMovieMotionHumanMeeting.IShared = {
      meeting: {
        kind: "handshake",
        frame: { origin: { x: 0, y: 0, z: 0.3 }, yaw: 0 },
        contacts: { first: { x: 0.12, y: 1.04, z: 0.02 } },
        instants: { ready: 0.2, stroke: 0.5, relax: 1.2 },
        roles: [
          { name: "first", subject: "a" },
          { name: "second", subject: "b" },
        ],
        solid: true,
      },
      frames: { first: roleFrame },
      time: 0.5,
    };
    const stroke: IAutoMovieMotionHumanRepeatMeeting = {
      type: "meeting",
      meeting: shared,
      amplitude: 0.08,
    };

    const participantCtx = motionActionContext(body, {}, { subject: "a" });
    assert.equal(requireMotionValue(humanStrokeMeetingFrame(participantCtx, stroke)), roleFrame);

    const bystanderCtx = motionActionContext(body, {}, { subject: "c" });
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(humanStrokeMeetingFrame(bystanderCtx, stroke));
    assert.deepEqual([error.kind, error.axis], ["participant", "stroke.meeting"]);
  });
});
