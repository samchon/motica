import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionManner,
  IAutoMovieResult,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { motionHumanCrawl } from "../floor-support/crawl/motionHumanCrawl";
import { prepareInchwormCrawl } from "../floor-support/crawl/prepareInchwormCrawl";
import { prepare as prepareSeating } from "../locomotion/human-seating/prepare";
import { walkWalking } from "../locomotion/walkWalking";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { walkLocomote } from "../walking-terrain/walkLocomote";

/** Zero pace admits no duration and cannot supply an opening step. */
describe("base timing with an inadmissible manner", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const manner: IAutoMovieMotionManner = { pace: 0 };
  const seat: IAutoMovieMotionHumanSeated.ISeat = {
    at: {
      x: 0,
      y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
      z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
    },
    yaw: 0,
    depth: 0.45,
  };
  function check(result: IAutoMovieResult<unknown, IAutoMovieMotionError>): void {
    const finding: IAutoMovieMotionError = readMotionFinding(result);
    assert.equal(finding.axis, "manner.pace");
    assert.equal(finding.value, 0);
    assert.equal(result.value, null);
  }

  test("measures the descent", (): void => {
    check(AutoMovieMotionHumanBase.measureSit(context, { seat, manner }));
  });
  test("measures the rise", (): void => {
    check(AutoMovieMotionHumanBase.measureRise(context, { manner }));
  });
  test("measures the knee landing", (): void => {
    check(AutoMovieMotionHumanBase.measureKneel(context, { knees: "one", manner }));
  });
  test("prepares the descent", (): void => {
    check(prepareSeating({ ...context, params: { seat, manner } }));
  });
  test("prepares a diagonal crawl", (): void => {
    check(motionHumanCrawl({ ...context, params: { kind: "knees", manner } }));
  });
  test("prepares an inchworm crawl", (): void => {
    check(prepareInchwormCrawl({ ...context, params: { kind: "inchworm", manner } }));
  });
  test("prepares a level walk", (): void => {
    check(walkLocomote({
      ...context,
      params: { to: { x: 0, y: 0, z: 2 }, manner },
    }, walkWalking(0.16)));
  });
});
