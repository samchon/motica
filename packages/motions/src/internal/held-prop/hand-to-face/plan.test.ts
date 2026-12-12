import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHandToFace,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { plan } from "./plan";
import { ROWS } from "./ROWS";

test("returns an invalid pace before planning a phone contact", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanHandToFace.IParams = {
    kind: "phone", manner: { pace: 0 },
  };
  const result: ReturnType<typeof plan> = plan(motionActionContext(body, params));
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.axis, "manner.pace");
  assert.equal(result.errors[0]!.value, 0);
});

test("reports an authored contact name that collides with a phrase instant", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanHandToFace.IParams = {
    kind: { type: "row", row: { ...ROWS.phone, at: "ready" } },
  };
  const result: ReturnType<typeof plan> = plan({ ...motionActionContext(body, params), offset: 2 });
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.value, "ready");
  assert.equal(result.errors[0]!.location?.filmTime, 2);
});
