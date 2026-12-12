import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieMotionHumanPlacedAction } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedMotion } from "../test/motions/preparedMotion";

import { readMeetingBearingAnchor } from "./readMeetingBearingAnchor";

describe("readMeetingBearingAnchor", () => {
  test("returns the partner's earlier placed action under its anchor", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const placed: IAutoMovieMotionHumanPlacedAction = {
      subject: "b",
      name: "stand",
      family: "stand",
      params: {},
      motion: preparedMotion.of([]),
      offset: 0,
      entryTime: 0,
      end: 1,
    };
    const context = motionActionContext(body, {}, { actions: { lead: placed } });
    const result: ReturnType<typeof readMeetingBearingAnchor> = readMeetingBearingAnchor(context, "lead");
    assert.ok(result.success);
    assert.equal(result.value, placed);
  });

  test("refuses a missing anchor and an anchor with no placed action as participant faults", async () => {
    const context = motionActionContext(await humanFixtureBody("m-average"), {});
    const absent: ReturnType<typeof readMeetingBearingAnchor> = readMeetingBearingAnchor(context, undefined);
    assert.equal(absent.success, false);
    assert.equal(absent.value, null);
    assert.equal(absent.errors[0]?.kind, "participant");
    assert.equal(absent.errors[0]?.axis, "anchor");
    const unknown: ReturnType<typeof readMeetingBearingAnchor> = readMeetingBearingAnchor(context, "nobody");
    assert.equal(unknown.success, false);
    assert.equal(unknown.value, null);
    assert.equal(unknown.errors[0]?.kind, "participant");
    assert.equal(unknown.errors[0]?.axis, "anchor");
    assert.equal(unknown.errors[0]?.value, "nobody");
  });
});
