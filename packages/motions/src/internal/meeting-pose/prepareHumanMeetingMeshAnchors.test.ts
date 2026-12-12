import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { meetingMeshKey } from "../test/motions/meetingMeshKey";
import { prepareHumanMeetingMeshAnchors } from "./prepareHumanMeetingMeshAnchors";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareHumanMeetingMeshAnchors", async (): Promise<void> => {
  const keyA = await meetingMeshKey(["hips", "leftHand"]);
  const keyB = await meetingMeshKey(["hips", "rightHand"]);
  const index = new Map<string, number>([
    ["lead", 0],
    ["follow", 1],
  ]);

  test("binds role indices, resolved bones, and fixed anchor points in authored order", (): void => {
    const anchors = requireMotionValue(prepareHumanMeetingMeshAnchors(
      [
        { role: "lead", bone: "leftHand", point: { x: 0.2, y: 1.1, z: 0.3 } },
        { role: "follow", bone: "rightHand", point: { x: -0.2, y: 1.1, z: 0.3 } },
      ],
      index,
      [keyA, keyB],
    ));
    assert.deepEqual(anchors, [
      { role: 0, bone: "leftHand", point: { x: 0.2, y: 1.1, z: 0.3 } },
      { role: 1, bone: "rightHand", point: { x: -0.2, y: 1.1, z: 0.3 } },
    ]);
  });

  test("refuses duplicate anchors on the same role and bone", (): void => {
    {
      const finding: IAutoMovieMotionError = readMotionFinding(prepareHumanMeetingMeshAnchors(
          [
            { role: "lead", bone: "leftHand", point: { x: 0, y: 1, z: 0 } },
            { role: "lead", bone: "leftHand", point: { x: 0.1, y: 1, z: 0 } },
          ],
          index,
          [keyA, keyB],
        ));
      assert.ok(finding.axis === "anchors[1]" &&
        finding.value === "leftHand");
    }
  });
});
