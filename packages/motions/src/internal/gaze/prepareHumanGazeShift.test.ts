import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";
import type { IHumanGazePreparation } from "./IHumanGazePreparation";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IHumanGazeShift } from "./IHumanGazeShift";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareStandStance } from "../foot-support/prepareStandStance";
import { HUMAN_GAZE_SHARES } from "./HUMAN_GAZE_SHARES";
import { HUMAN_GAZE_TIMING } from "./HUMAN_GAZE_TIMING";
import { prepareHumanGazeDirection } from "./prepareHumanGazeDirection";
import { prepareHumanGazeSaccade } from "./prepareHumanGazeSaccade";
import { prepareHumanGazeShift } from "./prepareHumanGazeShift";
import { prepareHumanGazeTurn } from "./prepareHumanGazeTurn";
import { prepareSplitHumanGaze } from "./prepareSplitHumanGaze";

describe("prepareHumanGazeShift", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, {});
  const posture: IAutoMovieMotionHumanPosture = prepareStandStance(body)({ x: 0, y: 0, z: 0 }, 0, {});
  const read: IHumanGazePreparation = { shares: HUMAN_GAZE_SHARES, timing: HUMAN_GAZE_TIMING, lag: 0, uses: [] };
  const at: IAutoMovieVector3 = { x: 3, y: 2.5, z: 2 };
  const target: IAutoMovieMotionFrameTarget = { type: "world", transform: { position: at, rotation: { x: 0, y: 0, z: 0, w: 1 } } };

  test("splits the measured direction among the eyes, head and trunk and times each from its own amplitude", (): void => {
    const shift: IHumanGazeShift = requireMotionValue(prepareHumanGazeShift(context, { target }, read)(0, posture));
    const direction: IAutoMovieMotionHumanGaze.IDirectionResult = prepareHumanGazeDirection(body)(posture, at);
    const split: IAutoMovieMotionHumanGaze.ISplit = prepareSplitHumanGaze("auto", HUMAN_GAZE_SHARES)(direction.yaw, direction.pitch);
    assert.deepEqual(shift.split, split);
    assert.equal(shift.measured.yaw, direction.yaw);
    assert.equal(shift.measured.pitch, direction.pitch);
    assert.deepEqual(shift.measured.head, prepareHumanGazeTurn(HUMAN_GAZE_TIMING)(Math.hypot(split.head.yaw, split.head.pitch)));
    assert.deepEqual(shift.measured.trunk, prepareHumanGazeTurn(HUMAN_GAZE_TIMING)(split.trunk));
  });

  test("saturates the eyes' saccade at twice their share however far the target lies", (): void => {
    const shift: IHumanGazeShift = requireMotionValue(prepareHumanGazeShift(context, { target }, read)(0, posture));
    const direction: IAutoMovieMotionHumanGaze.IDirectionResult = prepareHumanGazeDirection(body)(posture, at);
    assert.deepEqual(
      shift.measured.eyes,
      prepareHumanGazeSaccade(HUMAN_GAZE_TIMING)(Math.min(Math.hypot(direction.yaw, direction.pitch), 2 * HUMAN_GAZE_SHARES.eyes)),
    );
  });

  test("measures from the entry posture when none is given", (): void => {
    const shift: ReturnType<typeof prepareHumanGazeShift> = prepareHumanGazeShift(context, { target }, read);
    assert.deepEqual(requireMotionValue(shift(0)), requireMotionValue(shift(0, context.entry.posture)));
  });
});
