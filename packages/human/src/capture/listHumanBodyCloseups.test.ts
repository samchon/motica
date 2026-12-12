import assert from "node:assert/strict";
import { test } from "vitest";

import type { IHumanCaptureBodyFrame } from "./IHumanCaptureBodyFrame";
import type { IHumanCaptureBodyRegion } from "./IHumanCaptureBodyRegion";
import type { IHumanCapturePoseEntry } from "./IHumanCapturePoseEntry";
import { captureJointPose } from "./captureJointPose";
import { listHumanBodyCloseups } from "./listHumanBodyCloseups";

const region: IHumanCaptureBodyRegion = {
  name: "wrist",
  centre: "rightHand",
  distance: 0.4,
  bones: ["rightHand", "rightLowerArm"],
  views: ["front", "right"],
};

/** A matching second joint should select both cameras once and keep the original seek index. */
test("a close-up includes any moving member and excludes unrelated poses", (): void => {
  const entries: IHumanCapturePoseEntry[] = [
    { name: "rest", joints: [] },
    { name: "step", joints: [captureJointPose("rightFoot", 20)] },
    {
      name: "reach",
      joints: [captureJointPose("rightUpperArm", 40), captureJointPose("rightLowerArm", 30)],
    },
    {
      name: "fold",
      joints: [captureJointPose("rightLowerArm", 70), captureJointPose("rightHand", 15)],
    },
  ];
  const frames: IHumanCaptureBodyFrame[] = listHumanBodyCloseups(entries, [region]);
  assert.deepEqual(
    frames.map((frame: IHumanCaptureBodyFrame): string => `${frame.entryIndex}/${frame.view.name}`),
    ["2/front", "2/right", "3/front", "3/right", "0/front", "0/right"],
  );
});

/** A missing camera must be reported even when there are no poses to draw. */
test("an unknown close-up view identifies the region and camera", (): void => {
  assert.throws(
    () => listHumanBodyCloseups([], [{ ...region, views: ["right", "missing"] }]),
    /Region wrist names no view "missing"/,
  );
});
