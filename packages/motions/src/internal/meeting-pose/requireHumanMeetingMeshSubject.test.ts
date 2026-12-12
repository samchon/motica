import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionMeeting } from "@automovie/interface";


import { requireHumanMeetingMeshSubject } from "./requireHumanMeetingMeshSubject";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const MEETING: IAutoMovieMotionMeeting = {
  kind: "lift",
  frame: { origin: { x: 0, y: 0, z: 0 }, yaw: 0 },
  contacts: {},
  instants: { ready: 1, stroke: 2, relax: 3 },
  roles: [
    { name: "base", subject: "ana" },
    { name: "flyer", subject: "bo" },
  ],
  solid: true,
};

describe("requireHumanMeetingMeshSubject", (): void => {
  test("returns the performer placed in each role", (): void => {
    assert.equal(requireMotionValue(requireHumanMeetingMeshSubject(MEETING, "base", 0)), "ana");
    assert.equal(requireMotionValue(requireHumanMeetingMeshSubject(MEETING, "flyer", 1)), "bo");
  });

  test("refuses an empty role on the key pose's role index, offering the meeting's roles", (): void => {
    {
      const finding: IAutoMovieMotionError = readMotionFinding(requireHumanMeetingMeshSubject(MEETING, "spotter", 2));
      assert.ok(finding.kind === "participant" &&
        finding.axis === "roles[2]" &&
        finding.value === "spotter" &&
        finding.reason.includes('"lift"') &&
        JSON.stringify(finding.feasible) ===
          JSON.stringify({ kind: "alternatives", values: ["base", "flyer"] }));
    }
  });
});
