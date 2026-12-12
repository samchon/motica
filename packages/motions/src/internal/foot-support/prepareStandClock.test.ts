import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";
import { motionActionContext } from "../test/motions/motionActionContext";
import { motionHumanBody } from "../test/human/motionHumanBody";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { STAND_SETTLE } from "../locomotion/STAND_SETTLE";
import type { IHumanStandSettle } from "./IHumanStandSettle";
import { prepareStandClock } from "./prepareStandClock";

const context: IAutoMovieMotionHumanActionContext = motionActionContext(motionHumanBody("m-average"), {});
const stand: Pick<IHumanStandSettle, "from" | "middle"> = { from: { x: 0, y: 1, z: 0 }, middle: { x: 0, y: 1, z: 0 } };
const clock: ReturnType<typeof prepareStandClock> = prepareStandClock(context, stand);

test("settles for the stock settle, or the whole hold when shorter", () => {
  assert.equal(requireMotionValue(clock(STAND_SETTLE + 1)), STAND_SETTLE);
  assert.equal(requireMotionValue(clock(STAND_SETTLE / 2)), STAND_SETTLE / 2);
});

test("refuses a hold of no length", () => {
  assert.equal(readMotionFinding(clock(0)).axis, "hold");
});
