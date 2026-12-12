import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { meetingMeshKey } from "../test/motions/meetingMeshKey";

import { requireHumanMeetingMeshKey } from "./requireHumanMeetingMeshKey";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("requireHumanMeetingMeshKey", (): void => {
  test("returns the very key pose authored for the role", async (): Promise<void> => {
    const lead = await meetingMeshKey(["rightHand"]);
    const follow = await meetingMeshKey(["leftHand"]);
    assert.equal(requireMotionValue(requireHumanMeetingMeshKey({ pose: { lead, follow } }, "follow")), follow);
  });

  test("refuses a role with no body, listing the roles the pose has", async (): Promise<void> => {
    const lead = await meetingMeshKey(["rightHand"]);
    {
      const finding: IAutoMovieMotionError = readMotionFinding(requireHumanMeetingMeshKey({ pose: { lead } }, "follow"));
      assert.ok(finding.axis === "pose.follow" &&
        JSON.stringify(finding.feasible) ===
          JSON.stringify({ kind: "alternatives", values: ["lead"] }));
    }
  });

  test("reads only the pose's own roles, never an inherited property", async (): Promise<void> => {
    const lead = await meetingMeshKey(["rightHand"]);
    for (const inherited of ["toString", "constructor", "__proto__"])
      {
        const finding: IAutoMovieMotionError = readMotionFinding(requireHumanMeetingMeshKey({ pose: { lead } }, inherited));
        assert.ok(finding.axis === `pose.${inherited}`);
      }
  });
});
