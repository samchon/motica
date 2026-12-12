import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { readMotionFinding } from "../test/motions/readMotionFinding";

import { refuseHumanMeetingKind } from "./refuseHumanMeetingKind";

describe("refuseHumanMeetingKind", () => {
  test("returns a reach finding on the roles with the gap and its feasible range in metres", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const role = { name: "giver", subject: "ann", body, posture: { root: { x: 0, y: 0.9, z: 0 }, yaw: 0 }, bones: [] };
    const finding = readMotionFinding(refuseHumanMeetingKind("handshake", role, 1.4, 0.3, 0.9));
    assert.deepEqual([finding.kind, finding.path, finding.value], ["reach", "roles", 1.4]);
    assert.deepEqual(finding.feasible, { kind: "range", minimum: 0.3, maximum: 0.9, unit: "m" });
    assert.ok(finding.reason.includes("ann") && finding.reason.includes("giver"));
  });
});
