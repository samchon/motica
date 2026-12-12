import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPutDown,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { ORIGIN } from "../reference-frames/ORIGIN";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { putDownTargetTranslation } from "./putDownTargetTranslation";

test("reports an absent held prop before fitting the placement wrist", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanPutDown.IParams = { prop: "mug", to: ORIGIN.position };
  const result: ReturnType<typeof AutoMovieMotionHumanCustody.preparePutDown> =
    AutoMovieMotionHumanCustody.preparePutDown(motionActionContext(body, params, { offset: 4 }));
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.value, "mug");
  assert.equal(result.errors[0]!.location?.filmTime, 4);
});

test("reports the missing parent before sampling a mounted receiver", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const prop: IAutoMovieMotionHumanProp = {
    subject: "shelf", frame: ORIGIN, points: {},
    mounted: { prop: "cart", point: "top", offset: ORIGIN },
  };
  const params: IAutoMovieMotionHumanPutDown.IParams = {
    prop: "mug", onto: { prop: prop.subject, point: "slot" },
  };
  const result: ReturnType<typeof putDownTargetTranslation> =
    putDownTargetTranslation(motionActionContext(body, params, { offset: 5, props: [prop] }), 1, undefined);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.value, "cart");
  assert.equal(result.errors[0]!.location?.filmTime, 5);
});
