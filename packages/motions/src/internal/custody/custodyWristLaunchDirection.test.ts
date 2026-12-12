import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionHumanCustody, IAutoMovieVector3 } from "@automovie/interface";

import { custodyWristLaunchDirection } from "./custodyWristLaunchDirection";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("custodyWristLaunchDirection", () => {
  test("solves a unit launch direction in the release frame that hits an ahead target under gravity", () => {
    // Release frame rotated +90 deg about +Y: local +X -> -Z, local +Z -> +X.
    const releaseRot = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90);
    const frame: IAutoMovieMotionHumanCustody.IWristReleaseFrame = {
      release: { position: { x: 0, y: 1.5, z: 0 }, rotation: releaseRot },
      centre: { x: 0, y: 1.5, z: 0 },
      forward: { x: 0, y: 0, z: 1 },
    };
    const localDir: IAutoMovieVector3 = requireMotionValue(custodyWristLaunchDirection(frame, { x: 0, y: 1.5, z: 6 }, 12));
    assert.ok(nclose(AutoMovieEngineVector3.length(localDir), 1, 1e-12));
    // Transform back to world: must point forward (+Z) and upward (+Y) to counter gravity.
    const worldDir = AutoMovieEngineQuaternion.rotateVector(releaseRot, localDir);
    assert.ok(nclose(worldDir.x, 0, 1e-9));
    assert.ok(worldDir.y > 0);
    assert.ok(worldDir.z > 0);
  });

  test("refuses targets behind the thrower or beyond ballistic range at the given speed", () => {
    const frame: IAutoMovieMotionHumanCustody.IWristReleaseFrame = {
      release: { position: { x: 0, y: 1.5, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      centre: { x: 0, y: 1.5, z: 0 },
      forward: { x: 0, y: 0, z: 1 },
    };
    const behind: ReturnType<typeof readMotionFinding> = readMotionFinding(
      custodyWristLaunchDirection(frame, { x: 0, y: 1.5, z: -2 }, 12),
    );
    assert.deepEqual([behind.kind, behind.axis], ["reach", "target"]);
    assert.match(behind.reason, /ahead/);
    const beyond: ReturnType<typeof readMotionFinding> = readMotionFinding(
      custodyWristLaunchDirection(frame, { x: 0, y: 1.5, z: 50 }, 5),
    );
    assert.deepEqual([beyond.kind, beyond.axis], ["reach", "target"]);
    assert.match(beyond.reason, /cannot reach/);
  });
});
