import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPlatformDive,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { AutoMovieMotionHumanAerial } from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("AutoMovieMotionHumanAerial dive", () => {
  /**
   * Dive from a 10 m platform into the water and refuse each clock input.
   *
   * Scenarios:
   *
   * 1. The events run `lined`, `waterEntry`, `end`: the entry shape is held
   *    the authored 0.15 s before the measured water entry, and the hips stop
   *    the authored 0.8 s after it; `waterEntry` is decisive.
   * 2. A line-up of no seconds, or one as long as the act up to the water
   *    entry (push included, so past the release), refuses on `lineup`; a
   *    stop of no seconds refuses on `stop`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the line-up, entry and stop and each refusal's axis.
   * @evidence contracts/development/testing.md#behavioral-verification The public template is prepared on an in-memory standing entry on the platform plane, both feet planted on the 10 m ground support, and its events are read.
   * @evidence contracts/development/testing.md#independent-expectations The line-up and stop are the authored spans around the measured entry.
   */
  test("lines up, enters and stops on the authored spans", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const height: number = 10;
    const params: IAutoMovieMotionHumanPlatformDive.IParams = {
      support: { kind: "ground", height },
      water: 0,
      to: {
        type: "world",
        transform: {
          position: { x: 0, y: 0, z: 2 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
      apex: 0.6,
      push: 0.6,
      shape: {
        pitch: 180,
        joints: { leftUpperArm: [180, 0, 0], rightUpperArm: [180, 0, 0] },
      },
      lineup: 0.15,
      stop: 0.8,
    };
    const dive = (
      more: Partial<IAutoMovieMotionHumanPlatformDive.IParams>,
    ): ReturnType<typeof AutoMovieMotionHumanAerial.dive> =>
      AutoMovieMotionHumanAerial.dive(
        motionActionContext<IAutoMovieMotionHumanPlatformDive.IParams>(
          body,
          { ...params, ...more },
          {
            at: { x: 0, y: height, z: 0 },
            supports: [
              { part: "leftFoot", kind: "plant", support: { kind: "ground", height } },
              { part: "rightFoot", kind: "plant", support: { kind: "ground", height } },
            ],
          },
        ),
      );
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(dive({}));
    const at = (name: string): number =>
      prepared.events.find((event) => event.name === name)!.time;
    assert.ok(
      nclose(at("waterEntry") - at("lined"), 0.15, 1e-9),
      `lined ${at("waterEntry") - at("lined")} s before the entry`,
    );
    assert.ok(nclose(prepared.end - at("waterEntry"), 0.8, 1e-9), "stops 0.8 s after the entry");
    assert.equal(prepared.decisive, "waterEntry");

    const refused = (
      more: Partial<IAutoMovieMotionHumanPlatformDive.IParams>,
      axis: string,
    ): void => {
      const finding = readMotionFinding(dive(more));
      assert.deepEqual([finding.kind, finding.path], ["parameter", axis], `parameter on ${axis}`);
    };
    refused({ lineup: 0 }, "lineup");
    refused({ lineup: at("waterEntry") }, "lineup");
    refused({ stop: 0 }, "stop");
  });
});
