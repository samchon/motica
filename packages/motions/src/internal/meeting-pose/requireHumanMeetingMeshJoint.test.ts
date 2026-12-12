import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { meetingMeshKey } from "../test/motions/meetingMeshKey";

import { requireHumanMeetingMeshJoint } from "./requireHumanMeetingMeshJoint";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("requireHumanMeetingMeshJoint", (): void => {
  const index: ReadonlyMap<string, number> = new Map([
    ["lead", 0],
    ["follow", 1],
  ]);

  test("returns the role's place in the cast with the admitted joint", async (): Promise<void> => {
    const keys = [await meetingMeshKey(["rightHand"]), await meetingMeshKey(["leftHand"])];
    assert.deepEqual(
      requireMotionValue(requireHumanMeetingMeshJoint({ role: "follow", bone: "leftHand" }, "contacts[0].b", index, keys)),
      { role: 1, bone: "leftHand" },
    );
  });

  test("refuses a role outside the cast before reading any key pose", (): void => {
    {
      const finding: IAutoMovieMotionError = readMotionFinding(requireHumanMeetingMeshJoint({ role: "third", bone: "head" }, "contacts[2].a", index, []));
      assert.ok(finding.axis === "contacts[2].a.role" &&
        finding.value === "third" &&
        JSON.stringify(finding.feasible) ===
          JSON.stringify({ kind: "alternatives", values: ["lead", "follow"] }));
    }
  });

  test("refuses a joint the named role's key pose lacks on the endpoint's bone axis", async (): Promise<void> => {
    const keys = [await meetingMeshKey(["rightHand"]), await meetingMeshKey(["leftHand"])];
    {
      const finding: IAutoMovieMotionError = readMotionFinding(requireHumanMeetingMeshJoint({ role: "lead", bone: "leftHand" }, "contacts[0].a", index, keys));
      assert.ok(finding.axis === "contacts[0].a.bone" &&
        finding.value === "leftHand" &&
        finding.reason.includes('"lead"'));
    }
  });
});
