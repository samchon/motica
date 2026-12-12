import type {
  IAutoMovieHumanPreparedSkin,
  IAutoMovieSkeleton,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { HUMAN_CAPTURE_BODY_VIEWS } from "./HUMAN_CAPTURE_BODY_VIEWS";
import type { IHumanCaptureBodyFrame } from "./IHumanCaptureBodyFrame";
import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";
import { captureJointPose } from "./captureJointPose";
import { humanCaptureBodyDistance } from "./humanCaptureBodyDistance";

test("the full matrix keeps the raised hand inside every 35 degree camera", (): void => {
  const centre: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const rest: IAutoMovieTransform = {
    translation: centre,
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };
  const skeleton: IAutoMovieSkeleton = {
    id: "arm",
    bones: [
      { bone: "hips", parent: null, rest, constraint: null },
      {
        bone: "rightUpperArm",
        parent: "hips",
        rest: { ...rest, translation: { x: 0.35, y: 0.8, z: 0 } },
        axes: {
          flexion: { x: 1, y: 0, z: 0 },
          abduction: { x: 0, y: 0, z: 1 },
          twist: { x: 0, y: 1, z: 0 },
          twistPlacement: "distal",
        },
        constraint: null,
      },
      {
        bone: "rightHand",
        parent: "rightUpperArm",
        rest: { ...rest, translation: { x: 0, y: -0.8, z: 0 } },
        constraint: null,
      },
    ],
  };
  const frames: IHumanCaptureBodyFrame[] = HUMAN_CAPTURE_BODY_VIEWS.map(
    (view: IHumanCaptureBodyView): IHumanCaptureBodyFrame => ({
      entryIndex: 1,
      entry: { name: "raised", joints: [captureJointPose("rightUpperArm", 180)] },
      region: null,
      view,
    }),
  );
  const prepared: Pick<IAutoMovieHumanPreparedSkin, "skeleton" | "jointAxes" | "restFrames"> =
    { skeleton, jointAxes: {}, restFrames: {} };
  const distance: number = humanCaptureBodyDistance(prepared, frames, centre, 2);
  // A half turn around X takes the hand from (0.35,0,0) to (0.35,1.6,0).
  // Its entire orbital sphere must fit in the frustum at all azimuths.
  assert.ok(distance * Math.sin(17.5 * Math.PI / 180) > Math.hypot(0.35, 1.6));
  assert.equal(humanCaptureBodyDistance(prepared, [], centre, 2), 3.6);
});
