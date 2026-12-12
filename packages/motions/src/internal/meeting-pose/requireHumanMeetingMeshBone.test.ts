import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";

import { meetingMeshKey } from "../test/motions/meetingMeshKey";

import { requireHumanMeetingMeshBone } from "./requireHumanMeetingMeshBone";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("requireHumanMeetingMeshBone", (): void => {
  test("admits a joint the key pose resolves", async (): Promise<void> => {
    const pose = await meetingMeshKey(["hips", "rightHand"]);
    const admitted: ReturnType<typeof requireHumanMeetingMeshBone> = requireHumanMeetingMeshBone(pose, "rightHand", "contacts[0].a", "lead");
    assert.ok(admitted.success);
    assert.equal(admitted.value, undefined);
  });

  test("refuses a joint the key pose lacks, offering the joints it has in index order", async (): Promise<void> => {
    const pose = await meetingMeshKey(["rightHand", "hips"]);
    const offered: string[] =
      AutoMovieEngineBoneIndex.hips < AutoMovieEngineBoneIndex.rightHand
        ? ["hips", "rightHand"]
        : ["rightHand", "hips"];
    {
      const finding: IAutoMovieMotionError = readMotionFinding(requireHumanMeetingMeshBone(pose, "leftHand", "contacts[1].b", "follow"));
      assert.ok(finding.kind === "parameter" &&
        finding.axis === "contacts[1].b" &&
        finding.value === "leftHand" &&
        finding.reason.includes('"follow"') &&
        JSON.stringify(finding.feasible) ===
          JSON.stringify({ kind: "alternatives", values: offered }));
    }
  });
});
